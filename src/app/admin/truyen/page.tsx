import Link from "next/link";
import { AdminPageNav } from "@/features/stories/admin-page-nav";
import { AdminStoryForm } from "@/features/stories/admin-story-form";
import { listAdminStories } from "@/server/stories/admin.mts";
import { requireStaffPage } from "@/server/stories/admin-page";
import { listGenres } from "@/server/stories/catalog.mts";
import { pageQuery, publication } from "@/server/stories/schema.mts";

const labels = { draft: "Bản nháp", published: "Đã xuất bản", archived: "Đã gỡ" };

export default async function AdminStoriesPage({ searchParams }: PageProps<"/admin/truyen">) {
  const actor = await requireStaffPage();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = publication.safeParse(params.status).data;
  const page = pageQuery.safeParse({ page: params.page }).data?.page;
  const [result, genres] = await Promise.all([
    listAdminStories(actor, { q, status, page }),
    actor.role === "admin" ? listGenres() : Promise.resolve([]),
  ]);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="story-panel grid gap-4">
        <h2 className="story-title text-2xl">{actor.role === "admin" ? "Tất cả truyện" : "Truyện được phân công"}</h2>
        <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <input className="story-input" name="q" placeholder="Tên truyện, tác giả" aria-label="Tìm truyện" defaultValue={q} maxLength={100} />
          <select className="story-input" name="status" aria-label="Trạng thái" defaultValue={status ?? ""}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button className="story-outline">Lọc</button>
        </form>
        {result.stories.length ? <ul className="divide-y divide-line">
          {result.stories.map((story) => <li key={story.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto]">
            <div>
              <Link href={`/admin/truyen/${story.id}`} className="story-link break-words">{story.title}</Link>
              <p className="mt-1 text-sm text-muted">{story.author} · {labels[story.publicationStatus]}</p>
            </div>
            <Link href={`/admin/truyen/${story.id}/chuong`} className="text-sm font-semibold text-accent self-center">Quản lý chương</Link>
          </li>)}
        </ul> : <p className="text-sm text-muted">Chưa có truyện phù hợp.</p>}
        <AdminPageNav page={result.page} pages={result.pages} base="/admin/truyen" query={{ q, status: status ?? "" }} />
      </section>
      {actor.role === "admin" && <AdminStoryForm genres={genres} />}
    </div>
  );
}
