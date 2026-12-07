import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { FeaturedShelf } from "@/features/stories/featured-shelf";
import { CoverArt } from "@/features/stories/story-cover";
import { PublishedTime } from "@/features/stories/published-time";
import { chapterLabel } from "@/features/stories/chapter-label";
import { Icon } from "@/features/layout/icons";
import { Pagination } from "@/features/layout/pagination";
import { RetryButton } from "@/features/layout/retry-button";
import { RankingList } from "@/features/stories/ranking-list";
import { RankingPeriods } from "@/features/stories/ranking-periods";
import { rankingPeriod, type RankingPeriod } from "@/server/stories/ranking-period.mts";
import { loadHomepageSidebar, loadHomepageStories } from "@/server/stories/home.mts";
import { pageQuery } from "@/server/stories/schema.mts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", title: "Hiên Truyện", description: "Thư viện truyện tiếng Việt và các chương mới.",
    images: [{ url: "/images/stories/hero.png", alt: "Hiên đọc sách bên sông" }] } };

export default function Home({ searchParams }: PageProps<"/">) {
  return <Suspense fallback={<HomeSkeleton />}><HomeContent searchParams={searchParams} /></Suspense>;
}

async function HomeContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const parsed = pageQuery.safeParse({ page: params.page, limit: params.limit }).data;
  const period = rankingPeriod.safeParse(params.xep).data ?? "all";
  const url = (page: number, selection = period, anchor = "cap-nhat") => {
    const query = new URLSearchParams();
    if (page > 1) query.set("page", String(page));
    if (parsed?.limit) query.set("limit", String(parsed.limit));
    if (selection !== "all") query.set("xep", selection);
    return (query.size ? "/?" + query : "/") + "#" + anchor;
  };
  const stories = loadHomepageStories(parsed?.page, parsed?.limit);
  const sidebar = loadHomepageSidebar(period);

  return <HomepageStories stories={stories} url={url} sidebar={
    <Suspense fallback={<aside className="site-empty" role="status">Đang tải mục khám phá…</aside>}>
      <HomepageSidebar sidebar={sidebar} period={period} url={(selection) => url(parsed?.page ?? 1, selection, "sidebar-ranking")} />
    </Suspense>
  } />;
}

async function HomepageStories({ stories, url, sidebar }: {
  stories: ReturnType<typeof loadHomepageStories>; url: (page: number) => string; sidebar: ReactNode;
}) {
  const home = await stories;
  const now = new Date().getTime();
  return <>
    <FeaturedShelf stories={home.featured} curated={home.curated} unavailable={home.errors.featured && home.errors.updates} />
    <div className="site-home-columns">
      <section aria-labelledby="cap-nhat">
        <div className="site-section-heading">
          <h2 id="cap-nhat"><Icon name="clock" />Truyện mới cập nhật</h2>
          {home.updates && <span className="site-muted text-sm">{home.updates.total} truyện</span>}
        </div>
        {home.errors.updates ? <div className="site-problem"><p>Chưa tải được các chương mới.</p><RetryButton /></div>
          : home.updates?.stories.length ? <div className="site-updates-grid">{home.updates.stories.map((story) => {
            const href = "/truyen/" + story.slug;
            return <article className="updated-story" key={story.id}>
              <Link href={href} aria-label={"Xem " + story.title}><CoverArt cover={story.cover} title={story.title} size={320} /></Link>
              <div className="min-w-0">
                <h3><Link href={href}>{story.title}</Link></h3>
                <ul>{story.latestChapters.map((chapter) => <li key={chapter.id}>
                  <Link href={href + "/chuong/" + chapter.chapterNumber} title={chapter.title}>{chapterLabel(chapter)}</Link>
                  <PublishedTime value={chapter.publishedAt} now={now} />
                </li>)}</ul>
              </div>
            </article>;
          })}</div> : <p className="site-empty">Thư viện chưa có chương công khai.</p>}
        {home.updates && <Pagination page={home.updates.page} pages={home.updates.pages} href={url} />}
      </section>
      {sidebar}
    </div>
  </>;
}

async function HomepageSidebar({ sidebar, period, url }: {
  sidebar: ReturnType<typeof loadHomepageSidebar>; period: RankingPeriod; url: (selection: RankingPeriod) => string;
}) {
  const home = await sidebar;
  return <aside className="site-home-sidebar" aria-label="Khám phá thư viện">
    <section aria-labelledby="sidebar-ranking">
      <div className="site-section-heading"><h2 id="sidebar-ranking"><Icon name="rank" />Bảng xếp hạng</h2>
        <Link href={period === "all" ? "/xep-hang" : "/xep-hang?period=" + period}>Xem xếp hạng</Link></div>
      <RankingPeriods selected={period} href={url} />
      {home.rankings ? <RankingList stories={home.rankings.stories} /> : <p className="site-empty">Tạm thời chưa tải được xếp hạng.</p>}
    </section>
    <section aria-labelledby="sidebar-genres">
      <div className="site-section-heading"><h2 id="sidebar-genres"><Icon name="layers" />Thể loại</h2>
        <Link href="/the-loai">Tất cả thể loại</Link></div>
      {home.genres?.length ? <div className="site-genre-chips">{home.genres.map((genre) =>
        <Link key={genre.id} href={"/truyen?genre=" + genre.slug}>{genre.name}<span aria-label={genre.count + " truyện"}>{genre.count}</span></Link>
      )}</div> : <p className="site-empty">{home.errors.genres ? "Tạm thời chưa tải được thể loại." : "Thể loại sẽ hiện khi có truyện công khai."}</p>}
    </section>
  </aside>;
}

function HomeSkeleton() {
  return <div className="site-skeleton" role="status" aria-label="Đang tải thư viện">
    <div className="site-section-heading"><h1>Thư viện truyện</h1></div>
    <div className="featured-rail" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <div key={index} className="site-skeleton-block" />)}</div>
    <div className="site-home-columns" aria-hidden="true"><div className="site-skeleton-block" /><div className="site-skeleton-block" /></div>
  </div>;
}
