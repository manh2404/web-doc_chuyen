import type { Db } from "mongodb";
import { getMongoDb } from "../db/mongodb.mts";

export async function createStoryIndexes(db: Db) {
  await Promise.all([
    db.collection("stories").createIndexes([
      { key: { slug: 1 }, unique: true, name: "stories_slug_uidx" },
      { key: { publicationStatus: 1, lastPublishedAt: -1 }, name: "stories_public_idx" },
      { key: { genreIds: 1 }, name: "stories_genre_idx" },
      { key: { editorUserIds: 1 }, name: "stories_editor_idx" },
    ]),
    db.collection("chapters").createIndexes([
      { key: { storyId: 1, chapterNumber: 1 }, unique: true, name: "chapters_number_uidx" },
      { key: { storyId: 1, publicationStatus: 1, chapterNumber: 1 }, name: "chapters_public_idx" },
      { key: { storyId: 1, publicationStatus: 1, publishedAt: -1, chapterNumber: -1 }, name: "chapters_publication_date_idx" },
    ]),
    db.collection("bookshelves").createIndex({ authUserId: 1, storyId: 1 }, { unique: true, name: "bookshelves_owner_story_uidx" }),
    db.collection("reading_progress").createIndex({ authUserId: 1, storyId: 1 }, { unique: true, name: "reading_progress_owner_story_uidx" }),
    db.collection("content_audit").createIndex({ entityType: 1, entityId: 1, timestamp: -1 }, { name: "content_audit_entity_idx" }),
    db.collection("story_readers").createIndex({ day: 1, storyId: 1 }, { name: "story_readers_day_idx" }),
    db.collection("story_readers").createIndex({ storyId: 1 }, { name: "story_readers_story_idx" }),
  ]);
}

let initialization: Promise<void> | undefined;

export async function getStoryWriteDb() {
  const db = await getMongoDb();
  initialization ??= createStoryIndexes(db).catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  await initialization;
  return db;
}
