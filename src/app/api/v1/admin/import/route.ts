import { ObjectId } from "mongodb";
import { z } from "zod";
import { getMongoDb } from "@/server/db/mongodb.mts";
import { ensureImportIndexes } from "@/server/comics/import.mts";
import { createJob, jobDto, jobInput, jobs, updateJob } from "@/server/comics/jobs.mts";
import { ImportError, key, registryRights, registrySource } from "@/server/comics/model.mts";
import { assertWriteTarget, revokeRights, rights, saveRegistry, setComicPublication, sources, stories } from "@/server/comics/repository.mts";
import { body, staffRequest, storyResponse, StoryError } from "@/server/stories/http.mts";
import { objectId } from "@/server/stories/schema.mts";

const database = z.literal("story_db");
const requestKey = z.string().uuid().optional();
const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("job"), data: jobInput, requestKey }).strict(),
  z.object({ action: z.literal("registry"), database, source: registrySource, rights: registryRights, verified: z.boolean() }).strict(),
  z.object({ action: z.literal("schedule"), database, key, enabled: z.boolean() }).strict(),
  z.object({ action: z.enum(["retry", "cancel", "publish", "archive"]), database, id: objectId }).strict(),
  z.object({ action: z.literal("revoke"), database, key }).strict(),
]);

export async function GET(request: Request) {
  return storyResponse(async () => {
    await staffRequest(request, true);
    const db = await getMongoDb();
    const [registry, grants, history, imported] = await Promise.all([
      sources(db).find().sort({ name: 1 }).limit(100).toArray(),
      rights(db).find({}, { projection: { _id: 0, key: 1, sourceKey: 1, workId: 1, licenseName: 1, status: 1, expiresAt: 1 } })
        .sort({ verifiedAt: -1 }).limit(100).toArray(),
      jobs(db).find().sort({ createdAt: -1 }).limit(30).toArray(),
      stories(db).find({ type: "comic" }, { projection: { slug: 1, title: 1, publicationStatus: 1, rightsRef: 1 } })
        .sort({ updatedAt: -1 }).limit(100).toArray(),
    ]);
    let writeEnabled = true;
    try { assertWriteTarget(db, db.databaseName); }
    catch { writeEnabled = false; }
    const now = new Date();
    return { registry, grants: grants.map((grant) => ({ ...grant, expired: Boolean(grant.expiresAt && grant.expiresAt <= now) })),
      writeEnabled, jobs: history.map(jobDto),
      imported: imported.map(({ _id, ...story }) => ({ ...story, id: _id.toHexString() })) };
  });
}

export async function POST(request: Request) {
  return storyResponse(async () => {
    const actor = await staffRequest(request, true);
    const input = await body(request, action);
    const db = await getMongoDb();
    try {
      assertWriteTarget(db, input.action === "job" ? input.data.database : input.database);
      if (input.action === "job") return { id: (await createJob(db, input.data, actor.id, input.requestKey)).toHexString() };
      if (input.action === "registry") {
        const { expiresAt, ...grant } = input.rights;
        await ensureImportIndexes(db);
        await saveRegistry(db, { ...input.source, updatedAt: new Date() }, { ...grant, status: "pending",
          ...(expiresAt && { expiresAt: new Date(expiresAt) }) }, actor.id, input.verified);
      } else if (input.action === "schedule") {
        const changed = await sources(db).updateOne({ key: input.key, adapter: "peppercarrot", enabled: true },
          { $set: { syncEnabled: input.enabled, updatedAt: new Date() } });
        if (!changed.matchedCount) throw new StoryError(404, "Không tìm thấy nguồn online đang bật.");
      } else if (input.action === "revoke") {
        await revokeRights(db, input.key);
      } else if (input.action === "retry" || input.action === "cancel") {
        await updateJob(db, new ObjectId(input.id), input.action);
      } else {
        await setComicPublication(db, new ObjectId(input.id), actor.id, input.action === "publish");
      }
      await db.collection("content_audit").insertOne({ entityType: "comic_import",
        entityId: "id" in input ? input.id : ("key" in input ? input.key : actor.id),
        action: "comic_import." + input.action, actorUserId: actor.id, timestamp: new Date() });
      return { updated: true };
    } catch (error) {
      if (error instanceof ImportError) throw new StoryError(error.code === "DATABASE_WRITE_DISABLED" ? 403 : 409, error.message);
      throw error;
    }
  }, 202);
}
