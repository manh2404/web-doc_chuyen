import type { Db, Filter, WithId } from "mongodb";
import { getMongoDb } from "../db/mongodb.mts";
import { StoryError } from "./http.mts";
import { ImportError } from "../comics/model.mts";
import { publicComicFilter, requireStoryRights } from "../comics/repository.mts";
import { chapterPathNumber, literalRegex, normalizeText, slug, vietnameseTitlePattern, type Chapter, type Cover, type Genre, type Story, type StoryQuery } from "./schema.mts";

export function genreDto({ _id, name, slug, description }: WithId<Genre>) {
  return { id: _id.toHexString(), name, slug, description: description ?? "" };
}

export async function listGenres() {
  const db = await getMongoDb();
  return (await db.collection<Genre>("genres").find().sort({ name: 1, _id: 1 }).toArray()).map(genreDto);
}

export function storyDto(story: WithId<Story>, genres: Map<string, ReturnType<typeof genreDto>> = new Map()) {
  const cover: (Cover & { comicUrl?: string }) | null = story.comicCover ? {
    alt: "Bìa " + story.title, comicUrl: "/api/v1/comic-media/" + story._id.toHexString() + "/cover",
  } : story.cover ?? null;
  return {
    id: story._id.toHexString(), slug: story.slug, title: story.title, author: story.author,
    description: story.description, cover, completionStatus: story.completionStatus,
    type: story.type ?? "novel", alternativeTitles: story.alternativeTitles ?? [], artist: story.artist,
    translator: story.translator, original: story.original,
    illustrations: story.illustrations ?? [],
    genres: (story.genreIds ?? []).flatMap((value) => {
      const genre = genres.get(value.toHexString());
      return genre ? [genre] : [];
    }),
    lastPublishedAt: story.lastPublishedAt?.toISOString() ?? null,
  };
}

export async function genreMap(db: Db, docs: WithId<Story>[]) {
  const ids = docs.flatMap((story) => story.genreIds ?? []);
  const genres = await db.collection<Genre>("genres").find({ _id: { $in: ids } }).toArray();
  return new Map(genres.map((doc) => [doc._id.toHexString(), genreDto(doc)]));
}

export async function listStories(query: StoryQuery, featuredOnly = false) {
  const db = await getMongoDb();
  const filter: Filter<Story> = publicComicFilter();
  if (featuredOnly) filter.featured = true;
  if (query.status) filter.completionStatus = query.status;
  if (query.type) filter.type = query.type === "comic" ? "comic" : { $ne: "comic" };
  if (query.genre) {
    const genre = await db.collection<Genre>("genres").findOne({ slug: query.genre });
    filter.genreIds = { $in: genre ? [genre._id] : [] };
  }
  if (query.q) {
    const normalized = normalizeText(query.q);
    const regex = normalized.split(" ").map(literalRegex).join("\\s+");
    if (regex) filter.$or = [{ normalizedTitle: { $regex: regex } }, { normalizedAuthor: { $regex: regex } },
      { normalizedAlternativeTitles: { $regex: regex } }];
  }

  const collection = db.collection<Story>("stories");
  const limit = query.limit ?? 9;
  const total = await collection.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(query.page ?? 1, pages);
  const order = query.sort === "title" ? { normalizedTitle: 1, _id: 1 }
    : query.sort === "reads" ? { readerCount: -1, lastPublishedAt: -1, _id: 1 } : { lastPublishedAt: -1, _id: 1 };
  const docs = await collection.aggregate<CatalogRow>([
    { $match: filter },
    ...(query.sort === "title" ? [] : [publicationLookup, publicationDate]),
    ...(query.sort === "reads" ? [{ $lookup: { from: "story_readers", localField: "_id", foreignField: "storyId", as: "reading",
      pipeline: [{ $count: "total" }] } }, { $set: { readerCount: { $ifNull: [{ $first: "$reading.total" }, 0] } } }] : []),
    { $sort: order }, { $skip: (page - 1) * limit }, { $limit: limit }, latestChapterLookup,
  ]).toArray();
  return { stories: await catalogStories(db, docs), page, pages, total };
}

export async function publicStory(db: Db, storySlug: string) {
  if (!slug.safeParse(storySlug).success) return null;
  const story = await db.collection<Story>("stories").findOne({ slug: storySlug, ...publicComicFilter() });
  if (story?.type === "comic") {
    try { await requireStoryRights(db, story); }
    catch (error) { if (error instanceof ImportError) return null; throw error; }
  }
  return story;
}

export async function getStory(storySlug: string) {
  const db = await getMongoDb();
  const found = await publicStory(db, storySlug);
  if (!found) return null;
  const [genres, latest] = await Promise.all([genreMap(db, [found]),
    db.collection<Chapter>("chapters").findOne({ storyId: found._id, publicationStatus: "published" },
      { sort: { publishedAt: -1, chapterNumber: -1 }, projection: { publishedAt: 1 } })]);
  return storyDto({ ...found, lastPublishedAt: latest?.publishedAt ?? null }, genres);
}

export function chapterSummary(chapter: WithId<Chapter>) {
  return { id: chapter._id.toHexString(), chapterNumber: chapter.chapterNumber,
    numberLabel: chapter.numberLabel ?? null, title: chapter.title, publishedAt: chapter.publishedAt?.toISOString() ?? null };
}

export const publicationLookup = {
  $lookup: { from: "chapters", localField: "_id", foreignField: "storyId", as: "publication", pipeline: [
    { $match: { publicationStatus: "published" } },
    { $sort: { publishedAt: -1, chapterNumber: -1 } }, { $limit: 1 }, { $project: { publishedAt: 1 } },
  ] },
};
export const publicationDate = { $set: { lastPublishedAt: { $first: "$publication.publishedAt" } } };

export const latestChapterLookup = {
  $lookup: {
    from: "chapters", localField: "_id", foreignField: "storyId", as: "latestChapters",
    pipeline: [
      { $match: { publicationStatus: "published" } },
      { $sort: { chapterNumber: -1 } },
      { $limit: 3 },
      { $project: { title: 1, numberLabel: 1, chapterNumber: 1, publishedAt: 1 } },
    ],
  },
};

export type ChapterSummary = ReturnType<typeof chapterSummary>;
export type CatalogStory = StoryView & { latestChapters: ChapterSummary[] };
type CatalogRow = WithId<Story> & { latestChapters?: WithId<Chapter>[] };

export async function catalogStories(db: Db, items: (WithId<Story> & { latestChapters?: WithId<Chapter>[] })[]) {
  const genres = await genreMap(db, items);
  return items.map((item): CatalogStory => ({
    ...storyDto(item, genres), latestChapters: (item.latestChapters ?? []).map(chapterSummary),
  }));
}

export async function listChapters(storySlug: string, query: { page?: number; limit?: number; order?: "oldest" | "newest"; q?: string } = {}) {
  const db = await getMongoDb();
  const story = await publicStory(db, storySlug);
  if (!story) throw new StoryError(404, "Không tìm thấy truyện.");
  const collection = db.collection<Chapter>("chapters");
  const filter: Filter<Chapter> = { storyId: story._id, publicationStatus: "published" };
  if (query.q && normalizeText(query.q)) {
    const pattern = vietnameseTitlePattern(query.q);
    const number = chapterPathNumber.safeParse(query.q.replace(",", "."));
    filter.$or = [{ title: { $regex: pattern, $options: "i" } }, { numberLabel: { $regex: pattern, $options: "i" } }];
    if (number.success) filter.$or.push({ chapterNumber: number.data });
  }
  const limit = query.limit ?? 20;
  const total = await collection.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(query.page ?? 1, pages);
  const rows = await collection.find(filter).project<WithId<Chapter>>({ title: 1, chapterNumber: 1, numberLabel: 1, publishedAt: 1 })
    .sort({ chapterNumber: query.order === "newest" ? -1 : 1 }).skip((page - 1) * limit).limit(limit).toArray();
  return { chapters: rows.map(chapterSummary), total, page, pages };
}

export async function relatedStories(story: StoryView) {
  if (!story.genres.length) return [];
  const db = await getMongoDb();
  const genres = await db.collection<Genre>("genres").find({ slug: { $in: story.genres.map((genre) => genre.slug) } })
    .project<WithId<Genre>>({ _id: 1 }).toArray();
  const rows = await db.collection<Story>("stories").aggregate<CatalogRow>([
    { $match: { ...publicComicFilter(), slug: { $ne: story.slug }, genreIds: { $in: genres.map(({ _id }) => _id) } } },
    { $sort: { lastPublishedAt: -1, _id: 1 } }, { $limit: 6 }, latestChapterLookup,
  ]).toArray();
  return catalogStories(db, rows);
}

export async function getChapter(storySlug: string, number: number) {
  const db = await getMongoDb();
  const story = await publicStory(db, storySlug);
  if (!story) return null;
  const collection = db.collection<Chapter>("chapters");
  const filter = { storyId: story._id, publicationStatus: "published" as const };
  const [chapter, previous, next] = await Promise.all([
    collection.findOne({ ...filter, chapterNumber: number }),
    collection.findOne({ ...filter, chapterNumber: { $lt: number } }, { sort: { chapterNumber: -1 } }),
    collection.findOne({ ...filter, chapterNumber: { $gt: number } }, { sort: { chapterNumber: 1 } }),
  ]);
  if (!chapter || (story.type === "comic" && !chapter.comic?.pages.length)) return null;
  return {
    story: { id: story._id.toHexString(), title: story.title, slug: story.slug },
    chapter: { ...chapterSummary(chapter), content: chapter.content, attribution: chapter.comic?.attribution,
      pages: chapter.comic?.pages.map((page, index) => ({ width: page.width, height: page.height, order: index + 1,
        url: "/api/v1/comic-media/" + story._id.toHexString() + "/" + chapter.chapterNumber + "-" + (index + 1) })) ?? [],
      audio: chapter.audioAssetId && chapter.audioDurationSeconds
      ? { assetId: chapter.audioAssetId, durationSeconds: chapter.audioDurationSeconds } : null },
    previous: previous ? chapterSummary(previous) : null,
    next: next ? chapterSummary(next) : null,
  };
}

export type StoryView = ReturnType<typeof storyDto>;
export type ChapterView = NonNullable<Awaited<ReturnType<typeof getChapter>>>;
