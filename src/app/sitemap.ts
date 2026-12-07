import type { MetadataRoute } from "next";
import { getMongoDb } from "@/server/db/mongodb.mts";
import type { Chapter, Story } from "@/server/stories/schema.mts";
import { publicComicFilter } from "@/server/comics/repository.mts";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = new URL(process.env.APP_URL ?? "http://localhost:3001").origin;
  const db = await getMongoDb();
  const stories = await db.collection<Story>("stories").find(publicComicFilter())
    .project<Pick<Story, "slug" | "updatedAt"> & { _id: Story["genreIds"][number] }>({ slug: 1, updatedAt: 1 }).toArray();
  const chapters = await db.collection<Chapter>("chapters").find({ storyId: { $in: stories.map((story) => story._id) }, publicationStatus: "published" })
    .project<Pick<Chapter, "storyId" | "chapterNumber" | "updatedAt">>({ storyId: 1, chapterNumber: 1, updatedAt: 1 }).toArray();
  const slugs = new Map(stories.map((story) => [String(story._id), story.slug]));
  return [
    { url: origin }, { url: `${origin}/truyen` }, { url: `${origin}/the-loai` }, { url: `${origin}/xep-hang` },
    ...stories.map((story) => ({ url: `${origin}/truyen/${story.slug}`, lastModified: story.updatedAt })),
    ...chapters.map((chapter) => ({ url: `${origin}/truyen/${slugs.get(String(chapter.storyId))}/chuong/${chapter.chapterNumber}`, lastModified: chapter.updatedAt })),
  ];
}
