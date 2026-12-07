import Link from "next/link";
import type { CatalogStory } from "@/server/stories/catalog.mts";
import { CoverArt } from "./story-cover";
import { chapterLabel } from "./chapter-label";

export { CoverArt };

export const completionLabel = { ongoing: "Đang ra", completed: "Hoàn thành" };

export function StoryCard({ story }: { story: CatalogStory }) {
  const href = "/truyen/" + story.slug;
  const chapter = story.latestChapters[0];
  return <article className="catalog-card">
    <Link href={href} aria-label={"Xem " + story.title}>
      <CoverArt cover={story.cover} title={story.title} size={320} sizes="(max-width: 639px) 50vw, (max-width: 1199px) 25vw, 210px" />
    </Link>
    <div>
      <h3><Link href={href}>{story.title}</Link></h3>
      <p>{completionLabel[story.completionStatus]}{story.type === "comic" ? " · Truyện tranh" : ""}</p>
      {chapter && <Link className="story-link" href={href + "/chuong/" + chapter.chapterNumber}>{chapterLabel(chapter)}</Link>}
    </div>
  </article>;
}
