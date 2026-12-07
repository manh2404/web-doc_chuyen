import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { getMongoDb } from "../src/server/db/mongodb.mts";
import { downloadFeedAsset } from "../src/server/comics/feed-http.mts";
import { importRoot, inspectImage } from "../src/server/comics/files.mts";
import { limits, type ComicManifest } from "../src/server/comics/model.mts";
import { loadRights } from "../src/server/comics/repository.mts";
import { MongoTaskError, runMongoTask } from "./mongo-task.mts";

const sourceKey = "mini-fantasy-original";
const rightsRef = "mini-fantasy-en-001-003-010";
const externalId = "mini-fantasy-theater-en";
const host = "https://www.peppercarrot.com";
const chosen = [["001", "Morning Routine"], ["003", "My treasure"], ["010", "Accept Yourself"]] as const;

await runMongoTask(async () => {
  try {
    const db = await getMongoDb();
    const { record } = await loadRights(db, sourceKey, rightsRef, externalId);
    if (!chosen.every(([id]) => record.chapterIds?.includes(id))) throw new MongoTaskError("Hồ sơ chưa duyệt đủ ba tập.");
    const folder = join(importRoot(), externalId);
    await mkdir(folder, { recursive: true });
    for (const [id] of chosen) {
      const url = new URL("/0_sources/miniFantasyTheater/hi-res/en_" + id + "_miniFantasyTheater.jpg", host);
      const { bytes } = await downloadFeedAsset(url, limits.image);
      if (!bytes || (await inspectImage(bytes)).mime !== "image/jpeg") throw new MongoTaskError("Ảnh nguồn không phải JPEG hợp lệ.");
      await writeFile(join(folder, id + ".jpg"), bytes);
      await delay(450);
    }
    const manifest: ComicManifest = {
      schemaVersion: 1, sourceKey, rightsRef, externalId, slug: "mini-fantasy-theater",
      title: "Mini Fantasy Theater", alternativeTitles: ["MiniFantasyTheater"], author: "David Revoy",
      artist: "David Revoy", description: "Tuyển tập truyện ngắn bốn khung về phép thuật và những cuộc phiêu lưu trong thế giới Hereva. Bản gốc tiếng Anh.",
      genres: ["Kỳ ảo", "Truyện ngắn"], status: "ongoing", type: "comic", cover: "001.jpg",
      chapters: chosen.map(([id, title]) => ({ externalId: id, numberLabel: String(Number(id)), sortOrder: Number(id), title,
        pages: [id + ".jpg"], attribution: "Tranh và kịch bản: David Revoy. CC BY-SA 4.0. Phiên bản tiếng Anh chính thức. " +
          host + "/en/miniFantasyTheater/" + id + ".html" })),
    };
    await writeFile(join(folder, "manifest.json"), JSON.stringify(manifest, null, 2));
    console.log(JSON.stringify({ input: externalId, chapters: chosen.length, pages: chosen.length }));
  } catch (error) {
    if (error instanceof MongoTaskError) throw error;
    throw new MongoTaskError("Không chuẩn bị được gói Mini Fantasy Theater. Kiểm tra nguồn HTTPS và hồ sơ quyền.");
  }
});
