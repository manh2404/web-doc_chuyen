import { AdminMembers } from "@/features/stories/admin-members";
import { AdminPageNav } from "@/features/stories/admin-page-nav";
import { listMembers } from "@/server/stories/admin.mts";
import { requireStaffPage } from "@/server/stories/admin-page";
import { pageQuery } from "@/server/stories/schema.mts";

export default async function AdminMembersPage({ searchParams }: PageProps<"/admin/thanh-vien">) {
  const actor = await requireStaffPage(true);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 140) : "";
  const page = pageQuery.safeParse({ page: params.page }).data?.page;
  const result = await listMembers(actor, q, page);
  return (
    <section className="story-panel grid gap-4">
      <h2 className="story-title text-3xl">Quản lý thành viên</h2>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} aria-label="Tìm thành viên" placeholder="Tên hoặc email đã xác minh"
          maxLength={140} className="story-input max-w-sm" />
        <button className="story-outline">Tìm thành viên</button>
      </form>
      <AdminMembers members={result.members} actorId={actor.id} />
      <AdminPageNav page={result.page} pages={result.pages} base="/admin/thanh-vien" query={{ q }} />
    </section>
  );
}
