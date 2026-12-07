import type { WithId } from "mongodb";
import { cache } from "react";
import { getMongoDb } from "../db/mongodb.mts";
import { catalogStories, latestChapterLookup, listGenres, publicationDate, publicationLookup, type CatalogStory } from "./catalog.mts";
import type { Chapter, Story } from "./schema.mts";
import { rankingDay, type RankingPeriod } from "./ranking-period.mts";
import { publicComicFilter } from "../comics/repository.mts";

type CatalogRow = WithId<Story> & { latestChapters?: WithId<Chapter>[] };
type Page<T> = { stories: T[]; total: number; page: number; pages: number };

async function featuredStories() {
  const db = await getMongoDb();
  const rows = await db.collection<Story>("stories").aggregate<CatalogRow>([
    { $match: { ...publicComicFilter(), featured: true } },
    { $sort: { lastPublishedAt: -1, _id: 1 } },
    { $limit: 12 }, latestChapterLookup,
  ]).toArray();
  return catalogStories(db, rows);
}

export async function latestStories(requestedPage = 1, limit = 20): Promise<Page<CatalogStory>> {
  const db = await getMongoDb();
  const [result] = await db.collection<Story>("stories").aggregate<{ items: CatalogRow[]; total: { count: number }[] }>([
    { $match: publicComicFilter() },
    publicationLookup,
    { $match: { "publication.0": { $exists: true } } },
    publicationDate,
    { $sort: { lastPublishedAt: -1, _id: 1 } },
    { $facet: { total: [{ $count: "count" }], items: [
      { $skip: (requestedPage - 1) * limit }, { $limit: limit }, latestChapterLookup,
    ] } },
  ]).toArray();
  const total = result?.total[0]?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / limit));
  if (requestedPage > pages) return latestStories(pages, limit);
  return { stories: await catalogStories(db, result?.items ?? []), total, page: requestedPage, pages };
}

export type RankingStory = CatalogStory & { reads: number; rank: number };

export async function listRankings(requestedPage = 1, limit = 10, fromDay?: string): Promise<Page<RankingStory>> {
  const db = await getMongoDb();
  const [result] = await db.collection("story_readers").aggregate<{
    items: { story: CatalogRow; reads: number }[]; total: { count: number }[];
  }>([
    ...(fromDay ? [{ $match: { day: { $gte: fromDay } } }] : []),
    { $group: { _id: "$storyId", reads: { $sum: 1 } } },
    { $sort: { reads: -1, _id: 1 } },
    { $lookup: { from: "stories", localField: "_id", foreignField: "_id", as: "story",
      pipeline: [{ $match: publicComicFilter() }] } },
    { $unwind: "$story" },
    { $facet: { total: [{ $count: "count" }], items: [{ $skip: (requestedPage - 1) * limit }, { $limit: limit }] } },
  ]).toArray();
  const total = result?.total[0]?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / limit));
  if (requestedPage > pages) return listRankings(pages, limit, fromDay);
  const items = result?.items ?? [];
  const stories = await catalogStories(db, items.map(({ story }) => story));
  return { stories: stories.map((story, index) => ({ ...story, reads: items[index].reads,
    rank: (requestedPage - 1) * limit + index + 1 })), total, page: requestedPage, pages };
}

export const publicGenres = cache(async () => {
  const db = await getMongoDb();
  const [genres, counts] = await Promise.all([
    listGenres(),
    db.collection<Story>("stories").aggregate<{ _id: unknown; count: number }>([
      { $match: publicComicFilter() }, { $unwind: "$genreIds" },
      { $group: { _id: "$genreIds", count: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const published = new Map(counts.map(({ _id, count }) => [String(_id), count]));
  return genres.flatMap((genre) => {
    const count = published.get(genre.id);
    return count ? [{ ...genre, count }] : [];
  });
});

export async function loadHomepageStories(page?: number, limit?: number) {
  const [featured, updates] = await Promise.allSettled([featuredStories(), latestStories(page, limit)]);
  const errors = { featured: featured.status === "rejected", updates: updates.status === "rejected" };
  if (errors.featured || errors.updates) console.error("[home] Không tải được truyện nổi bật hoặc chương mới.", errors);
  const fresh = updates.status === "fulfilled" ? updates.value : null;
  const selection = featured.status === "fulfilled" ? featured.value : [];
  return { featured: selection.length ? selection : fresh?.stories.slice(0, 12) ?? [], curated: selection.length > 0,
    updates: fresh, errors };
}

export async function loadHomepageSidebar(period: RankingPeriod) {
  const [rankings, genres] = await Promise.allSettled([listRankings(1, 10, rankingDay(period)), publicGenres()]);
  const errors = { rankings: rankings.status === "rejected", genres: genres.status === "rejected" };
  if (errors.rankings || errors.genres) console.error("[home] Không tải được xếp hạng hoặc thể loại.", errors);
  return { rankings: rankings.status === "fulfilled" ? rankings.value : null,
    genres: genres.status === "fulfilled" ? genres.value : null, errors };
}

export async function loadHomepage(page?: number, limit?: number, period: RankingPeriod = "all") {
  const [stories, sidebar] = await Promise.all([loadHomepageStories(page, limit), loadHomepageSidebar(period)]);
  return { ...stories, ...sidebar, errors: { ...stories.errors, ...sidebar.errors }, period };
}
