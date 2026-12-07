import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { StoryBookmark } from "@/features/stories/bookshelf";
import { completionLabel, CoverArt, StoryCard } from "@/features/stories/story-card";
import { PublishedTime } from "@/features/stories/published-time";
import { chapterLabel } from "@/features/stories/chapter-label";
import { Pagination } from "@/features/layout/pagination";
import { BreadcrumbData } from "@/features/layout/breadcrumb-data";
import { getStory, listChapters, relatedStories } from "@/server/stories/catalog.mts";
import { chapterQuery } from "@/server/stories/schema.mts";
import { StoryError } from "@/server/stories/http.mts";

export const dynamic = "force-dynamic";
const lookup = cache(getStory);

export async function generateMetadata({ params }: PageProps<"/truyen/[slug]">) {
  const { slug } = await params;
  const story = await lookup(slug);
  if (!story) return { title: "Không tìm thấy truyện", robots: { index: false } };
  const canonical = "/truyen/" + story.slug;
  const cover = story.cover?.assetId ? "/api/v1/media/" + story.cover.assetId + "/w768" : story.cover?.comicUrl ?? story.cover?.src;
  return { title: story.title, description: story.description, alternates: { canonical },
    openGraph: { type: "book" as const, title: story.title, description: story.description, url: canonical,
      authors: [story.author], ...(cover ? { images: [{ url: cover, alt: story.cover?.alt ?? story.title }] } : {}) } };
}

export default async function Page({ params, searchParams }: PageProps<"/truyen/[slug]">) {
  const { slug } = await params;
  const story = await lookup(slug);
  if (!story) notFound();
  const raw = await searchParams;
  const query = chapterQuery.safeParse({ page: raw.page, order: raw.order || undefined, q: raw.q || undefined }).data ?? {};
  const [chapterList, beginning, latestList, related] = await Promise.all([
    listChapters(slug, query), listChapters(slug, { limit: 1 }), listChapters(slug, { limit: 1, order: "newest" }), relatedStories(story),
  ]).catch((error: unknown) => {
    if (error instanceof StoryError && error.status === 404) notFound();
    throw error;
  });
  const first = beginning.chapters[0];
  const latest = latestList.chapters[0];
  const primaryGenre = story.genres[0];
  const now = new Date().getTime();
  const base = "/truyen/" + story.slug;
  const chapterHref = (number: number) => base + "/chương/" + number;
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (page > 1) params.set("page", String(page));
    if (query.order) params.set("order", query.order);
    if (query.q) params.set("q", query.q);
    return base + (params.size ? "?" + params : "") + "#muc-luc";
  };

  return <div className="mx-auto grid w-full max-w-5xl gap-5">
    <BreadcrumbData items={[
      { label: "Trang chủ", href: "/" }, { label: primaryGenre?.name ?? "Thư viện", href: primaryGenre ? "/truyen?genre=" + primaryGenre.slug : "/truyen" },
      { label: story.title, href: base },
    ]} />
    <nav aria-label="Đường dẫn" className="flex flex-wrap gap-2 text-sm text-muted">
      <Link href="/">Trang chủ</Link><span aria-hidden="true">/</span>
      <Link href={primaryGenre ? "/truyen?genre=" + primaryGenre.slug : "/truyen"}>{primaryGenre?.name ?? "Thư viện"}</Link>
      <span aria-hidden="true">/</span><span aria-current="page">{story.title}</span>
    </nav>
    <section className="story-panel story-detail-main">
      <CoverArt cover={story.cover} title={story.title} sizes="(max-width: 570px) 130px, 218px" className="w-full max-w-55 rounded-lg" eager />
      <div className="grid min-w-0 gap-3">
        <h1 className="story-title text-2xl sm:text-[2rem]">{story.title}</h1>
        {story.alternativeTitles.length > 0 && <p className="text-sm text-muted">Tên khác · {story.alternativeTitles.join(", ")}</p>}
        {story.type === "comic" && <p className="text-sm text-muted">Truyện tranh{story.translator ? " · DịDịch: " + story.translator : ""}</p>}
        <p className="text-sm text-muted">{story.author} · {completionLabel[story.completionStatus]} · {beginning.total} chương</p>
        {story.lastPublishedAt && <p className="text-sm text-muted">Cập nhật <PublishedTime value={story.lastPublishedAt} now={now} /></p>}
        {story.genres.length > 0 && <div className="site-genre-chips">{story.genres.map((genre) =>
          <Link key={genre.id} href={"/truyen?genre=" + genre.slug}>{genre.name}</Link>)}</div>}
        <div className="flex flex-wrap items-start gap-2">
          {first && <Link className="story-button" href={chapterHref(first.chapterNumber)}>Đọc từ đầu</Link>}
          {latest && latest.id !== first?.id && <Link className="story-outline" href={chapterHref(latest.chapterNumber)}>Đọc mới nhất</Link>}
          <StoryBookmark storyId={story.id} slug={slug} />
        </div>
        {story.description.length > 300 ? <details className="story-description">
          <summary><span className="story-description-preview">{story.description.slice(0, 260).trim()}…</span>
            <span className="story-link story-description-more">Đọc thêm</span><span className="story-link story-description-less">Thu gọn giới thiệu</span></summary>
          <p className="whitespace-pre-line">{story.description}</p>
        </details> : <p className="whitespace-pre-line">{story.description}</p>}
      </div>
    </section>
    {story.original && <section className="story-panel space-y-2" aria-labelledby="credits">
      <h2 className="story-title text-base" id="credits">Nguồn và ghi công</h2>
      <p className="text-sm">{story.original.attribution}</p>
      <div className="flex flex-wrap gap-3 text-sm">
        {story.original.url && <a className="story-link" href={story.original.url}>{story.original.name}</a>}
        {story.original.licenseUrl
          ? <a className="story-link" href={story.original.licenseUrl}>{story.original.licenseName}</a>
          : <span>{story.original.licenseName}</span>}
      </div>
    </section>}
    {story.illustrations.length > 0 && <section aria-label="Minh họa truyện" className="grid gap-3 sm:grid-cols-2">
      {story.illustrations.map(({ assetId, alt }, index) => (
        // The same-origin proxy checks publication on each media request.
        // eslint-disable-next-line @next/next/no-img-element
        <img key={assetId + "-" + index} src={"/api/v1/media/" + assetId + "/w1440"} alt={alt} loading="lazy"
          className="max-h-100 w-full rounded-xl bg-seafoam object-contain" />
      ))}
    </section>}
    <section id="muc-luc" className="story-panel space-y-3">
      <h2 className="story-title text-xl">Mục lục</h2>
      {beginning.total > 0 && <form key={JSON.stringify([query.q, query.order])} action={base + "#muc-luc"}
        className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input className="story-input" aria-label="Tìm chương" name="q" maxLength={100} placeholder="Tên hoặc số chương…" defaultValue={query.q} />
        <select className="story-input" name="order" aria-label="Thứ tự chương" defaultValue={query.order ?? "oldest"}>
          <option value="oldest">Chương cũ trước</option><option value="newest">Chương mới trước</option>
        </select>
        <button className="story-outline">LọMục lụchương</button>
      </form>}
      {query.q && <Link className="story-link text-sm" href={base + "#muc-luc"}>Xóa lọMục lụchương</Link>}
      {chapterList.chapters.length ? <ol className="chapter-list">
        {chapterList.chapters.map((chapter) => <li key={chapter.id}>
          <Link href={chapterHref(chapter.chapterNumber)}><strong>{chapterLabel(chapter)}</strong><span>{chapter.title}</span></Link>
          <PublishedTime value={chapter.publishedAt} now={now} />
        </li>)}
      </ol> : <p className="text-muted">{query.q ? "Không tìm thấy chương phù hợp." : "Truyện chưa có chương công khai."}</p>}
      <Pagination page={chapterList.page} pages={chapterList.pages} href={pageHref} />
    </section>
    {!!related.length && <section className="space-y-3" aria-labelledby="related-heading">
      <h2 className="story-title text-xl" id="related-heading">Truyện cùng thể loại</h2>
      <div className="catalog-grid">{related.map((item) => <StoryCard story={item} key={item.id} />)}</div>
    </section>}
  </div>;
}
