import { ObjectId, type Db, type Filter, type WithId } from "mongodb";
import { isDeepStrictEqual } from "node:util";
import { usesIsolatedTestDb } from "../db/config.mts";
import type { Chapter, Story } from "../stories/schema.mts";
import { ImportError, permittedRights, type ImportSource, type Rights } from "./model.mts";
import { verifyBlob } from "./files.mts";

export const sources = (db: Db) => db.collection<ImportSource>("comic_sources");
export const rights = (db: Db) => db.collection<Rights>("comic_rights");
export const stories = (db: Db) => db.collection<Story>("stories");
export const chapters = (db: Db) => db.collection<Chapter>("chapters");

export function assertWriteTarget(db: Db, confirmed: string | undefined) {
  if (confirmed !== db.databaseName || db.databaseName !== "story_db" ||
    (!usesIsolatedTestDb() && process.env.COMIC_IMPORT_ALLOW_WRITE !== "1")) {
    throw new ImportError("DATABASE_WRITE_DISABLED", "Xác nhận story_db và bật COMIC_IMPORT_ALLOW_WRITE=1 ở môi trường development.");
  }
}

export function publicComicFilter(): Filter<Story> {
  return { publicationStatus: "published",
    $and: [{ $or: [{ type: { $ne: "comic" } }, { comicRightsExpiresAt: null }, { comicRightsExpiresAt: { $gt: new Date() } }] }] };
}

export async function loadRights(db: Db, sourceKey: string, rightsRef: string, workId: string) {
  const [source, record] = await Promise.all([sources(db).findOne({ key: sourceKey }), rights(db).findOne({ key: rightsRef })]);
  if (!record || !source || !permittedRights(record, source, workId, usesIsolatedTestDb())) {
    throw new ImportError("RIGHTS_REQUIRED", "Nguồn hoặc hồ sơ quyền chưa đủ phạm vi, đã hết hạn hoặc bị thu hồi.");
  }
  return { source, record };
}

export async function requireStoryRights(db: Db, story: WithId<Story>) {
  if (story.type !== "comic" || !story.sourceKey || !story.rightsRef || !story.externalId) {
    throw new ImportError("COMIC_NOT_FOUND", "Không tìm thấy truyện tranh đã nhập.");
  }
  return loadRights(db, story.sourceKey, story.rightsRef, story.externalId);
}

export async function saveRegistry(db: Db, source: ImportSource, record: Rights, actor: string, verify: boolean) {
  if (record.sourceKey !== source.key || (record.fixture && !usesIsolatedTestDb())) {
    throw new ImportError("RIGHTS_SCOPE", "Hồ sơ quyền không khớp nguồn hoặc môi trường.");
  }
  const old = await rights(db).findOne({ key: record.key });
  if (old?.status === "revoked" || (old?.status === "verified" && (!verify ||
    !isDeepStrictEqual({ ...record, status: "verified", verifiedAt: old.verifiedAt, verifiedBy: old.verifiedBy },
      Object.fromEntries(Object.entries(old).filter(([name]) => name !== "_id")))))) {
    throw new ImportError("RIGHTS_IMMUTABLE", "Dùng hồ sơ quyền mới khi thay đổi phạm vi của hồ sơ đã xác minh.");
  }
  await sources(db).updateOne({ key: source.key }, { $set: source }, { upsert: true });
  if (!old || old.status === "pending") {
    const now = new Date();
    await rights(db).updateOne({ key: record.key, status: { $ne: "verified" } },
      { $set: { ...record, status: verify ? "verified" : "pending", ...(verify && { verifiedBy: actor, verifiedAt: now }) } },
      { upsert: !old });
  }
  if (!source.enabled) await stories(db).updateMany({ type: "comic", sourceKey: source.key, publicationStatus: "published" },
    { $set: { publicationStatus: "archived", updatedAt: new Date() }, $inc: { version: 1 } });
}

export async function revokeRights(db: Db, key: string) {
  await rights(db).updateOne({ key }, { $set: { status: "revoked" } });
  await stories(db).updateMany({ type: "comic", rightsRef: key, publicationStatus: "published" },
    { $set: { publicationStatus: "archived", updatedAt: new Date() }, $inc: { version: 1 } });
}

export async function setComicPublication(db: Db, id: ObjectId, actor: string, publish: boolean) {
  const story = await stories(db).findOne({ _id: id, type: "comic" });
  if (!story) throw new ImportError("COMIC_NOT_FOUND", "Không tìm thấy truyện tranh.");
  const now = new Date();
  const cover = story.pendingComicCover ?? story.comicCover;
  const thumbnail = story.pendingComicCoverThumbnail ?? story.comicCoverThumbnail;
  if (publish) {
    const { record } = await requireStoryRights(db, story);
    if (!cover || !await verifyBlob(cover) || (thumbnail && !await verifyBlob(thumbnail))) {
      throw new ImportError("MISSING_COVER", "Ảnh bìa chưa sẵn sàng.");
    }
    const eligible = await chapters(db).find({ storyId: id, $or: [{ pendingComic: { $exists: true } }, { comic: { $exists: true } }] }).toArray();
    const editions = eligible.map((chapter) => ({ chapter, edition: chapter.pendingComic ?? chapter.comic }));
    if (!editions.length) throw new ImportError("MISSING_CHAPTER", "Chưa có chương ảnh hợp lệ.");
    for (const { chapter, edition } of editions) {
      if (!edition?.pages.length || (record.chapterIds && (!chapter.externalId || !record.chapterIds.includes(chapter.externalId)))) {
        throw new ImportError("RIGHTS_CHAPTER", "Có chương chưa đủ trang hoặc ngoài phạm vi giấy phép.");
      }
      for (const page of edition.pages) if (!await verifyBlob(page)) throw new ImportError("MISSING_PAGE", "Có trang ảnh chưa sẵn sàng.");
    }
    for (const { chapter, edition } of editions) {
      if (!edition || (chapter.publicationStatus === "published" && !chapter.pendingComic)) continue;
      const result = await chapters(db).updateOne({ _id: chapter._id, version: chapter.version },
        { $set: { comic: edition, title: edition.title, numberLabel: edition.numberLabel, publicationStatus: "published",
          publishedAt: now, updatedAt: now }, $unset: { pendingComic: "" }, $inc: { version: 1 } });
      if (!result.modifiedCount) throw new ImportError("CHAPTER_CONFLICT", "Chương vừa thay đổi. Hãy tải lại và thử lại.");
    }
    await requireStoryRights(db, story);
  }
  const result = await stories(db).updateOne({ _id: id, version: story.version },
    { $set: { publicationStatus: publish ? "published" : "archived", updatedAt: now,
      ...(publish && { lastPublishedAt: now, comicCover: cover, ...(thumbnail && { comicCoverThumbnail: thumbnail }) }) },
      ...(publish && { $unset: { pendingComicCover: "", pendingComicCoverThumbnail: "" } }), $inc: { version: 1 } });
  if (!result.modifiedCount) throw new ImportError("COMIC_CONFLICT", "Truyện vừa thay đổi. Hãy tải lại và thử lại.");
  await db.collection("content_audit").insertOne({ entityType: "story", entityId: id, actorUserId: actor,
    action: publish ? "comic.publish" : "comic.archive", timestamp: now });
}
