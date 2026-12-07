import { readFile } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { runMongoTask, MongoTaskError } from "./mongo-task.mts";
import { getMongoDb } from "../src/server/db/mongodb.mts";
import { importRoot } from "../src/server/comics/files.mts";
import { ensureImportIndexes, importLocal, newReport } from "../src/server/comics/import.mts";
import { createJob, jobDto, jobInput, jobs, runNextJob } from "../src/server/comics/jobs.mts";
import { ImportError, key, limits, registryRights, registrySource } from "../src/server/comics/model.mts";
import { importFeed } from "../src/server/comics/peppercarrot.mts";
import { assertWriteTarget, revokeRights, saveRegistry, setComicPublication, stories } from "../src/server/comics/repository.mts";
import { auditComicStorage } from "../src/server/comics/storage-audit.mts";

await runMongoTask(async () => {
  try {
    const args = parseArgs({ args: process.argv.slice(2), allowPositionals: true, options: {
      input: { type: "string" }, db: { type: "string" }, source: { type: "string" }, file: { type: "string" },
      job: { type: "string" }, story: { type: "string" }, grant: { type: "string" }, apply: { type: "boolean" },
      "dry-run": { type: "boolean" }, verify: { type: "boolean" }, archive: { type: "boolean" }, once: { type: "boolean" },
    } });
    const [command] = args.positionals;
    const options = args.values;
    if (args.positionals.length !== 1 || (options.apply && options["dry-run"])) {
      throw new ImportError("ARGUMENTS", "Kiểm tra lệnh trong docs/data-import-guide.md.");
    }
    const db = await getMongoDb();
    if (command === "storage-audit") {
      console.log(JSON.stringify(await auditComicStorage(db), null, 2));
      return;
    }
    if (command === "registry") {
      assertWriteTarget(db, options.db);
      if (!options.file) throw new ImportError("ARGUMENTS", "Cần --file trỏ tới hồ sơ nguồn và quyền.");
      const buffer = await readFile(resolve(options.file));
      if (buffer.length > limits.manifest) throw new ImportError("FILE_LIMIT", "Tệp hồ sơ quá lớn.");
      const doc = z.object({ source: registrySource, rights: registryRights }).strict()
        .parse(JSON.parse(buffer.toString("utf8").replace(/^\uFEFF/, "")));
      const { expiresAt, ...grant } = doc.rights;
      await ensureImportIndexes(db);
      await saveRegistry(db, { ...doc.source, updatedAt: new Date() },
        { ...grant, status: "pending", ...(expiresAt && { expiresAt: new Date(expiresAt) }) }, "local-cli", Boolean(options.verify));
      console.log(JSON.stringify({ source: doc.source.key, rights: grant.key, state: options.verify ? "verified" : "pending" }));
      return;
    }
    if (command === "publish") {
      assertWriteTarget(db, options.db);
      if (options.grant) {
        await revokeRights(db, key.parse(options.grant));
        return;
      }
      const story = options.story && await stories(db).findOne({ slug: options.story, type: "comic" });
      if (!story) throw new ImportError("COMIC_NOT_FOUND", "Cần --story trỏ tới slug truyện tranh đã nhập.");
      await setComicPublication(db, story._id, "local-cli", !options.archive);
      console.log(JSON.stringify({ story: story.slug, status: options.archive ? "archived" : "published" }));
      return;
    }
    if (command === "sample-web") {
      const sampleFile = resolve("docs/peppercarrot-vi-rights.json");
      const buffer = await readFile(sampleFile);
      const doc = z.object({ source: registrySource, rights: registryRights }).strict()
        .parse(JSON.parse(buffer.toString("utf8").replace(/^\uFEFF/, "")));
      console.log(JSON.stringify({ sample: doc.source.key, rights: doc.rights.key, mode: options.apply ? "apply" : "dry-run", note: "Pepper&Carrot CC BY 4.0 (3 tap tieng Viet da khai bao trong ho so mau)" }));
      if (!options.apply) {
        const existing = await db.collection('comic_rights').findOne({ key: doc.rights.key, sourceKey: doc.source.key });
        if (!existing) {
          console.log(JSON.stringify({ action: "register-required", command: "npm.cmd run import:sample-web -- --db story_db --apply", reason: "Dry-run web can kiem tra quyen da dang ky. Chay apply de dang ky ho so mau + nap du lieu." }));
          return;
        }
        const report = await importFeed(db, "peppercarrot", false, async () => {}, newReport());
        console.log(JSON.stringify(report, null, 2));
        if (report.failed || report.rejected) process.exitCode = 1;
        return;
      }
      assertWriteTarget(db, options.db);
      const { expiresAt, ...grant } = doc.rights;
      await ensureImportIndexes(db);
      await saveRegistry(db, { ...doc.source, updatedAt: new Date() },
        { ...grant, status: "pending", ...(expiresAt && { expiresAt: new Date(expiresAt) }) }, "local-cli", true);
      const id = await createJob(db, jobInput.parse({ mode: "sync", database: db.databaseName, source: "peppercarrot" }), "local-cli");
      console.log(JSON.stringify({ job: id.toHexString(), status: "queued", source: "peppercarrot" }));
      const result = await runNextJob(db, id);
      if (result) { console.log(JSON.stringify(result, null, 2)); if (result.status !== "succeeded") process.exitCode = 1; }
      return;
    }
    if (command === "status") {
      if (!options.job || !/^[a-f0-9]{24}$/.test(options.job)) throw new ImportError("JOB_ID", "Cần --job trỏ tới ObjectId tác vụ.");
      const job = await jobs(db).findOne({ _id: new ObjectId(options.job) });
      if (!job) throw new ImportError("JOB_NOT_FOUND", "Không tìm thấy tác vụ.");
      console.log(JSON.stringify(jobDto(job), null, 2));
      return;
    }
    if (command === "worker") {
      assertWriteTarget(db, options.db);
      let finished = false;
      process.once("SIGINT", () => { finished = true; });
      process.once("SIGTERM", () => { finished = true; });
      do {
        const result = await runNextJob(db);
        if (result) console.log(JSON.stringify(result));
        if (!finished && !options.once && !result) await delay(1500);
      } while (!finished && !options.once);
      return;
    }
    if (command !== "comics" && command !== "sync") throw new ImportError("ARGUMENTS", "Lệnh importer không hợp lệ. Dùng: comics | registry | sync | worker | publish | status | storage-audit | sample-web");
    const incoming = command === "comics" ? (options.input ?? importRoot()) : undefined;
    const path = incoming === undefined ? undefined : relative(importRoot(), resolve(incoming)).replaceAll("\\", "/") || ".";
    if (path && (isAbsolute(path) || path === ".." || path.startsWith("../"))) {
      throw new ImportError("INPUT_PATH", "Đặt gói bên trong COMIC_IMPORT_ROOT.");
    }
    const input = jobInput.parse({ mode: options.apply ? (command === "sync" ? "sync" : "import") : "dry-run",
      database: db.databaseName, ...(path && { input: path }), ...(options.source && { source: options.source }) });
    if (!options.apply) {
      const report = path ? await importLocal(db, path, false)
        : await importFeed(db, input.source!, false, async () => {}, newReport());
      console.log(JSON.stringify(report, null, 2));
      if (report.failed || report.rejected) process.exitCode = 1;
      return;
    }
    assertWriteTarget(db, options.db);
    const id = await createJob(db, input, "local-cli");
    console.log(JSON.stringify({ job: id.toHexString(), status: "queued" }));
    const result = await runNextJob(db, id);
    if (!result) return; // Another worker may have already claimed the new job.
    console.log(JSON.stringify(result, null, 2));
    if (result.status !== "succeeded") process.exitCode = 1;
  } catch (error) {
    if (error instanceof ImportError) throw new MongoTaskError(error.code + " - " + error.message);
    if (error instanceof z.ZodError || error instanceof SyntaxError) throw new MongoTaskError("Tham số hoặc tệp JSON không hợp lệ.");
    throw error;
  }
});
