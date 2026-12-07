import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminChapters } from "@/features/stories/admin-chapters";
import { AdminPageNav } from "@/features/stories/admin-page-nav";
import { getAdminStory, listAdminChapters } from "@/server/stories/admin.mts";
import { requireStaffPage, staffResource } from "@/server/stories/admin-page";
import { objectId, pageQuery } from "@/server/stories/schema.mts";

export default async function AdminChaptersPage({ params, searchParams }: PageProps<"/admin/truyen/[id]/chuong">) {
  const actor = await requireStaffPage();
  const [{ id: value }, query] = await Promise.all([params, searchParams]);
  const id = objectId.safeParse(value).data;
  if (!id) notFound();
  const page = pageQuery.safeParse({ page: query.page }).data?.page;
  const [story, result] = await staffResource(() => Promise.all([
    getAdminStory(actor, id), listAdminChapters(actor, id, page),
  ]));

  return (
    <div className="grid gap-5">
      <div>
        <Link href={`/admin/truyen/${id}`} className="story-link text-sm">Về thông tin truyện</Link>
        <h2 className="story-title mt-2 text-3xl">{story.title}</h2>
      </div>
      <AdminChapters key={result.page} storyId={id} chapters={result.chapters} />
      <AdminPageNav page={result.page} pages={result.pages} base={`/admin/truyen/${id}/chuong`} />
    </div>
  );
}
