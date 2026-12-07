import { ComicImportAdmin } from "@/features/stories/comic-import-admin";
import { requireStaffPage } from "@/server/stories/admin-page";

export default async function Page() {
  await requireStaffPage(true);
  return <section className="grid gap-4">
    <div>
      <p className="text-sm font-semibold text-accent">Quản trị nội dung</p>
      <h2 className="story-title mt-1 text-2xl">Nhập truyện tranh</h2>
      <p className="mt-2 text-sm text-muted">Đăng ký nguồn/quyền, kiểm tra gói ảnh, đưa vào hàng đợi và xuất bản an toàn.</p>
    </div>
    <ComicImportAdmin />
  </section>;
}
