import Link from "next/link";
import { StoryCard } from "@/features/stories/story-card";
import { CatalogFilters } from "@/features/stories/catalog-filters";
import { Pagination } from "@/features/layout/pagination";
import { listStories } from "@/server/stories/catalog.mts";
import { publicGenres } from "@/server/stories/home.mts";
import { queryValues, storyQuery, storyQueryKeys } from "@/server/stories/schema.mts";

export const metadata = { title: "Tìm truyện", alternates: { canonical: "/truyen" } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: PageProps<"/truyen">) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const input = storyQuery.safeParse(queryValues(params, storyQueryKeys));
  const query = input.success ? input.data : { q: "", sort: "updated" as const };
  const [list, genres] = await Promise.all([listStories(query), publicGenres()]);
  const genreName = genres.find(({ slug }) => slug === params.get("genre"))?.name;
  const url = (page: number) => {
    const next = new URLSearchParams(params);
    if (page > 1) next.set("page", String(page));
    else next.delete("page");
    return "/truyen" + (next.size ? "?" + next : "");
  };

  return <section className="space-y-6">
    <div className="space-y-2">
      <p className="text-sm text-muted"><Link href="/" className="hover:text-accent">Trang chủ</Link> / <span className="text-foreground">Thư viện</span></p>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-accent">Khám phá kho truyện</p>
          <h1 className="story-title mt-1 text-3xl sm:text-4xl">{genreName ?? "Tìm truyện"}</h1>
        </div>
        <p className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted">{list.total} truyện</p>
      </div>
    </div>
    <CatalogFilters>
      <form key={JSON.stringify(query)} action="/truyen" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr_auto] lg:items-end">
        <label className="text-sm font-medium"><span>Từ khóa</span><input className="story-input mt-1.5" name="q" maxLength={100} defaultValue={query.q} placeholder="Tên truyện hoặc tác giả" /></label>
        <label className="text-sm font-medium"><span>Thể loại</span><select aria-label="Thể loại" className="story-input mt-1.5" name="genre" defaultValue={params.get("genre") ?? ""}>
          <option value="">Tất cả</option>{genres.map((genre) => <option key={genre.id} value={genre.slug}>{genre.name}</option>)}
        </select></label>
        <label className="text-sm font-medium"><span>Nội dung</span><select className="story-input mt-1.5" name="type" defaultValue={query.type ?? ""}>
          <option value="">Tất cả</option><option value="comic">Truyện tranh</option><option value="novel">Truyện chữ</option></select></label>
        <label className="text-sm font-medium"><span>Trạng thái</span><select aria-label="Trạng thái" className="story-input mt-1.5" name="status" defaultValue={params.get("status") ?? ""}>
          <option value="">Tất cả</option><option value="ongoing">Đang ra</option><option value="completed">Hoàn thành</option></select></label>
        <label className="text-sm font-medium"><span>Sắp xếp</span><select aria-label="Sắp xếp" className="story-input mt-1.5" name="sort" defaultValue={query.sort}>
          <option value="updated">Mới cập nhật</option><option value="reads">Đọc nhiều</option><option value="title">Tên A-Z</option></select></label>
        <button className="story-button">Lọc truyện</button>
      </form>
    </CatalogFilters>
    {!input.success && <p className="story-error" role="alert">Kiểm tra lại bộ lọc truyện.</p>}
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><p className="text-muted">{list.total} truyện{query.q ? ` cho “${query.q}”` : ""}</p>
      {params.size > 0 && <Link href="/truyen" className="story-link">Xóa lọc</Link>}</div>
    {list.stories.length ? <div className="catalog-grid">
      {list.stories.map((story) => <StoryCard key={story.id} story={story} />)}
    </div> : <p className="site-empty">Không tìm thấy truyện phù hợp. Hãy thử từ khóa khác hoặc nới bộ lọc.</p>}
    <Pagination page={list.page} pages={list.pages} href={url} />
  </section>;
}
