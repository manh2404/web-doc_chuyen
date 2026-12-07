import { z } from "zod";
import { chapterNumber, completion, normalizeText, slug } from "../stories/schema.mts";

export const limits = { comics: 100, chapters: 1000, pages: 300, image: 10 * 1024 ** 2,
  archive: 512 * 1024 ** 2, uncompressed: 1024 ** 3, entries: 20_000, manifest: 4 * 1024 ** 2, pixels: 40_000_000 };
export const key = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$/);
const text = (max: number) => z.string().trim().min(1).max(max);
export const rightsActions = z.enum(["metadata", "cover", "pages", "translation", "redisplay"]);
const https = z.url({ protocol: /^https$/ }).max(1000);
export const registrySource = z.object({
  key, name: text(160), adapter: z.enum(["local", "peppercarrot"]),
  enabled: z.boolean().default(true), syncEnabled: z.boolean().default(false),
}).strict().refine((value) => value.adapter !== "peppercarrot" || value.key === "peppercarrot");
export const registryRights = z.object({
  key, sourceKey: key, workId: key, licenseName: text(160), licenseUrl: https.optional(), evidence: text(1000),
  rightsHolder: text(300), attribution: text(4000), sourceUrl: https.optional(),
  allowedActions: z.array(rightsActions).min(1).refine((items) => new Set(items).size === items.length),
  chapterIds: z.array(key).max(limits.chapters).optional(),
  chapterCredits: z.array(z.object({ id: key, title: text(160), attribution: text(2500) }).strict()).max(limits.chapters).optional(),
  expiresAt: z.iso.datetime({ offset: true }).optional(),
  fixture: z.boolean().default(false),
}).strict();
export type ImportSource = z.infer<typeof registrySource> & { updatedAt: Date; lastSuccessfulSyncAt?: Date };
export type Rights = Omit<z.infer<typeof registryRights>, "expiresAt"> & {
  status: "pending" | "verified" | "revoked"; verifiedAt?: Date; verifiedBy?: string; expiresAt?: Date;
};

export const manifestPath = z.string().min(1).max(400).refine((path) =>
  path.split("/").every((segment) => segment.length > 0 && !/^(?:\.{1,2}|.*[. ])$/u.test(segment) &&
    !/[\\:<>"|?*\p{Cc}]/u.test(segment) && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment)),
"Đường dẫn phải là đường dẫn tương đối hợp lệ.");

const chapter = z.object({
  externalId: key, numberLabel: text(48), sortOrder: chapterNumber, title: text(160),
  pages: z.array(manifestPath).min(1).max(limits.pages).optional(),
  archive: manifestPath.optional(), attribution: text(2500).optional(),
}).strict().refine((value) => Boolean(value.archive || value.pages), "Cần danh sách trang hoặc ZIP/CBZ.");

export const manifestSchema = z.object({
  schemaVersion: z.literal(1), sourceKey: key, externalId: key, rightsRef: key, slug: slug.optional(),
  title: text(140), alternativeTitles: z.array(text(140)).max(20).default([]),
  author: text(100), artist: text(160).optional(), translator: text(160).optional(),
  description: text(3500), genres: z.array(text(100)).max(8).default([]),
  status: completion, type: z.literal("comic"), cover: manifestPath,
  chapters: z.array(chapter).min(1).max(limits.chapters),
}).strict().superRefine(({ chapters }, ctx) => {
  const unique = (items: (string | number)[]) => new Set(items).size === items.length;
  if (!unique(chapters.map((value) => value.sortOrder)) || !unique(chapters.map((value) => value.externalId))) {
    ctx.addIssue({ code: "custom", path: ["chapters"], message: "Trùng định danh hoặc số chương." });
  }
  chapters.forEach(({ pages }, index) => {
    if (pages && !unique(pages.map((page) => page.normalize("NFC").toLowerCase()))) {
      ctx.addIssue({ code: "custom", path: ["chapters", index, "pages"], message: "Trùng tên tệp trang." });
    }
  });
});
export type ComicManifest = z.infer<typeof manifestSchema>;
export type ComicAsset = { sha256: string; width: number; height: number; sizeBytes: number; mime: "image/jpeg" | "image/png" | "image/webp" };
export type ComicStoryData = {
  type: "comic"; sourceKey: string; externalId: string; rightsRef: string; comicRightsExpiresAt?: Date | null;
  original: { name: string; licenseName: string; licenseUrl?: string; url?: string; attribution: string };
  alternativeTitles: string[]; normalizedAlternativeTitles: string[]; artist?: string; translator?: string;
  comicCover: ComicAsset;
  comicCoverThumbnail?: ComicAsset;
  pendingComicCover?: ComicAsset;
  pendingComicCoverThumbnail?: ComicAsset;
};
export type ComicEdition = { checksum: string; pages: ComicAsset[]; title: string; numberLabel: string; attribution?: string };
export type ComicChapterData = { sourceKey: string; externalId: string; comic?: ComicEdition; pendingComic?: ComicEdition };

export class ImportError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  constructor(code: string, message: string, retryable = false) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

export function permittedRights(record: Rights | null, source: ImportSource | null, workId: string, fixtureTarget: boolean, now = new Date()) {
  return Boolean(source?.enabled && record?.status === "verified" && source.key === record.sourceKey &&
    record.workId === workId && (!record.expiresAt || record.expiresAt > now) &&
    (!record.fixture || fixtureTarget) && (["metadata", "cover", "pages", "redisplay"] as const)
      .every((action) => record.allowedActions.includes(action)));
}

export function comicSlug(value: string) {
  return normalizeText(value).replace(/[^a-z0-9]+/g, "-").slice(0, 120).replace(/^-|-$/g, "") || "truyen-tranh";
}

export const naturalOrder = new Intl.Collator("vi", { numeric: true, sensitivity: "base" }).compare;
