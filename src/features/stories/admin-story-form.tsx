"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AdminStory, EditorOption } from "@/server/stories/admin.mts";
import type { Publication } from "@/server/stories/schema.mts";
import { AdminFeedback, AdminField, publicationLabels, useAdminMutation } from "./admin-controls";
import { MediaPicker } from "@/features/media/media-panel";

type GenreOption = { id: string; name: string };

export function AdminStoryForm({ story, genres, editors }: {
  story?: AdminStory; genres: GenreOption[]; editors?: EditorOption[];
}) {
  const router = useRouter();
  const [version, setVersion] = useState(story?.version);
  const [status, setStatus] = useState<Publication>(story?.publicationStatus ?? "draft");
  const comic = story?.type === "comic";
  const { send, busy, feedback } = useAdminMutation();
  const path = story ? `/admin/stories/${story.id}` : "/admin/stories";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    const src = field("cover");
    const coverAssetId = field("coverAssetId");
    const cell = field("cell");
    const illustrations = field("illustrations") ? field("illustrations").split(/\r?\n/).filter((line) => line.trim()).map((line) => {
      const [assetId, alt] = line.split("|").map((part) => part.trim());
      return { assetId, alt };
    }) : [];
    const result = await send<AdminStory>(path, story ? "PATCH" : "POST", {
      title: field("title"), slug: field("slug"), author: field("author"), description: field("description"),
      rightsNote: field("rightsNote"), completionStatus: field("completion"), genreIds: data.getAll("genres"),
      featured: data.has("featured"),
      cover: src || coverAssetId ? { ...(src && { src }), alt: field("alt"),
        ...(coverAssetId ? { assetId: coverAssetId } : cell ? { cell: Number(cell) } : {}) } : null,
      illustrations,
      ...(story && { version }),
    }, story ? "Đã lưu thông tin truyện." : "Đã tạo truyện ở trạng thái bản nháp.");
    if (!result) return;
    if (!story) router.push(`/admin/truyen/${result.id}`);
    setVersion(result.version);
  }

  async function setPublication(next: Publication) {
    const question = next === "published" ? "Xuất bản truyện với thông tin đã lưu?"
      : "Gỡ truyện và ẩn toàn bộ chương khỏi thư viện?";
    if (!window.confirm(question)) return;
    const result = await send<AdminStory>(path, "PATCH", { version, publicationStatus: next },
      next === "published" ? "Đã xuất bản truyện." : "Đã gỡ truyện.");
    if (result) {
      setVersion(result.version);
      setStatus(result.publicationStatus);
    }
  }

  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const editorUserIds = new FormData(event.currentTarget).getAll("editors");
    if (!window.confirm("Lưu danh sách biên tập viên được quyền sửa truyện và chương?")) return;
    const result = await send<AdminStory>(`${path}/editors`, "PUT", { editorUserIds }, "Đã lưu phân công.");
    if (result) setVersion(result.version);
  }

  return (
    <div className="grid gap-5">
      <AdminFeedback feedback={feedback} reload={() => window.location.reload()} />
      <form onSubmit={submit} className="story-panel grid gap-4">
        <h2 className="story-title text-2xl">{story ? "Thông tin truyện" : "Tạo truyện mới"}</h2>
        {story && <p className="text-sm text-muted">Trạng thái hiện tại · {publicationLabels[status]}</p>}
        <div className="grid gap-4 md:grid-cols-2">
          <AdminField label="Tên truyện"><input name="title" className="story-input" defaultValue={story?.title} required maxLength={140} /></AdminField>
          <AdminField label="Slug đường dẫn"><input name="slug" className="story-input" defaultValue={story?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="ten-truyen" required maxLength={140} /></AdminField>
          <AdminField label="Tác giả"><input name="author" className="story-input" defaultValue={story?.author} required maxLength={100} /></AdminField>
          <AdminField label="Tình trạng sáng tác">
            <select name="completion" className="story-input" defaultValue={story?.completionStatus ?? "ongoing"}>
              <option value="ongoing">Đang viết</option><option value="completed">Hoàn thành</option>
            </select>
          </AdminField>
        </div>
        <AdminField label="Giới thiệu"><textarea name="description" className="story-input" rows={4} defaultValue={story?.description} required maxLength={3500} /></AdminField>
        <AdminField label="Nguồn và quyền sử dụng"><textarea name="rightsNote" className="story-input" rows={2} defaultValue={story?.rightsNote} maxLength={700} placeholder="Ghi tác giả hoặc giấy phép trước khi xuất bản" /></AdminField>
        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 text-sm font-semibold">Thể loại</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {genres.map((genre) => <label key={genre.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="genres" value={genre.id} defaultChecked={story?.genreIds.includes(genre.id)} />{genre.name}
            </label>)}
          </div>
        </fieldset>
        {comic ? <p className="text-sm text-muted">Thay bìa hoặc trang ảnh bằng cách nhập lại gói tại <Link className="story-link" href="/admin/nhap-truyen">Nhập truyện tranh</Link>.</p>
          : <fieldset className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2">
          <legend className="px-1 text-sm font-semibold">Ảnh bìa tùy chọn</legend>
          <MediaPicker name="coverAssetId" label="Mã ảnh bìa" initial={story?.cover?.assetId} />
          <AdminField label="Đường dẫn ảnh bìa"><input name="cover" className="story-input" defaultValue={story?.cover?.src} placeholder="/images/stories/bia.webp" /></AdminField>
          <AdminField label="Mô tả ảnh bìa"><input name="alt" className="story-input" defaultValue={story?.cover?.alt} maxLength={150} /></AdminField>
          <AdminField label="Vị trí trong ảnh ghép">
            <select name="cell" className="story-input" defaultValue={story?.cover?.cell ?? ""}>
              <option value="">Ảnh đơn</option><option value="0">Trái</option><option value="1">Giữa</option><option value="2">Phải</option>
            </select>
          </AdminField>
        </fieldset>}
        <AdminField label="Minh họa (mỗi dòng gồm Asset ID | mô tả ảnh)">
          <textarea name="illustrations" className="story-input" rows={3}
            defaultValue={story?.illustrations.map(({ assetId, alt }) => assetId + " | " + alt).join("\n")} />
        </AdminField>
        <label className="flex items-center gap-2 text-sm"><input name="featured" type="checkbox" defaultChecked={story?.featured} /> Hiện trong truyện chọn lọc</label>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="story-button" disabled={busy}>{story ? "Lưu thông tin truyện" : "Tạo bản nháp"}</button>
          {story && <>
            {comic ? <Link className="story-outline" href="/admin/nhap-truyen">Quản lý bản ảnh và xuất bản</Link>
              : <Link className="story-outline" href={`/admin/truyen/${story.id}/chuong`}>Quản lý chương</Link>}
            {!comic && status !== "published" && <button type="button" className="story-outline" disabled={busy} onClick={() => void setPublication("published")}>Xuất bản truyện</button>}
            {status === "published" && <>
              {!comic && <button type="button" className="story-outline" disabled={busy} onClick={() => void setPublication("archived")}>Gỡ truyện</button>}
              <Link href={`/truyen/${story.slug}`} className="story-outline">Xem trang truyện</Link>
            </>}
          </>}
        </div>
      </form>
      {story && editors && <form onSubmit={assign} className="story-panel grid gap-4">
        <h2 className="story-title text-2xl">Phân công biên tập viên</h2>
        {editors.length === 0 ? <p className="text-sm text-muted">Cấp vai trò biên tập viên trong <Link href="/admin/thanh-vien" className="story-link">Thành viên</Link> để phân công.</p> : <>
          <div className="grid gap-2 sm:grid-cols-2">
            {editors.map((editor) => <label key={editor.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="editors" value={editor.id} defaultChecked={story.editorUserIds.includes(editor.id)} />{editor.name}
            </label>)}
          </div>
          <button className="story-button justify-self-start" disabled={busy}>Lưu phân công</button>
        </>}
      </form>}
    </div>
  );
}
