import { createHash } from "node:crypto";
import { MongoServerError, ObjectId, type Db, type WithId } from "mongodb";
import { z } from "zod";
import { getMongoDb } from "../db/mongodb.mts";
import { genreMap, storyDto } from "./catalog.mts";
import { publicComicFilter } from "../comics/repository.mts";
import { StoryError } from "./http.mts";
import { getStoryWriteDb } from "./indexes.mts";
import { objectId, versionNumber, type Chapter, type Story } from "./schema.mts";

export const progressInput = z.object({
  chapterId: objectId,
  textPosition: z.number().min(0).max(1),
  audioPositionSeconds: z.number().min(0).max(7201).default(0),
  expectedVersion: versionNumber,
  operationId: z.string().min(8).max(100).regex(/^[A-Za-z0-9_-]+$/),
}).strict();

type Progress = {
  authUserId: string; storyId: ObjectId; chapterId?: ObjectId;
  textPosition: number; audioPositionSeconds: number; version: number;
  lastOperationId: string; lastPayloadHash?: string; updatedAt: Date; removedAt?: Date;
};

type Shelf = { authUserId: string; storyId: ObjectId; addedAt: Date };

async function availableStory(db: Db, id: ObjectId) {
  const story = await db.collection<Story>("stories").findOne({ _id: id, ...publicComicFilter() });
  if (!story) throw new StoryError(404, "Truyện chưa công khai hoặc đã được gỡ.");
  return story;
}

async function availableChapter(db: Db, storyId: ObjectId, chapterId: ObjectId) {
  return db.collection<Chapter>("chapters").findOne({ _id: chapterId, storyId, publicationStatus: "published" });
}

function progressDto(storyId: ObjectId, progress?: Progress | null, chapter?: WithId<Chapter> | null) {
  return {
    storyId: storyId.toHexString(),
    chapter: chapter && { id: chapter._id.toHexString(), number: chapter.chapterNumber, title: chapter.title } || null,
    textPosition: chapter ? progress?.textPosition ?? 0 : 0,
    audioPositionSeconds: chapter ? Math.min(progress?.audioPositionSeconds ?? 0, chapter.audioDurationSeconds ?? 0) : 0,
    version: progress?.version ?? 0,
    lastOperationId: progress?.lastOperationId || null,
    unavailable: Boolean(progress?.chapterId && !chapter),
    updatedAt: progress?.removedAt ? null : progress?.updatedAt.toISOString() ?? null,
  };
}

export async function readProgress(authUserId: string, storyValue: string) {
  const db = await getMongoDb();
  const storyId = new ObjectId(storyValue);
  await availableStory(db, storyId);
  const record = await db.collection<Progress>("reading_progress").findOne({ authUserId, storyId });
  return progressDto(storyId, record, record?.chapterId ? await availableChapter(db, storyId, record.chapterId) : null);
}

export async function writeProgress(authUserId: string, storyValue: string, input: z.infer<typeof progressInput>) {
  const db = await getStoryWriteDb();
  const storyId = new ObjectId(storyValue);
  const chapterId = new ObjectId(input.chapterId);
  await availableStory(db, storyId);
  const chapter = await availableChapter(db, storyId, chapterId);
  if (!chapter) throw new StoryError(404, "Chương không thuộc truyện này hoặc đã được gỡ.");
  if (input.audioPositionSeconds > (chapter.audioDurationSeconds ?? 0)) {
    throw new StoryError(400, "Vị trí nghe vượt thời lượng của audio chương.");
  }

  const collection = db.collection<Progress>("reading_progress");
  const scope = { authUserId, storyId };
  const payloadHash = createHash("sha256").update(JSON.stringify([
    input.chapterId, input.textPosition, input.audioPositionSeconds, input.expectedVersion,
  ])).digest("hex");
  function replay(record: Progress | null) {
    if (!record || record.lastOperationId !== input.operationId) return null;
    if (record.lastPayloadHash !== payloadHash) throw new StoryError(409, "Mã thao tác đã dùng cho tiến độ khác.");
    return progressDto(storyId, record, chapter);
  }

  const before = await collection.findOne(scope);
  const completed = replay(before);
  if (completed) return completed;
  if ((before?.version ?? 0) !== input.expectedVersion) {
    throw new StoryError(409, "Tiến độ đã đổi ở tab hoặc thiết bị khác.");
  }

  try {
    const updated = await collection.findOneAndUpdate({ ...scope, version: input.expectedVersion }, {
      $set: { chapterId, textPosition: input.textPosition, audioPositionSeconds: input.audioPositionSeconds,
        lastOperationId: input.operationId, lastPayloadHash: payloadHash, updatedAt: new Date() },
      $inc: { version: 1 },
      $unset: { removedAt: "" },
    }, { upsert: !before, returnDocument: "after" });
    if (updated) return progressDto(storyId, updated, chapter);
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
  }

  const current = replay(await collection.findOne(scope));
  if (current) return current;
  throw new StoryError(409, "Tiến độ đã đổi ở tab hoặc thiết bị khác.");
}

export async function removeHistory(authUserId: string, selected?: string) {
  const db = await getMongoDb();
  const now = new Date();
  const change = await db.collection<Progress>("reading_progress").updateMany({
    authUserId, ...(selected ? { storyId: new ObjectId(selected) } : {}), removedAt: { $exists: false },
  }, {
    $unset: { chapterId: "", lastPayloadHash: "" },
    $set: { removedAt: now, updatedAt: now, textPosition: 0, audioPositionSeconds: 0, lastOperationId: "" },
    $inc: { version: 1 },
  });
  return { removed: change.modifiedCount };
}

export async function addToBookshelf(authUserId: string, storyValue: string) {
  const db = await getStoryWriteDb();
  const storyId = new ObjectId(storyValue);
  await availableStory(db, storyId);
  const collection = db.collection<Shelf>("bookshelves");
  const scope = { authUserId, storyId };
  let entry;
  try {
    entry = await collection.findOneAndUpdate(scope, { $setOnInsert: { addedAt: new Date() } },
      { upsert: true, returnDocument: "after" });
  } catch (error) {
    if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
    entry = await collection.findOne(scope);
  }
  if (!entry) throw new Error("Missing bookshelf record");
  return { storyId: storyValue, saved: true, addedAt: entry.addedAt.toISOString() };
}

export async function removeFromBookshelf(authUserId: string, storyValue: string) {
  const db = await getMongoDb();
  await db.collection<Shelf>("bookshelves").deleteOne({ authUserId, storyId: new ObjectId(storyValue) });
  return { storyId: storyValue, saved: false };
}

type LibraryItem = {
  storyId: string;
  story: ReturnType<typeof storyDto> | null;
  saved: boolean;
  addedAt: string | null;
  progress: ReturnType<typeof progressDto> | null;
};

export async function listBookshelf(authUserId: string, includeProgressOnly = false) {
  const db = await getMongoDb();
  const [shelf, progress] = await Promise.all([
    db.collection<Shelf>("bookshelves").find({ authUserId }).sort({ addedAt: -1, _id: -1 }).toArray(),
    db.collection<Progress>("reading_progress").find({ authUserId, removedAt: { $exists: false } }).sort({ updatedAt: -1, _id: -1 }).toArray(),
  ]);
  const byShelf = new Map(shelf.map((row) => [String(row.storyId), row]));
  const byProgress = new Map(progress.map((row) => [String(row.storyId), row]));
  const ids = includeProgressOnly ? [...new Set([...byShelf.keys(), ...byProgress.keys()])] : [...byShelf.keys()];
  const [stories, chapters] = await Promise.all([
    db.collection<Story>("stories").find({ _id: { $in: ids.map((id) => new ObjectId(id)) }, ...publicComicFilter() }).toArray(),
    db.collection<Chapter>("chapters").find({
      _id: { $in: progress.flatMap((row) => row.chapterId ? [row.chapterId] : []) }, publicationStatus: "published",
    }).toArray(),
  ]);
  const genreLabels = await genreMap(db, stories);
  const byStory = new Map(stories.map((story) => [String(story._id), storyDto(story, genreLabels)]));
  const byChapter = new Map(chapters.map((row) => [String(row._id), row]));
  return ids.map((storyId): LibraryItem => {
    const item = byShelf.get(storyId);
    const reading = byProgress.get(storyId);
    const story = byStory.get(storyId) ?? null;
    const chapter = reading && byChapter.get(String(reading.chapterId));
    return {
      storyId, story, saved: Boolean(item), addedAt: item?.addedAt.toISOString() ?? null,
      progress: story && reading ? progressDto(reading.storyId, reading, chapter?.storyId.equals(reading.storyId) ? chapter : null) : null,
    };
  });
}

export type ProgressView = ReturnType<typeof progressDto>;
export type LibraryView = Awaited<ReturnType<typeof listBookshelf>>;
