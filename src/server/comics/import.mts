import { ObjectId, MongoServerError, type Db, type WithId } from "mongodb";
import { posix } from "node:path";
import { createStoryIndexes } from "../stories/indexes.mts";
import { normalizeText, type Genre, type Story } from "../stories/schema.mts";
import { checksum, coverThumbnail, inspectImage, isPicture, localInput, saveBlob, type Input } from "./files.mts";
import { comicSlug, ImportError, limits, manifestSchema, naturalOrder, type ComicAsset, type ComicEdition, type ComicManifest } from "./model.mts";
import { chapters, loadRights, rights, sources, stories } from "./repository.mts";

export type ImportReport = ReturnType<typeof newReport>;
export function newReport() {
  return { discovered: 0, created: 0, updated: 0, skipped: 0, rejected: 0, failed: 0, chapterCount: 0,
    chaptersCreated: 0, chaptersUpdated: 0, chaptersSkipped: 0, pageCount: 0, bytes: 0,
    errors: [] as { unit: string; code: string; message: string; retryable: boolean }[] };
}

export class JobStopped extends Error {}
export type Checkpoint = (report: ImportReport, unit: string) => Promise<void>;
export type Work = { name: string; readManifest: () => Promise<unknown>; input: Input; folder?: string };

export async function ensureImportIndexes(db: Db) {
  await createStoryIndexes(db);
  await Promise.all([
    stories(db).createIndex({ sourceKey: 1, externalId: 1 }, { name: "comics_source_external_uidx", unique: true,
      partialFilterExpression: { sourceKey: { $type: "string" }, externalId: { $type: "string" } } }),
    chapters(db).createIndex({ storyId: 1, externalId: 1 }, { name: "comic_chapter_external_uidx", unique: true,
      partialFilterExpression: { externalId: { $type: "string" } } }),
    sources(db).createIndex({ key: 1 }, { name: "comic_source_key_uidx", unique: true }),
    rights(db).createIndex({ key: 1 }, { name: "comic_rights_key_uidx", unique: true }),
    db.collection<Genre>("genres").createIndex({ slug: 1 }, { name: "genres_slug_uidx", unique: true }),
  ]);
}

function worksFrom(input: Input): Work[] {
  return input.manifests.map((name) => ({
    name, input, folder: posix.dirname(name), readManifest: async () => {
      try { return JSON.parse((await input.read(name, limits.manifest)).toString("utf8").replace(/^\uFEFF/, "")) as unknown; }
      catch (error) {
        if (error instanceof ImportError) throw error;
        throw new ImportError("INVALID_JSON", "Manifest không phải JSON hợp lệ.");
      }
    },
  }));
}

function reportIssue(report: ImportReport, unit: string, error: unknown) {
  if (error instanceof JobStopped) throw error;
  const problem = error instanceof ImportError ? error : new ImportError("IMPORT_IO", "Lỗi đọc tệp hoặc MongoDB.", true);
  if (problem.code.startsWith("RIGHTS") || problem.code.startsWith("MANIFEST")) report.rejected++;
  else report.failed++;
  if (report.errors.length < 100) report.errors.push({ unit: unit.slice(0, 200), code: problem.code,
    message: problem.message, retryable: problem.retryable });
}

async function coverFile(input: Input, path: string, report: ImportReport, apply: boolean) {
  const bytes = await input.read(path, limits.image);
  const result = await inspectImage(bytes);
  if (apply) await saveBlob(result, bytes);
  report.bytes += result.sizeBytes;
  return result;
}

async function chapterAssets(work: Work, chapter: ComicManifest["chapters"][number], report: ImportReport, apply: boolean, checkpoint: Checkpoint) {
  const readRoot = work.folder ?? ".";
  const input = chapter.archive ? await work.input.archive(posix.join(readRoot, chapter.archive)) : work.input;
  const pages: ComicAsset[] = [];
  try {
    const paths = chapter.pages ?? input.entries.filter((name) => isPicture(name) && !name.startsWith("__MACOSX/")).sort(naturalOrder);
    if (paths.length < 1 || paths.length > limits.pages) throw new ImportError("PAGE_LIMIT", "Chương phải có từ 1 đến 300 trang.");
    for (const path of paths) {
      if (!isPicture(path)) throw new ImportError("INVALID_IMAGE", "Đuôi tệp trang chưa được hỗ trợ.");
      await checkpoint(report, chapter.externalId);
      const asset = await coverFile(input, chapter.archive ? path : posix.join(readRoot, path), report, apply);
      pages.push(asset);
    }
  } finally { if (chapter.archive) input.close(); }
  report.pageCount += pages.length;
  return pages;
}

async function storyGenres(db: Db, names: string[]) {
  const collection = db.collection<Genre>("genres");
  const ids = [];
  for (const name of new Set(names)) {
    const slug = comicSlug(name);
    const now = new Date();
    const result = await collection.findOneAndUpdate({ slug }, { $setOnInsert: { name, slug, description: "", createdAt: now, updatedAt: now } },
      { upsert: true, returnDocument: "after" });
    if (result) ids.push(result._id);
  }
  return ids;
}

async function loadStory(db: Db, manifest: ComicManifest, cover: ComicAsset, apply: boolean, report: ImportReport,
  permission: Awaited<ReturnType<typeof loadRights>>, comicCoverThumbnail: ComicAsset) {
  const identity = { sourceKey: manifest.sourceKey, externalId: manifest.externalId };
  const prior = await stories(db).findOne(identity);
  if (prior && prior.type !== "comic") throw new ImportError("RIGHTS_IDENTITY", "Truyện trùng định danh nguồn.");
  const rightsChanged = Boolean(prior && prior.rightsRef !== manifest.rightsRef);
  if (prior && rightsChanged && permission.record.chapterIds &&
    await chapters(db).findOne({ storyId: prior._id, externalId: { $nin: permission.record.chapterIds } }, { projection: { _id: 1 } })) {
    throw new ImportError("RIGHTS_IDENTITY", "Hồ sơ mới phải bao phủ các chương đã nhập trước đó.");
  }
  const fields = {
    title: manifest.title, author: manifest.author, description: manifest.description, completionStatus: manifest.status,
    alternativeTitles: manifest.alternativeTitles, normalizedAlternativeTitles: manifest.alternativeTitles.map(normalizeText),
    normalizedTitle: normalizeText(manifest.title), normalizedAuthor: normalizeText(manifest.author),
    cover: null, comicCover: cover, comicCoverThumbnail, rightsNote: permission.record.licenseName, rightsRef: manifest.rightsRef,
    comicRightsExpiresAt: permission.record.expiresAt,
    ...(manifest.artist && { artist: manifest.artist }), ...(manifest.translator && { translator: manifest.translator }),
    original: { name: permission.source.name, licenseName: permission.record.licenseName, licenseUrl: permission.record.licenseUrl,
      url: permission.record.sourceUrl, attribution: permission.record.attribution },
  };
  const draftChanged = prior && prior.publicationStatus === "draft" && (prior.title !== fields.title || prior.author !== fields.author ||
    prior.description !== fields.description || prior.completionStatus !== fields.completionStatus || prior.comicCover?.sha256 !== cover.sha256 ||
    JSON.stringify(prior.alternativeTitles) !== JSON.stringify(fields.alternativeTitles));
  if (prior) {
    const pendingCover = prior.publicationStatus !== "draft" && (prior.pendingComicCover ?? prior.comicCover)?.sha256 !== cover.sha256;
    const thumbnailMissing = !prior.comicCoverThumbnail && !pendingCover;
    const changed = draftChanged || rightsChanged || pendingCover || thumbnailMissing;
    if (changed && apply) {
      const updates = draftChanged ? { ...fields, genreIds: await storyGenres(db, manifest.genres) }
        : {
          ...(rightsChanged && { rightsRef: fields.rightsRef, original: fields.original, comicRightsExpiresAt: fields.comicRightsExpiresAt ?? null }),
          ...(pendingCover && { pendingComicCover: cover, pendingComicCoverThumbnail: comicCoverThumbnail }),
          ...(thumbnailMissing && { comicCoverThumbnail }),
        };
      const result = await stories(db).findOneAndUpdate({ _id: prior._id, version: prior.version },
        { $set: { ...updates, updatedAt: new Date() }, $inc: { version: 1 } }, { returnDocument: "after" });
      if (!result) throw new ImportError("STORY_CONFLICT", "Truyện đã thay đổi, hãy thử lại.", true);
      report.updated++;
      return result;
    }
    if (changed) report.updated++;
    else report.skipped++;
    return prior;
  }
  report.created++;
  if (!apply) return null;
  const slug = manifest.slug ?? comicSlug(manifest.title);
  const suffix = checksum(manifest.sourceKey + "/" + manifest.externalId).slice(0, 10);
  const now = new Date();
  const doc: WithId<Story> = { ...identity, ...fields, _id: new ObjectId(), type: "comic", slug,
    genreIds: await storyGenres(db, manifest.genres), featured: false, editorUserIds: [], publicationStatus: "draft",
    version: 0, createdAt: now, updatedAt: now };
  for (const candidate of [slug, slug + "-" + suffix]) {
    doc.slug = candidate;
    try { await stories(db).insertOne(doc, { ignoreUndefined: true }); return doc; }
    catch (error) {
      if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
      const existing = await stories(db).findOne(identity);
      if (existing) throw new ImportError("STORY_CONFLICT", "Truyện vừa được nhập bởi một tác vụ khác. Hãy thử lại.", true);
    }
  }
  throw new ImportError("SLUG_CONFLICT", "Slug đã được sử dụng.");
}

async function runWork(db: Db, work: Work, apply: boolean, report: ImportReport, checkpoint: Checkpoint) {
  const input = manifestSchema.safeParse(await work.readManifest());
  if (!input.success) {
    const first = input.error.issues[0];
    throw new ImportError("MANIFEST_SCHEMA", "Manifest không hợp lệ tại " + first.path.join(".").slice(0, 120));
  }
  const manifest = input.data;
  const permission = await loadRights(db, manifest.sourceKey, manifest.rightsRef, manifest.externalId);
  if (manifest.translator && !permission.record.allowedActions.includes("translation")) {
    throw new ImportError("RIGHTS_TRANSLATION", "Hồ sơ quyền chưa bao gồm bản dịch.");
  }
  if (report.chapterCount + manifest.chapters.length > limits.chapters) throw new ImportError("BATCH_LIMIT", "Tối đa 1.000 chương mỗi tác vụ.");
  const coverBytes = await work.input.read(posix.join(work.folder ?? ".", manifest.cover), limits.image);
  const cover = await inspectImage(coverBytes);
  const smallImage = await coverThumbnail(coverBytes);
  const small = await inspectImage(smallImage);
  if (apply) {
    await saveBlob(cover, coverBytes);
    if (small.sha256 !== cover.sha256) await saveBlob(small, smallImage);
  }
  report.bytes += cover.sizeBytes + small.sizeBytes;
  const story = await loadStory(db, manifest, cover, apply, report, permission, small);
  for (const chapter of manifest.chapters) {
    const unit = manifest.externalId + "/" + chapter.externalId;
    report.chapterCount++;
    try {
      await checkpoint(report, unit);
      if (permission.record.chapterIds && !permission.record.chapterIds.includes(chapter.externalId)) {
        throw new ImportError("RIGHTS_CHAPTER", "Chương ngoài phạm vi được xác minh.");
      }
      const present = story && await chapters(db).findOne({ storyId: story._id,
        $or: [{ externalId: chapter.externalId }, { chapterNumber: chapter.sortOrder }] });
      if (present && (present.externalId !== chapter.externalId || present.chapterNumber !== chapter.sortOrder)) {
        throw new ImportError("CHAPTER_IDENTITY", "Số chương hoặc định danh nguồn trùng một chương khác.");
      }
      const pages = await chapterAssets(work, chapter, report, apply, checkpoint);
      const edition: ComicEdition = { pages, title: chapter.title, numberLabel: chapter.numberLabel,
        ...(chapter.attribution && { attribution: chapter.attribution }),
        checksum: checksum(JSON.stringify([chapter.title, chapter.numberLabel, chapter.attribution, pages.map((page) => page.sha256)])) };
      if ((present?.pendingComic ?? present?.comic)?.checksum === edition.checksum) {
        report.chaptersSkipped++;
        continue;
      }
      if (apply && story) {
        await checkpoint(report, unit);
        await loadRights(db, manifest.sourceKey, manifest.rightsRef, manifest.externalId);
        const now = new Date();
        if (present) {
          const result = await chapters(db).updateOne({ _id: present._id, version: present.version },
            { $set: { pendingComic: edition, updatedAt: now }, $inc: { version: 1 } });
          if (!result.modifiedCount) throw new ImportError("CHAPTER_CONFLICT", "Chương thay đổi trong lúc nhập.", true);
        } else {
          await chapters(db).insertOne({ storyId: story._id, externalId: chapter.externalId, sourceKey: manifest.sourceKey,
            chapterNumber: chapter.sortOrder, title: chapter.title, numberLabel: chapter.numberLabel, content: "",
            pendingComic: edition, publicationStatus: "draft", version: 0, createdAt: now, updatedAt: now });
        }
      }
      if (present) report.chaptersUpdated++;
      else report.chaptersCreated++;
    } catch (error) { reportIssue(report, unit, error); }
  }
}

export async function importWorks(db: Db, works: Work[], apply: boolean, checkpoint: Checkpoint, report = newReport()) {
  for (const work of works) {
    if (report.discovered >= limits.comics) throw new ImportError("BATCH_LIMIT", "Tối đa 100 bộ mỗi tác vụ.");
    report.discovered++;
    try {
      await checkpoint(report, work.name);
      await runWork(db, work, apply, report, checkpoint);
    } catch (error) { reportIssue(report, work.name, error); }
  }
  return report;
}

export async function importLocal(db: Db, inputPath: string, apply: boolean, checkpoint: Checkpoint = async () => {}, report = newReport()) {
  const input = await localInput(inputPath);
  try {
    await importWorks(db, worksFrom(input), apply, checkpoint, report);
    if (!/\.(zip|cbz)$/i.test(inputPath)) {
      for (const entry of input.entries.filter((name) => /\.zip$/i.test(name))) {
        try {
          const archive = await input.archive(entry);
          try { await importWorks(db, worksFrom(archive), apply, checkpoint, report); }
          finally { archive.close(); }
        } catch (error) { reportIssue(report, entry, error); }
      }
    }
    if (!report.discovered && !report.errors.length) throw new ImportError("MISSING_MANIFEST", "Không tìm thấy manifest.json. CBZ cần manifest riêng.");
    return report;
  } finally { input.close(); }
}
