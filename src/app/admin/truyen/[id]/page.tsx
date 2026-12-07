import { notFound } from "next/navigation";
import { AdminStoryForm } from "@/features/stories/admin-story-form";
import { getAdminStory, listEditors } from "@/server/stories/admin.mts";
import { requireStaffPage, staffResource } from "@/server/stories/admin-page";
import { listGenres } from "@/server/stories/catalog.mts";
import { objectId } from "@/server/stories/schema.mts";

export default async function EditStoryPage({ params }: PageProps<"/admin/truyen/[id]">) {
  const actor = await requireStaffPage();
  const id = objectId.safeParse((await params).id).data;
  if (!id) notFound();
  const story = await staffResource(() => getAdminStory(actor, id));
  const [genres, editors] = await Promise.all([
    listGenres(), actor.role === "admin" ? listEditors(actor) : Promise.resolve(undefined),
  ]);
  return <AdminStoryForm story={story} genres={genres} editors={editors} />;
}
