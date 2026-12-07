import { AdminGenres } from "@/features/stories/admin-genres";
import { requireStaffPage } from "@/server/stories/admin-page";
import { listGenres } from "@/server/stories/catalog.mts";

export default async function AdminGenresPage() {
  await requireStaffPage(true);
  return (
    <div className="grid gap-5">
      <h2 className="story-title text-3xl">Quản lý thể loại</h2>
      <AdminGenres genres={await listGenres()} />
    </div>
  );
}
