import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import sharp from "sharp";
import { usesIsolatedTestDb } from "../src/server/db/config.mts";
import { getMongoDb } from "../src/server/db/mongodb.mts";
import { checkFeedUrl, publicAddress } from "../src/server/comics/feed-http.mts";
import { importRoot, inspectImage, localInput, verifyBlob } from "../src/server/comics/files.mts";
import { ensureImportIndexes, importLocal } from "../src/server/comics/import.mts";
import { createJob, runNextJob, updateJob, jobs } from "../src/server/comics/jobs.mts";
import { comicSlug, manifestPath, manifestSchema, naturalOrder, permittedRights, type Rights, type ImportSource } from "../src/server/comics/model.mts";
import { revokeRights, saveRegistry, setComicPublication, stories, chapters } from "../src/server/comics/repository.mts";

const permissions = ["metadata", "cover", "pages", "redisplay"] as const;
const source: ImportSource = { key: "test-original", name: "Kiểm thử nội dung gốc", adapter: "local", enabled: true, syncEnabled: false, updatedAt: new Date() };
const record: Rights = { key: "test-license", sourceKey: source.key, workId: "test-work", licenseName: "Fixture thử nghiệm",
  evidence: "Hình do bài kiểm thử tạo", rightsHolder: "Kiểm thử", attribution: "Hình học tự tạo", allowedActions: [...permissions],
  status: "verified", fixture: true };

test("chuẩn hóa, lọc đường dẫn, thứ tự trang và kiểm tra quyền", () => {
  assert.equal(comicSlug("  Đường Đến Đồi  "), "duong-den-doi");
  assert.deepEqual(["10.jpg", "2.jpg", "1.jpg"].sort(naturalOrder), ["1.jpg", "2.jpg", "10.jpg"]);
  for (const path of ["../secret", "/page.jpg", "C:/page.jpg", "images\\page.jpg", "images/../page.jpg", "aux.jpg", "images//page.jpg"]) {
    assert.equal(manifestPath.safeParse(path).success, false, path);
  }
  assert.equal(manifestPath.safeParse("chương 1/trang 01.webp").success, true);
  assert.equal(manifestSchema.safeParse({ schemaVersion: 1 }).success, false);
  assert.equal(permittedRights(record, source, record.workId, true), true);
  assert.equal(permittedRights(record, source, record.workId, false), false);
  assert.equal(permittedRights({ ...record, status: "revoked" }, source, record.workId, true), false);
  assert.equal(permittedRights({ ...record, expiresAt: new Date(0) }, source, record.workId, true), false);
});

test("giới hạn host và địa chỉ mạng của nguồn", () => {
  checkFeedUrl(new URL("https://www.peppercarrot.com/0_sources/episodes.json"));
  for (const url of ["http://www.peppercarrot.com/0_sources/episodes.json", "https://127.0.0.1/0_sources/x",
    "https://www.peppercarrot.com:4000/0_sources/x", "https://user@peppercarrot.com/0_sources/x", "https://peppercarrot.com/other/x"]) {
    assert.throws(() => checkFeedUrl(new URL(url)), { code: "SOURCE_URL" });
  }
  for (const endpoint of ["127.0.0.1", "169.254.169.254", "10.0.0.1", "100.64.0.1", "::1", "::ffff:127.0.0.1", "fc00::1", "fe80::1"]) {
    assert.equal(publicAddress(endpoint), false, endpoint);
  }
  assert.equal(publicAddress("1.1.1.1"), true);
});

test("kiểm tra dạng ảnh, checksum và kích thước", async () => {
  const input = await sharp({ create: { width: 16, height: 30, channels: 3, background: "#cb7331" } }).png().toBuffer();
  const result = await inspectImage(input);
  assert.deepEqual([result.mime, result.width, result.height], ["image/png", 16, 30]);
  assert.match(result.sha256, /^[a-f0-9]{64}$/);
  await assert.rejects(inspectImage(Buffer.from("<html>not an image</html>")), { code: "INVALID_IMAGE" });
  await assert.rejects(inspectImage(input.subarray(0, 40)), { code: "INVALID_IMAGE" });
});

test("nhập nháp, đồng bộ an toàn và thu hồi quyền trong DB test", { skip: !usesIsolatedTestDb() }, async () => {
  const db = await getMongoDb();
  const suffix = randomUUID().slice(0, 8);
  const fixture = "fixture-" + suffix;
  const folder = join(importRoot(), fixture);
  await mkdir(join(folder, "pages"), { recursive: true });
  const testGrant = { ...record, key: "rights-" + suffix, workId: fixture };
  const step = { externalId: "page-series-1", numberLabel: "Ngoại truyện", sortOrder: 0, title: "Bản kiểm thử",
    pages: ["pages/2.png", "pages/10.png"] };
  const manifest = { schemaVersion: 1, sourceKey: source.key, externalId: fixture, rightsRef: testGrant.key, slug: fixture,
    title: "Fixture " + suffix, author: "Kiểm thử", description: "Ảnh do bài kiểm thử tạo.", status: "ongoing", type: "comic",
    cover: "pages/2.png", chapters: [step] };
  const writeManifest = () => writeFile(join(folder, "manifest.json"), JSON.stringify(manifest));
  const paint = async (name: string, color: string) => writeFile(join(folder, "pages", name),
    await sharp({ create: { width: 26, height: 38, channels: 3, background: color } }).png().toBuffer());
  try {
    await Promise.all([paint("2.png", "#9c6436"), paint("10.png", "#345628"), writeManifest()]);
    const found = await localInput(fixture);
    assert.deepEqual(found.manifests, ["manifest.json"]);
    assert.equal((await importLocal(db, fixture, false)).rejected, 1);
    await ensureImportIndexes(db);
    await saveRegistry(db, source, testGrant, "test", true);
    const preview = await importLocal(db, fixture, false);
    assert.equal(preview.pageCount, 2);
    assert.equal(await stories(db).countDocuments({ slug: fixture }), 0);
    const queueInput = { mode: "import" as const, input: fixture, database: "story_db" as const };
    const job = await createJob(db, queueInput, "fixture-actor", fixture);
    assert.ok(job.equals(await createJob(db, queueInput, "fixture-actor", fixture)));
    const results = await Promise.all([runNextJob(db, job), runNextJob(db, job)]);
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal(results.find(Boolean)?.status, "succeeded");
    const story = await stories(db).findOne({ slug: fixture });
    assert.ok(story);
    assert.equal(story.publicationStatus, "draft");
    assert.equal((await importLocal(db, fixture, true)).chaptersSkipped, 1);
    const first = await chapters(db).findOne({ storyId: story._id, chapterNumber: 0 });
    assert.ok(first?.pendingComic);
    assert.equal(first.pendingComic.pages.length, 2);
    assert.ok(await verifyBlob(first.pendingComic.pages[1]));
    await setComicPublication(db, story._id, "test", true);
    manifest.chapters.push({ ...step, externalId: "chapter-2", sortOrder: 2.5, numberLabel: "2.5", pages: ["pages/missing.png"] });
    const original = first.pendingComic.checksum;
    await writeManifest();
    const broken = await importLocal(db, fixture, true);
    assert.equal(broken.failed, 1);
    assert.equal((await chapters(db).findOne({ _id: first._id }))?.comic?.checksum, original);
    await paint("missing.png", "#0ac890");
    assert.equal((await importLocal(db, fixture, true)).chaptersCreated, 1);
    assert.equal(await chapters(db).countDocuments({ storyId: story._id, publicationStatus: "published" }), 1);
    await setComicPublication(db, story._id, "test", true);
    assert.equal(await chapters(db).countDocuments({ storyId: story._id, publicationStatus: "published" }), 2);
    assert.equal(await db.collection("story_readers").countDocuments({ storyId: story._id }), 0);
    const cancel = await createJob(db, queueInput, "fixture-actor");
    await updateJob(db, cancel, "cancel");
    assert.equal((await jobs(db).findOne({ _id: cancel }))?.status, "cancelled");
    await revokeRights(db, testGrant.key);
    assert.equal((await stories(db).findOne({ _id: story._id }))?.publicationStatus, "archived");
    await assert.rejects(setComicPublication(db, story._id, "test", true), { code: "RIGHTS_REQUIRED" });
  } finally { await mongoose.disconnect(); }
});
