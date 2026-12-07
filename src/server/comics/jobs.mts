import { randomUUID } from "node:crypto";
import { MongoServerError, ObjectId, type Db, type Filter, type WithId } from "mongodb";
import { z } from "zod";
import { ensureImportIndexes, importLocal, JobStopped, newReport, type ImportReport } from "./import.mts";
import { ImportError, key, manifestPath } from "./model.mts";
import { assertWriteTarget, sources } from "./repository.mts";
import { importFeed } from "./peppercarrot.mts";

export const jobInput = z.object({
  mode: z.enum(["dry-run", "import", "sync"]), database: z.literal("story_db"),
  input: z.union([manifestPath, z.literal(".")]).optional(), source: key.optional(),
}).strict().refine((value) => Boolean(value.input) !== Boolean(value.source) &&
  (value.mode === "dry-run" || (value.mode === "sync" ? value.source : value.input)));
export type JobInput = z.infer<typeof jobInput>;
export type JobStatus = "queued" | "running" | "partial" | "succeeded" | "failed" | "cancelled";
type Job = JobInput & {
  status: JobStatus; createdBy: string; createdAt: Date; startedAt?: Date; finishedAt?: Date;
  attempt: number; cancelRequested?: boolean; owner?: string; leaseUntil?: Date; heartbeatAt?: Date;
  cursor?: string; report: ImportReport; requestKey?: string;
};

const leaseMs = 90_000;
export const jobs = (db: Db) => db.collection<Job>("comic_import_jobs");

async function ensureJobs(db: Db) {
  await jobs(db).createIndexes([
    { key: { status: 1 }, name: "comic_one_job_running_uidx", unique: true, partialFilterExpression: { status: "running" } },
    { key: { status: 1, createdAt: 1 }, name: "comic_job_status_idx" },
    { key: { createdBy: 1, requestKey: 1 }, name: "comic_job_request_uidx", unique: true,
      partialFilterExpression: { requestKey: { $type: "string" } } },
  ]);
}

export async function createJob(db: Db, input: JobInput, actor: string, requestKey?: string) {
  assertWriteTarget(db, input.database);
  await ensureJobs(db);
  if (requestKey) {
    const previous = await jobs(db).findOne({ createdBy: actor, requestKey });
    if (previous) {
      if (previous.mode !== input.mode || previous.input !== input.input || previous.source !== input.source) {
        throw new ImportError("JOB_KEY_CONFLICT", "Mã yêu cầu đã được dùng cho tác vụ khác.");
      }
      return previous._id;
    }
  }
  if (await jobs(db).countDocuments({ status: { $in: ["queued", "running"] } }) >= 20) {
    throw new ImportError("JOB_QUEUE_FULL", "Hàng đợi đã đủ 20 tác vụ.");
  }
  try {
    return (await jobs(db).insertOne({ ...input, ...(requestKey && { requestKey }), createdBy: actor,
      createdAt: new Date(), status: "queued", attempt: 0, report: newReport() }, { ignoreUndefined: true })).insertedId;
  } catch (error) {
    if (requestKey && error instanceof MongoServerError && error.code === 11000) {
      const previous = await jobs(db).findOne({ createdBy: actor, requestKey });
      if (previous?.mode === input.mode && previous.input === input.input && previous.source === input.source) return previous._id;
      throw new ImportError("JOB_KEY_CONFLICT", "Mã yêu cầu đã được dùng cho tác vụ khác.");
    }
    throw error;
  }
}

export async function updateJob(db: Db, id: ObjectId, action: "cancel" | "retry") {
  const collection = jobs(db);
  if (action === "retry") {
    const result = await collection.updateOne({ _id: id, attempt: { $lt: 3 }, status: { $in: ["partial", "failed", "cancelled"] } },
      { $set: { status: "queued", report: newReport() }, $unset: { cancelRequested: "", finishedAt: "", owner: "", leaseUntil: "" } });
    if (result.matchedCount) return;
  } else {
    const queued = await collection.updateOne({ _id: id, status: "queued" },
      { $set: { status: "cancelled", finishedAt: new Date() } });
    if (queued.matchedCount) return;
    const running = await collection.updateOne({ _id: id, status: "running" }, { $set: { cancelRequested: true } });
    if (running.matchedCount) return;
  }
  throw new ImportError("JOB_STATE", "Tác vụ ở trạng thái không phù hợp hoặc đã hết lượt thử.");
}

async function claim(db: Db, owner: string, id?: ObjectId) {
  const now = new Date();
  const collection = jobs(db);
  await collection.updateMany({ status: "running", leaseUntil: { $lte: now },
    $or: [{ attempt: { $gte: 3 } }, { cancelRequested: true }] },
  [{ $set: { status: { $cond: ["$cancelRequested", "cancelled", "failed"] }, finishedAt: now } }, { $unset: ["owner", "leaseUntil"] }]);
  const filter: Filter<Job> = { ...(id && { _id: id }), attempt: { $lt: 3 }, cancelRequested: { $ne: true },
    $or: [{ status: "queued" }, { status: "running", leaseUntil: { $lte: now } }] };
  try {
    return await collection.findOneAndUpdate(filter, { $set: { status: "running", owner, startedAt: now, heartbeatAt: now,
      leaseUntil: new Date(now.getTime() + leaseMs), report: newReport() }, $inc: { attempt: 1 } },
    { sort: { status: -1, createdAt: 1 }, returnDocument: "after" });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return null;
    throw error;
  }
}

export async function runNextJob(db: Db, id?: ObjectId) {
  assertWriteTarget(db, db.databaseName);
  await ensureJobs(db);
  const owner = randomUUID();
  const job = await claim(db, owner, id);
  if (!job) return null;
  const scope = { _id: job._id, owner, status: "running" as const };
  const report = newReport();
  let lastBeat = 0;
  let lastUnit = "";
  let heartbeatFailed = false;
  async function heartbeat() {
    const now = new Date();
    const lease = await jobs(db).findOneAndUpdate({ ...scope, cancelRequested: { $ne: true }, leaseUntil: { $gt: now } },
      { $set: { heartbeatAt: now, leaseUntil: new Date(now.getTime() + leaseMs) } }, { projection: { _id: 1 } });
    if (!lease) heartbeatFailed = true;
  }
  const timer = setInterval(() => void heartbeat().catch(() => { heartbeatFailed = true; }), 12_000);
  let status: JobStatus;
  try {
    if (job.mode !== "dry-run") await ensureImportIndexes(db);
    const checkpoint = async (progress: ImportReport, unit: string) => {
      if (heartbeatFailed) throw new JobStopped();
      if (Date.now() - lastBeat < 750 && lastUnit === unit) return;
      const now = new Date();
      const result = await jobs(db).updateOne({ ...scope, cancelRequested: { $ne: true }, leaseUntil: { $gt: now } },
        { $set: { cursor: unit, report: progress, heartbeatAt: now, leaseUntil: new Date(now.getTime() + leaseMs) } });
      if (!result.matchedCount) throw new JobStopped();
      lastBeat = now.getTime();
      lastUnit = unit;
    };
    if (job.input) await importLocal(db, job.input, job.mode === "import", checkpoint, report);
    else if (job.source) await importFeed(db, job.source, job.mode === "sync", checkpoint, report);
    await heartbeat();
    if (heartbeatFailed) throw new JobStopped();
    status = report.failed || report.rejected ? (report.chaptersCreated || report.chaptersUpdated || report.chaptersSkipped ? "partial" : "failed") : "succeeded";
    if (status === "succeeded" && job.mode === "sync") await sources(db).updateOne({ key: job.source }, { $set: { lastSuccessfulSyncAt: new Date() } });
  } catch (error) {
    const stopped = error instanceof JobStopped;
    if (!stopped) {
      report.failed++;
      report.errors.push({ unit: job.input ?? job.source ?? "job", code: error instanceof ImportError ? error.code : "JOB_IO",
        message: error instanceof ImportError ? error.message : "Lỗi kết nối hoặc tệp trong tác vụ.",
        retryable: !(error instanceof ImportError) || error.retryable });
    }
    const cancelled = stopped && Boolean(await jobs(db).findOne({ ...scope, cancelRequested: true }, { projection: { _id: 1 } }));
    if (stopped && !cancelled) {
      report.failed++;
      report.errors.push({ unit: job.input ?? job.source ?? "job", code: "JOB_LEASE_LOST",
        message: "Worker mất lease. Có thể thử lại với dữ liệu đã lưu.", retryable: true });
    }
    status = cancelled ? "cancelled" : "failed";
  } finally { clearInterval(timer); }
  const result = await jobs(db).findOneAndUpdate(scope, { $set: { status, report, finishedAt: new Date() },
    $unset: { owner: "", leaseUntil: "" } }, { returnDocument: "after" });
  return result ? jobDto(result) : null;
}

export function jobDto(job: WithId<Job>) {
  return { id: job._id.toHexString(), mode: job.mode, status: job.status, input: job.input, source: job.source,
    attempt: job.attempt, createdAt: job.createdAt.toISOString(), startedAt: job.startedAt?.toISOString(),
    finishedAt: job.finishedAt?.toISOString(), heartbeatAt: job.heartbeatAt?.toISOString(),
    cursor: job.cursor, cancelRequested: job.cancelRequested, report: job.report };
}
