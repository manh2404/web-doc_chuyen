import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import type { Db } from "mongodb";
import { z } from "zod";
import { blobPath, checksum, inspectImage, saveBlob, type Input } from "./files.mts";
import { downloadFeedAsset } from "./feed-http.mts";
import { importWorks, type Checkpoint, type ImportReport } from "./import.mts";
import { ImportError, limits, type ComicAsset, type ComicManifest } from "./model.mts";
import { loadRights, rights, sources } from "./repository.mts";

const origin = "https://www.peppercarrot.com";
const workId = "peppercarrot-vi";
const commonCredits = "Tranh và kịch bản: David Revoy. Bản dịch tiếng Việt: Binh Pham. Thế giới Hereva do David Revoy sáng tạo; Craig Maloney bảo trợ; nhóm tác giả và hiệu đính được ghi trên trang nguồn và trang ghi công.";
const verifiedEpisodes = new Map([
  ["ep01_Potion-of-Flight", "Thuốc Lơ Lửng"],
  ["ep02_Rainbow-potions", "Thuốc cầu vồng"],
  ["ep03_The-secret-ingredients", "Nguyên liệu bí mật"],
]);
const feedSchema = z.array(z.object({ name: z.string().regex(/^ep\d{2,4}_[a-zA-Z0-9-]+$/),
  total_pages: z.number().int().min(1).max(100), translated_languages: z.array(z.string()).max(250) })).max(200);
type FeedAsset = { path: string; etag?: string; modified?: string; blob: ComicAsset };

export async function importFeed(db: Db, key: string, apply: boolean, checkpoint: Checkpoint, report: ImportReport) {
  const source = await sources(db).findOne({ key, enabled: true });
  if (!source || source.adapter !== "peppercarrot" || !source.syncEnabled || (apply && process.env.COMIC_SYNC_ENABLED !== "1")) {
    throw new ImportError("SOURCE_DISABLED", "Cần bật đồng bộ cho nguồn đã duyệt và cấu hình COMIC_SYNC_ENABLED=1 để ghi.");
  }
  const grant = await rights(db).findOne({ sourceKey: key, workId, status: "verified" }, { sort: { verifiedAt: -1 } });
  if (!grant || !grant.allowedActions.includes("translation") || !grant.chapterIds?.length) {
    throw new ImportError("RIGHTS_TRANSLATION", "Nguồn này cần hồ sơ quyền chỉ rõ từng tập dịch.");
  }
  await loadRights(db, key, grant.key, workId);
  await checkpoint(report, "peppercarrot-index");
  const feed = await downloadFeedAsset(new URL("/0_sources/episodes.json", origin), limits.manifest);
  let index: z.infer<typeof feedSchema>;
  try { index = feedSchema.parse(JSON.parse(feed.bytes?.toString("utf8") ?? "")); }
  catch { throw new ImportError("SOURCE_FORMAT", "Danh mục của Pepper&Carrot khác định dạng tài liệu."); }
  const credits = new Map(grant.chapterCredits?.map((chapter) => [chapter.id, chapter]));
  const allowed = index.filter((item) => item.translated_languages.includes("vi") &&
    grant.chapterIds?.includes(item.name) && (verifiedEpisodes.has(item.name) || credits.has(item.name)));
  if (!allowed.length) throw new ImportError("SOURCE_EMPTY", "Nguồn chưa trả tập tiếng Việt phù hợp hồ sơ quyền.");

  const cache = db.collection<FeedAsset>("comic_feed_assets");
  if (apply) await cache.createIndex({ path: 1 }, { name: "comic_feed_path_uidx", unique: true });
  const urls: Record<string, string> = Object.create(null);
  const chapterList = allowed.map((episode) => {
    const digits = episode.name.slice(2).split("_")[0];
    const prefix = "/0_sources/" + episode.name + "/low-res/vi_Pepper-and-Carrot_by-David-Revoy_E" + digits;
    urls[episode.name + "-cover.jpg"] = prefix + ".jpg";
    const pages = Array.from({ length: episode.total_pages + 1 }, (_, number) => {
      const name = episode.name + "-p" + String(number).padStart(2, "0") + ".jpg";
      urls[name] = prefix + "P" + String(number).padStart(2, "0") + ".jpg";
      return name;
    });
    const credit = credits.get(episode.name);
    return { externalId: episode.name, numberLabel: digits.replace(/^0+/, "") || "0", sortOrder: Number(digits),
      title: credit?.title ?? verifiedEpisodes.get(episode.name)!, pages,
      attribution: (credit?.attribution ?? commonCredits) + " " + origin + "/vi/webcomic-sources/" + episode.name + ".html" };
  });
  const manifest: ComicManifest = {
    schemaVersion: 1, sourceKey: key, rightsRef: grant.key, externalId: workId, slug: "hat-tieu-va-ca-rot",
    title: "Hạt Tiêu & Cà Rốt", alternativeTitles: ["Pepper&Carrot", "Pepper and Carrot"], author: "David Revoy",
    artist: "David Revoy",
    description: "Những chuyến phiêu lưu của cô phù thủy nhỏ Hạt Tiêu và mèo Cà Rốt trong thế giới Hereva.",
    genres: ["Kỳ ảo", "Phiêu lưu"], status: "ongoing", type: "comic",
    cover: allowed[0].name + "-cover.jpg", chapters: chapterList,
  };
  const input: Input = {
    entries: Object.keys(urls), manifests: [], close() {},
    async archive() { throw new ImportError("SOURCE_FORMAT", "Gói online dạng các trang ảnh riêng."); },
    async read(name, max) {
      const path = urls[name];
      if (!path) throw new ImportError("SOURCE_ASSET", "Ảnh nằm ngoài phạm vi nguồn đã duyệt.");
      const existing = await cache.findOne({ path });
      const stored = existing && await readFile(blobPath(existing.blob.sha256)).catch(() => null);
      const valid = stored && stored.length === existing?.blob.sizeBytes && checksum(stored) === existing?.blob.sha256;
      await delay(450);
      const downloaded = await downloadFeedAsset(new URL(path, origin), max,
        valid ? { etag: existing?.etag, modified: existing?.modified } : {});
      if (!downloaded.bytes) {
        if (stored && valid) return stored;
        throw new ImportError("SOURCE_CACHE", "Thiếu ảnh lưu cục bộ cho phản hồi 304.", true);
      }
      if (apply) {
        const blob = await inspectImage(downloaded.bytes);
        await saveBlob(blob, downloaded.bytes);
        await cache.updateOne({ path }, { $set: { path, blob, etag: downloaded.etag ?? "", modified: downloaded.modified ?? "" } }, { upsert: true });
      }
      return downloaded.bytes;
    },
  };
  return importWorks(db, [{ name: workId, readManifest: async () => manifest, input }], apply, checkpoint, report);
}
