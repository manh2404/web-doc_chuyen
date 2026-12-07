import Link from "next/link";
import { requireStaffPage } from "@/server/stories/admin-page";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const actor = await requireStaffPage();
  return (
    <section className="py-2">
      <header className="mb-8 border-b border-line pb-6">
        <h1 className="story-title text-4xl">Quản trị nội dung</h1>
        <nav aria-label="Quản trị nội dung" className="mt-5 flex flex-wrap gap-3">
          <Link className="story-outline" href="/admin/truyen">Truyện và chương</Link>
          <Link className="story-outline" href="/admin/media">Kho media</Link>
          {actor.role === "admin" && <>
            <Link className="story-outline" href="/admin/the-loai">Thể loại</Link>
            <Link className="story-outline" href="/admin/thanh-vien">Thành viên</Link>
            <Link className="story-outline" href="/admin/nhap-truyen">Nhập truyện tranh</Link>
          </>}
          <Link className="story-outline" href="/tai-khoan">Tài khoản</Link>
        </nav>
      </header>
      {children}
    </section>
  );
}
