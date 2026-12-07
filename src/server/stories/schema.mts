import { z } from "zod";
import type { ObjectId } from "mongodb";
import type { ComicChapterData, ComicStoryData } from "../comics/model.mts";

export const objectId = z.string().regex(/^[0-9a-f]{24}$/i).transform((value) => value.toLowerCase());
export const slug = z.string().min(1).max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const publication = z.enum(["draft", "published", "archived"]);
export const completion = z.enum(["ongoing", "completed"]);
export const chapterNumber = z.number().min(0).max(100_000).refine((number) => Number(number.toFixed(3)) === number);
export const chapterPathNumber = z.string().regex(/^\d{1,6}(?:\.\d{1,3})?$/).transform(Number).pipe(chapterNumber);
export const versionNumber = z.number().int().min(0).max(2_000_000_000);

const tags = z.array(objectId).max(8).refine((items) => new Set(items).size === items.length);
export const coverSchema = z.object({
  src: z.string().regex(/^\/images\/stories\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(png|webp|jpe?g)$/).optional(),
  alt: z.string().trim().min(1).max(150),
  cell: z.number().int().min(0).max(2).optional(),
  assetId: objectId.optional(),
}).strict().refine((value) => Boolean(value.src || value.assetId));
const illustration = z.object({ assetId: objectId, alt: z.string().trim().min(1).max(150) }).strict();

export const storyInput = z.object({
  title: z.string().trim().min(1).max(140),
  slug,
  author: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(3500),
  rightsNote: z.string().trim().max(700),
  genreIds: tags,
  completionStatus: completion,
  cover: coverSchema.nullable(),
  illustrations: z.array(illustration).max(6).optional(),
  featured: z.boolean(),
}).strict();

export const storyPatch = storyInput.partial().extend({
  publicationStatus: publication.optional(),
  version: versionNumber.optional(),
}).strict();
export const genreInput = z.object({
  name: z.string().trim().min(1).max(100),
  slug,
  description: z.string().trim().max(400).default(""),
}).strict();
export const chapterInput = z.object({
  chapterNumber: chapterNumber.min(0.001),
  numberLabel: z.string().trim().min(1).max(48).nullable().optional(),
  title: z.string().trim().min(1).max(160),
  content: z.string().trim().min(1).max(50_000),
  audioAssetId: objectId.nullable().optional(),
}).strict();
export const chapterPatch = chapterInput.partial().extend({ version: versionNumber }).strict();
export const chapterState = z.object({ version: versionNumber.optional() }).strict();
export const editorInput = z.object({
  editorUserIds: z.array(objectId).max(40).refine((items) => new Set(items).size === items.length),
}).strict();
export const memberRole = z.enum(["member", "editor", "admin"]);
export const memberInput = z.object({ role: memberRole }).strict();

const pageValue = z.string().regex(/^\d{1,4}$/).transform(Number);
export const pageQuery = z.object({
  page: pageValue.pipe(z.number().int().min(1).max(1000)).optional(),
  limit: pageValue.pipe(z.number().int().min(1).max(50)).optional(),
});
export const storyQuery = pageQuery.extend({
  q: z.string().trim().max(100).default(""),
  genre: slug.optional(),
  status: completion.optional(),
  type: z.enum(["comic", "novel"]).optional(),
  sort: z.enum(["updated", "title", "reads"]).default("updated"),
});
export const chapterQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  order: z.enum(["oldest", "newest"]).optional(),
});
export type StoryQuery = z.infer<typeof storyQuery>;

export function queryValues(params: URLSearchParams, keys: string[]) {
  return Object.fromEntries(keys.flatMap((key) => {
    const value = params.get(key);
    return value ? [[key, value]] : [];
  }));
}

export const storyQueryKeys = ["q", "genre", "status", "type", "sort", "page", "limit"];
export type Publication = z.infer<typeof publication>;
export type Completion = z.infer<typeof completion>;
export type Cover = z.infer<typeof coverSchema>;
export type Staff = { id: string; role: "editor" | "admin" };

export type Genre = z.infer<typeof genreInput> & { createdAt: Date; updatedAt: Date };
export type Story = Omit<z.infer<typeof storyInput>, "genreIds"> & Partial<ComicStoryData> & {
  genreIds: ObjectId[];
  normalizedTitle: string;
  normalizedAuthor: string;
  publicationStatus: Publication;
  editorUserIds: string[];
  version: number;
  coverAssetId?: string | null;
  lastPublishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Chapter = z.infer<typeof chapterInput> & Partial<ComicChapterData> & {
  storyId: ObjectId;
  publicationStatus: Publication;
  version: number;
  publishedAt?: Date | null;
  audioDurationSeconds?: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export function normalizeText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d").trim().replace(/\s+/g, " ");
}
export const literalRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const vietnameseLetters: Record<string, string> = {
  a: "aàáảãạăằắẳẵặâầấẩẫậ", e: "eèéẻẽẹêềếểễệ", i: "iìíỉĩị", o: "oòóỏõọôồốổỗộơờớởỡợ",
  u: "uùúủũụưừứửữự", y: "yỳýỷỹỵ", d: "dđ",
};

export function vietnameseTitlePattern(value: string) {
  return Array.from(normalizeText(value), (char) => char === " " ? "\\s+"
    : vietnameseLetters[char] ? "[" + vietnameseLetters[char] + "]" : literalRegex(char)).join("");
}
