import { stat } from "node:fs/promises";
import { join } from "node:path";
import { ObjectId, type ClientSession, type Db, type Filter, type WithId } from "mongodb";
import { z } from "zod";
import { ensureProfile } from "../accounts/profile.mts";
import { authCollections } from "../auth/config.mts";
import { getMongoDb } from "../db/mongodb.mts";
import { chapterSummary, genreDto, genreMap, storyDto } from "./catalog.mts";
import { StoryError } from "./http.mts";
import { getStoryWriteDb } from "./indexes.mts";
import { stageMedia, syncMedia } from "../media/client.ts";
import { chapterRefs, stageChapterAudio, storyRefs, syncStoryChapters } from "./media-links.mts";
import { chapterInput, chapterPatch, genreInput, literalRegex, memberRole, normalizeText, objectId, storyInput, storyPatch,
  type Chapter, type Genre, type Publication, type Staff, type Story } from "./schema.mts";

const transactionOptions = { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } } as const;

type Role = z.infer<typeof memberRole>;
type EditProfile = { authUserId: string; role: Role; displayName: string; updatedAt: Date; contentAuthorizationVersion?: number };
type AuthUser = { name: string; email: string; emailVerified: boolean };

export function adminOnly(actor: Staff) {
  if (actor.role !== "admin") throw new StoryError(403, "Chỉ quản trị viên được thực hiện thao tác này.");
}

async function checkActor(db: Db, actor: Staff, session: ClientSession) {
  const profile = await db.collection<EditProfile>("profiles").findOne({ authUserId: actor.id }, { session });
  if (profile?.role !== actor.role) throw new StoryError(403, "Vai trò hiện tại không còn quyền thực hiện.");
}

async function audit(db: Db, actor: Staff, entityType: string, entityId: ObjectId | string, action: string,
  session: ClientSession, detail?: object) {
  await db.collection("content_audit").insertOne({
    actorUserId: actor.id, action, entityType, entityId, timestamp: new Date(), ...(detail ? { detail } : {}),
  }, { session });
}

async function scopedStory(db: Db, actor: Staff, id: ObjectId, session?: ClientSession) {
  const story = await db.collection<Story>("stories").findOne({ _id: id }, { session });
  if (!story) throw new StoryError(404, "Không tìm thấy truyện.");
  if (actor.role !== "admin" && !story.editorUserIds?.includes(actor.id)) {
    throw new StoryError(403, "Bạn chưa được phân công biên tập truyện này.");
  }
  return story;
}

function adminStoryDto(story: WithId<Story>) {
  return { ...storyDto(story), genreIds: (story.genreIds ?? []).map(String),
    rightsNote: story.rightsNote ?? "", featured: story.featured ?? false,
    publicationStatus: story.publicationStatus, version: story.version ?? 0,
    editorUserIds: story.editorUserIds ?? [] };
}

function adminChapterDto(chapter: WithId<Chapter>) {
  return { ...chapterSummary(chapter), storyId: chapter.storyId.toHexString(), content: chapter.content,
    audioAssetId: chapter.audioAssetId ?? null, audioDurationSeconds: chapter.audioDurationSeconds ?? null,
    version: chapter.version ?? 0, publicationStatus: chapter.publicationStatus };
}

export async function listAdminStories(actor: Staff, query: { q?: string; page?: number; status?: Publication } = {}) {
  const db = await getMongoDb();
  const filter: Filter<Story> = actor.role === "admin" ? {} : { editorUserIds: actor.id };
  if (query.status) filter.publicationStatus = query.status;
  if (query.q) {
    const regex = literalRegex(normalizeText(query.q));
    filter.$or = [{ normalizedTitle: { $regex: regex } }, { normalizedAuthor: { $regex: regex } }];
  }
  const collection = db.collection<Story>("stories");
  const total = await collection.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / 20));
  const page = Math.min(query.page ?? 1, pages);
  const items = await collection.find(filter).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * 20).limit(20).toArray();
  const genres = await genreMap(db, items);
  return {
    stories: items.map((story) => ({
      ...storyDto(story, genres), publicationStatus: story.publicationStatus,
      editorCount: story.editorUserIds?.length ?? 0,
    })),
    total, page, pages,
  };
}

export async function getAdminStory(actor: Staff, storyId: string) {
  return adminStoryDto(await scopedStory(await getMongoDb(), actor, new ObjectId(storyId)));
}

function versionFilter(version: number) {
  return version === 0 ? { $or: [{ version: 0 }, { version: { $exists: false } }] } : { version };
}

export async function saveStory(actor: Staff, input: z.infer<typeof storyPatch>, id?: string) {
  if (!id) adminOnly(actor);
  const db = await getStoryWriteDb();
  const recordId = id ? new ObjectId(id) : new ObjectId();
  const { saved, desired, previous, publicationChanged } = await db.client.withSession((session) => session.withTransaction(async () => {
    await checkActor(db, actor, session);
    const collection = db.collection<Story>("stories");
    const current = id ? await scopedStory(db, actor, recordId, session) : null;
    const prior = current ? adminStoryDto(current) : null;
    const { publicationStatus: requested, version, ...changes } = input;
    if (current?.type === "comic" && requested && requested !== current.publicationStatus) {
      throw new StoryError(409, "Mở Nhập truyện tranh để kiểm tra quyền và xuất bản.");
    }
    const fields = storyInput.parse({
      ...(prior && { title: prior.title, slug: prior.slug, author: prior.author, description: prior.description,
        completionStatus: prior.completionStatus, rightsNote: prior.rightsNote, cover: current?.cover ?? null,
        illustrations: prior.illustrations, genreIds: prior.genreIds, featured: prior.featured }),
      ...changes,
    });
    const status = current ? requested ?? current.publicationStatus : "draft";
    if (status === "published" && !fields.rightsNote.trim()) {
      throw new StoryError(400, "Nhập nguồn hoặc thông tin quyền sử dụng trước khi xuất bản.");
    }
    const genreIds = fields.genreIds.map((genreId) => new ObjectId(genreId));
    const count = await db.collection<Genre>("genres").countDocuments({ _id: { $in: genreIds } }, { session });
    if (count !== genreIds.length) throw new StoryError(400, "Có thể loại không tồn tại.");
    if (fields.cover?.src && !fields.cover.assetId && !await stat(join(process.cwd(), "public", fields.cover.src.slice(1))).then((file) => file.isFile(), () => false)) {
      throw new StoryError(400, "Không tìm thấy ảnh bìa trong public.");
    }
    const now = new Date();
    const data = { ...fields, coverAssetId: fields.cover?.assetId ?? null, genreIds, publicationStatus: status,
      normalizedTitle: normalizeText(fields.title), normalizedAuthor: normalizeText(fields.author), updatedAt: now };
    const expected = version ?? current?.version ?? 0;
    if (current && expected !== (current.version ?? 0)) throw new StoryError(409, "Truyện đã thay đổi. Tải lại trước khi sửa.");
    const ownerId = recordId.toHexString();
    const desired = storyRefs(data, ownerId);
    const previous = current ? storyRefs(current, ownerId) : [];
    await stageMedia(desired, previous, actor.role === "editor" ? actor.id : undefined);

    if (!current) {
      const story = { ...data, _id: recordId, editorUserIds: [], version: 0, createdAt: now };
      await collection.insertOne(story, { session });
      await audit(db, actor, "story", story._id, "story.create", session);
      return { saved: story, desired, previous, publicationChanged: false };
    }

    const isPublishing = status === "published" && current.publicationStatus !== status;
    const updated = await collection.findOneAndUpdate(
      { _id: current._id, ...versionFilter(expected) },
      { $set: { ...data, ...(isPublishing ? { lastPublishedAt: now } : {}) }, $inc: { version: 1 } },
      { session, returnDocument: "after" },
    );
    if (!updated) throw new StoryError(409, "Truyện đã thay đổi. Tải lại trước khi sửa.");
    await audit(db, actor, "story", current._id,
      current.publicationStatus === status ? "story.update" : `story.${status}`, session);
    return { saved: updated, desired, previous, publicationChanged: status !== current.publicationStatus };
  }, transactionOptions));
  await syncMedia(desired, previous);
  if (publicationChanged) await syncStoryChapters(db, saved._id.toHexString(), saved.publicationStatus === "published");
  return adminStoryDto(saved);
}

export async function listAdminChapters(actor: Staff, storyId: string, requestedPage = 1) {
  const db = await getMongoDb();
  const story = await scopedStory(db, actor, new ObjectId(storyId));
  const chapters = db.collection<Chapter>("chapters");
  const filter = { storyId: story._id };
  const total = await chapters.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / 30));
  const page = Math.min(requestedPage, pages);
  const rows = await chapters.find(filter).sort({ chapterNumber: 1 }).skip((page - 1) * 30).limit(30).toArray();
  return { chapters: rows.map(adminChapterDto), page, pages, total };
}

async function touchStory(db: Db, story: WithId<Story>, session: ClientSession, published: boolean, at: Date) {
  await db.collection<Story>("stories").updateOne({ _id: story._id },
    { $set: { updatedAt: at, ...(published ? { lastPublishedAt: at } : {}) } }, { session });
}

export async function createChapter(actor: Staff, storyId: string, input: z.infer<typeof chapterInput>) {
  const db = await getStoryWriteDb();
  const recordId = new ObjectId();
  const { chapter, desired } = await db.client.withSession((session) => session.withTransaction(async () => {
    await checkActor(db, actor, session);
    const story = await scopedStory(db, actor, new ObjectId(storyId), session);
    if (story.type === "comic") throw new StoryError(409, "Dùng gói nhập để thêm chương truyện tranh.");
    const now = new Date();
    const draft = { ...input, _id: recordId, storyId: story._id,
      publicationStatus: "draft" as const, version: 0, createdAt: now, updatedAt: now };
    const desired = chapterRefs(draft, recordId.toHexString(), false);
    const audioDurationSeconds = await stageChapterAudio(actor, desired, []);
    const chapter = { ...draft, ...(audioDurationSeconds !== undefined && { audioDurationSeconds }) };
    await touchStory(db, story, session, false, now);
    await db.collection<Chapter>("chapters").insertOne(chapter, { session });
    await audit(db, actor, "chapter", chapter._id, "chapter.create", session, { storyId: story._id });
    return { chapter, desired };
  }, transactionOptions));
  await syncMedia(desired);
  return adminChapterDto(chapter);
}

export async function saveChapter(actor: Staff, id: string, change: z.infer<typeof chapterPatch> | {
  publicationStatus: "published" | "archived"; version?: number;
}) {
  const db = await getStoryWriteDb();
  const { saved, desired, previous } = await db.client.withSession((session) => session.withTransaction(async () => {
    await checkActor(db, actor, session);
    const chapters = db.collection<Chapter>("chapters");
    const current = await chapters.findOne({ _id: new ObjectId(id) }, { session });
    if (!current) throw new StoryError(404, "Không tìm thấy chương.");
    const story = await scopedStory(db, actor, current.storyId, session);
    if (story.type === "comic") throw new StoryError(409, "Dùng gói nhập để cập nhật chương truyện tranh.");
    const { version, ...changes } = change;
    const expected = version ?? current.version ?? 0;
    if (expected !== (current.version ?? 0)) {
      throw new StoryError(409, "Chương đã được cập nhật. Hãy tải bản mới trước khi sửa.");
    }
    const now = new Date();
    const publicStory = story.publicationStatus === "published";
    const previous = chapterRefs(current, id, publicStory);
    let action = "chapter.update";
    let publish = false;
    if ("publicationStatus" in changes) {
      if (changes.publicationStatus === current.publicationStatus) return { saved: current, desired: previous, previous };
      publish = changes.publicationStatus === "published";
      if (publish && (!story.rightsNote?.trim() || !current.content.trim())) {
        throw new StoryError(400, "Cần thông tin quyền sử dụng của truyện và nội dung chương.");
      }
      action = publish ? "chapter.publish" : "chapter.archive";
    }

    const desired = chapterRefs({ ...current, ...changes }, id, publicStory);
    const audioDurationSeconds = await stageChapterAudio(actor, desired, previous);
    await touchStory(db, story, session, publish, now);
    const result = await chapters.findOneAndUpdate(
      { _id: current._id, ...versionFilter(expected) },
      { $set: { ...changes, ...(audioDurationSeconds !== undefined && { audioDurationSeconds }),
        updatedAt: now, ...(publish ? { publishedAt: now } : {}) }, $inc: { version: 1 } },
      { session, returnDocument: "after" },
    );
    if (!result) throw new StoryError(409, "Chương đã thay đổi. Hãy tải lại.");
    await audit(db, actor, "chapter", current._id, action, session, { storyId: story._id });
    return { saved: result, desired, previous };
  }, transactionOptions));
  await syncMedia(desired, previous);
  return adminChapterDto(saved);
}

export async function saveGenre(actor: Staff, input: Partial<z.infer<typeof genreInput>>, genreId?: string) {
  adminOnly(actor);
  const db = await getStoryWriteDb();
  return db.client.withSession((session) => session.withTransaction(async () => {
    await checkActor(db, actor, session);
    const collection = db.collection<Genre>("genres");
    const now = new Date();
    if (!genreId) {
      const genre = { ...genreInput.parse(input), _id: new ObjectId(), createdAt: now, updatedAt: now };
      await collection.insertOne(genre, { session });
      await audit(db, actor, "genre", genre._id, "genre.create", session);
      return genreDto(genre);
    }
    const result = await collection.findOneAndUpdate({ _id: new ObjectId(genreId) },
      { $set: { ...input, updatedAt: now } }, { session, returnDocument: "after" });
    if (!result) throw new StoryError(404, "Không tìm thấy thể loại.");
    await audit(db, actor, "genre", result._id, "genre.update", session);
    return genreDto(result);
  }, transactionOptions));
}

export async function listMembers(actor: Staff, q = "", requestedPage = 1) {
  adminOnly(actor);
  const db = await getMongoDb();
  const users = db.collection<AuthUser>(authCollections.user);
  const regex = q ? { $regex: literalRegex(q), $options: "i" } : undefined;
  const filter: Filter<AuthUser> = { emailVerified: true, ...(regex ? { $or: [{ email: regex }, { name: regex }] } : {}) };
  const total = await users.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / 25));
  const page = Math.min(pages, requestedPage);
  const records = await users.find(filter).sort({ _id: -1 }).skip((page - 1) * 25).limit(25).toArray();
  const profiles = await db.collection<EditProfile>("profiles").find({
    authUserId: { $in: records.map((record) => record._id.toHexString()) },
  }).toArray();
  const byId = new Map(profiles.map((profile) => [profile.authUserId, profile]));
  return { members: records.map((record) => {
    const id = record._id.toHexString();
    const profile = byId.get(id);
    return { id, name: profile?.displayName ?? record.name, email: record.email, role: profile?.role ?? "member" as const };
  }), total, page, pages };
}

export async function listEditors(actor: Staff) {
  adminOnly(actor);
  const db = await getMongoDb();
  const profiles = await db.collection<EditProfile>("profiles").find({ role: "editor" })
    .sort({ displayName: 1 }).toArray();
  return profiles.filter((profile) => objectId.safeParse(profile.authUserId).success)
    .map((profile) => ({ id: profile.authUserId, name: profile.displayName }));
}

export async function changeRole(actor: Staff, authUserId: string, role: Role) {
  adminOnly(actor);
  if (actor.id === authUserId && role !== "admin") throw new StoryError(409, "Bạn đang dùng tài khoản này để quản trị.");
  const db = await getStoryWriteDb();
  const user = await db.collection<AuthUser>(authCollections.user).findOne({ _id: new ObjectId(authUserId), emailVerified: true });
  if (!user) throw new StoryError(404, "Không tìm thấy tài khoản đã xác minh.");
  await ensureProfile(authUserId, user.name);
  return db.client.withSession((session) => session.withTransaction(async () => {
    await checkActor(db, actor, session);
    const profiles = db.collection<EditProfile>("profiles");
    const before = await profiles.findOne({ authUserId }, { session });
    if (!before) throw new StoryError(404, "Không tìm thấy hồ sơ.");
    if (before.role === role) return { id: authUserId, role };
    await profiles.updateOne({ authUserId }, { $set: { role, updatedAt: new Date() } }, { session });
    if (before.role === "editor") {
      await db.collection<Story>("stories").updateMany({ editorUserIds: authUserId },
        { $pull: { editorUserIds: authUserId }, $inc: { version: 1 }, $set: { updatedAt: new Date() } }, { session });
    }
    await audit(db, actor, "member", authUserId, "member.role", session, { from: before.role, to: role });
    return { id: authUserId, role };
  }, transactionOptions));
}

export async function assignEditors(actor: Staff, storyId: string, editorUserIds: string[]) {
  adminOnly(actor);
  const db = await getStoryWriteDb();
  return db.client.withSession((session) => session.withTransaction(async () => {
    await checkActor(db, actor, session);
    const story = await scopedStory(db, actor, new ObjectId(storyId), session);
    if (editorUserIds.length) {
      const result = await db.collection<EditProfile>("profiles").updateMany(
        { authUserId: { $in: editorUserIds }, role: "editor" },
        { $inc: { contentAuthorizationVersion: 1 } },
        { session },
      );
      if (result.matchedCount !== editorUserIds.length) throw new StoryError(400, "Chọn tài khoản hiện có vai trò biên tập viên.");
    }
    const result = await db.collection<Story>("stories").findOneAndUpdate({ _id: story._id },
      { $set: { editorUserIds, updatedAt: new Date() }, $inc: { version: 1 } }, { session, returnDocument: "after" });
    if (!result) throw new StoryError(404, "Không tìm thấy truyện.");
    await audit(db, actor, "story", story._id, "story.assignEditors", session, { editorUserIds });
    return adminStoryDto(result);
  }, transactionOptions));
}

export type AdminStory = ReturnType<typeof adminStoryDto>;
export type AdminChapter = ReturnType<typeof adminChapterDto>;
export type EditorOption = Awaited<ReturnType<typeof listEditors>>[number];
