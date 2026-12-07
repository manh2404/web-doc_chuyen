import { ObjectId } from "mongodb";
import { ensureDevelopmentIndexes } from "../src/server/db/indexes.mts";
import { getMongoDb } from "../src/server/db/mongodb.mts";
import { createStoryIndexes } from "../src/server/stories/indexes.mts";
import { chapterInput, normalizeText, storyInput, type Chapter, type Genre, type Story } from "../src/server/stories/schema.mts";
import { MongoTaskError, runMongoTask } from "./mongo-task.mts";
import { genres, samples } from "./stories-samples.mts";

await runMongoTask(async () => {
  if ((process.env.NODE_ENV ?? "development") !== "development") {
    throw new MongoTaskError("Chỉ nạp truyện mẫu trong môi trường development.");
  }
  const db = await getMongoDb();
  await ensureDevelopmentIndexes(db);
  await createStoryIndexes(db);
  const now = new Date();
  const genreIds: ObjectId[] = [];

  for (const genre of genres) {
    const result = await db.collection<Genre>("genres").findOneAndUpdate({ slug: genre.slug },
      { $setOnInsert: { ...genre, createdAt: now, updatedAt: now } }, { upsert: true, returnDocument: "after" });
    if (!result) throw new Error("Genre seed missing");
    genreIds.push(result._id);
  }

  let insertedStories = 0;
  let insertedChapters = 0;
  for (const [cell, sample] of samples.entries()) {
    const inserted = await db.client.withSession((session) => session.withTransaction(async () => {
      const genreId = genreIds[sample.genre];
      const fields = storyInput.parse({
        title: sample.title, slug: sample.slug, description: sample.description, author: sample.author,
        completionStatus: sample.completionStatus, rightsNote: "Truyện hư cấu tự viết cho bộ dữ liệu mẫu Hiên Truyện.",
        genreIds: [genreId.toHexString()], cover: { src: "/images/stories/covers.png", alt: `Minh họa ${sample.title}`, cell },
        featured: true,
      });
      const stories = db.collection<Story & { isDevelopmentSeed?: boolean }>("stories");
      const initialId = new ObjectId();
      const story = await stories.findOneAndUpdate({ slug: fields.slug }, {
        $setOnInsert: { _id: initialId, ...fields, genreIds: [genreId], editorUserIds: [], publicationStatus: "published",
          normalizedTitle: normalizeText(fields.title), normalizedAuthor: normalizeText(fields.author),
          version: 0, createdAt: now, updatedAt: now, lastPublishedAt: now, isDevelopmentSeed: true },
      }, { upsert: true, returnDocument: "after", session });
      if (!story) throw new Error("Story seed missing");
      if (!story.isDevelopmentSeed) {
        throw new MongoTaskError(`Slug ${sample.slug} đã thuộc một truyện hiện có. Hãy chọn slug khác cho dữ liệu mẫu.`);
      }
      const operations = sample.chapters.map((chapter, index) => {
        const data = chapterInput.parse({ ...chapter, chapterNumber: index + 1 });
        return { updateOne: {
          filter: { storyId: story._id, chapterNumber: data.chapterNumber },
          update: { $setOnInsert: { ...data, storyId: story._id, publicationStatus: "published" as const,
            version: 0, publishedAt: now, createdAt: now, updatedAt: now, isDevelopmentSeed: true } },
          upsert: true,
        } };
      });
      const result = await db.collection<Chapter>("chapters").bulkWrite(operations, { session });
      return { story: story._id.equals(initialId) ? 1 : 0, chapters: result.upsertedCount };
    }));
    insertedStories += inserted.story;
    insertedChapters += inserted.chapters;
  }

  console.log(`Đã kiểm tra 3 truyện, 9 chương mẫu trong ${db.databaseName}. Thêm mới ${insertedStories} truyện, ${insertedChapters} chương.`);
});
