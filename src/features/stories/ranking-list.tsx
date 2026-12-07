import Link from "next/link";
import type { RankingStory } from "@/server/stories/home.mts";
import { CoverArt } from "./story-cover";

const count = new Intl.NumberFormat("vi-VN");

export function RankingList({ stories }: { stories: RankingStory[] }) {
  if (!stories.length) return <p className="site-empty">Chưa có lượt đọc được ghi nhận.</p>;
  return <ol className="site-ranking-list">{stories.map((story) => {
    const href = `/truyen/${story.slug}`;
    return <li key={story.id}>
      <strong aria-label={`Hạng ${story.rank}`}>{String(story.rank).padStart(2, "0")}</strong>
      <CoverArt cover={story.cover} title={story.title} size={320} sizes="28px" className="w-7 rounded-xs" />
      <div className="min-w-0"><Link href={href}>{story.title}</Link><small>{count.format(story.reads)} lượt đọc</small></div>
    </li>;
  })}</ol>;
}
