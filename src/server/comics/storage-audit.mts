import { lstat, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Db } from "mongodb";
import { comicStorage } from "./files.mts";
import type { ComicAsset } from "./model.mts";
import { chapters, stories } from "./repository.mts";

export async function auditComicStorage(db: Db) {
  const used = new Set<string>();
  const mark = (asset?: ComicAsset) => { if (asset) used.add(asset.sha256); };
  for await (const story of stories(db).find({ type: "comic" }, { projection: {
    comicCover: 1, comicCoverThumbnail: 1, pendingComicCover: 1, pendingComicCoverThumbnail: 1,
  } })) {
    mark(story.comicCover);
    mark(story.comicCoverThumbnail);
    mark(story.pendingComicCover);
    mark(story.pendingComicCoverThumbnail);
  }
  for await (const chapter of chapters(db).find({ sourceKey: { $type: "string" } }, { projection: { comic: 1, pendingComic: 1 } })) {
    chapter.comic?.pages.forEach(mark);
    chapter.pendingComic?.pages.forEach(mark);
  }
  for await (const row of db.collection<{ blob: ComicAsset }>("comic_feed_assets").find({}, { projection: { blob: 1 } })) mark(row.blob);
  const root = comicStorage();
  const restore = new Set(used);
  const candidates: string[] = [];
  let sizeBytes = 0;
  const cutoff = Date.now() - 7 * 86_400_000;
  const directories = await readdir(root, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return [];
  });
  for (const directory of directories) {
    if (!directory.isDirectory() || !/^[a-f0-9]{2}$/.test(directory.name)) continue;
    for (const file of await readdir(join(root, directory.name), { withFileTypes: true })) {
      if (!file.isFile() || !/^[a-f0-9]{64}$/.test(file.name) || !file.name.startsWith(directory.name)) continue;
      if (restore.delete(file.name)) continue;
      const stat = await lstat(join(root, directory.name, file.name)).catch(() => null);
      if (stat?.isFile() && stat.mtimeMs < cutoff) { candidates.push(file.name); sizeBytes += stat.size; }
    }
  }
  return { referenced: used.size, missing: [...restore], candidates, sizeBytes, deleteApplied: false };
}
