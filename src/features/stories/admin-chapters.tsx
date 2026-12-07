"use client";

import { useState, type FormEvent } from "react";
import type { AdminChapter } from "@/server/stories/admin.mts";
import { AdminFeedback, AdminField, publicationLabels, useAdminMutation } from "./admin-controls";
import { MediaPicker } from "@/features/media/media-panel";
import { chapterLabel } from "./chapter-label";

export function AdminChapters({ storyId, chapters }: { storyId: string; chapters: AdminChapter[] }) {
  const [selected, select] = useState<AdminChapter>();
  const { send, busy, feedback } = useAdminMutation();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = await send<AdminChapter>(
      selected ? `/admin/chapters/${selected.id}` : `/admin/stories/${storyId}/chapters`,
      selected ? "PATCH" : "POST",
      { chapterNumber: Number(data.get("chapterNumber")), title: data.get("title"), content: data.get("content"),
        numberLabel: String(data.get("numberLabel") ?? "").trim() || null,
        audioAssetId: String(data.get("audioAssetId") ?? "").trim() || null,
        ...(selected && { version: selected.version }) },
      selected ? "Đã lưu chương." : "Đã tạo chương ở trạng thái bản nháp.",
    );
    if (result) select(result);
  }

  async function changeState(action: "publish" | "archive") {
    if (!selected) return;
    const publish = action === "publish";
    if (!window.confirm(publish ? "Xuất bản nội dung chương đã lưu?" : "Gỡ chương khỏi mục lục và trang đọc?")) return;
    const result = await send<AdminChapter>(`/admin/chapters/${selected.id}/${action}`, "POST",
      { version: selected.version }, publish ? "Đã xuất bản chương." : "Đã gỡ chương.");
    if (result) select(result);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="story-panel grid gap-3">
        <button className="story-outline justify-self-start" disabled={busy} onClick={() => select(undefined)}>Thêm chương</button>
        {chapters.length === 0 ? <p className="text-sm text-muted">Truyện chưa có chương.</p> : <ul className="divide-y divide-line">
          {chapters.map((chapter) => <li key={chapter.id} className="py-3">
            <button type="button" className="story-link text-left" aria-pressed={selected?.id === chapter.id} disabled={busy}
              onClick={() => select(chapter)}>{chapterLabel(chapter)} · {chapter.title}</button>
            <p className="mt-1 text-sm text-muted">{publicationLabels[chapter.publicationStatus]}</p>
          </li>)}
        </ul>}
      </div>
      <div className="grid gap-3">
        <AdminFeedback feedback={feedback} reload={() => window.location.reload()} />
        <form key={selected ? `${selected.id}-${selected.version}` : "new"} onSubmit={submit} className="story-panel grid gap-4">
          <h3 className="story-title text-2xl">{selected ? "Sửa chương" : "Thêm chương mới"}</h3>
          {selected && <p className="text-sm text-muted">Trạng thái hiện tại · {publicationLabels[selected.publicationStatus]}</p>}
          <div className="grid gap-3 sm:grid-cols-[minmax(6rem,1fr)_minmax(0,3fr)]">
            <AdminField label="Số chương"><input className="story-input" name="chapterNumber" type="number" min={0.001} step={0.001} max={100000} defaultValue={selected?.chapterNumber} required /></AdminField>
            <AdminField label="Tên chương"><input className="story-input" name="title" defaultValue={selected?.title} maxLength={160} required /></AdminField>
          </div>
          <AdminField label="Nhãn chương tùy chọn"><input className="story-input" name="numberLabel" maxLength={48}
            defaultValue={selected?.numberLabel ?? ""} placeholder="Ví dụ: Ngoại truyện" /></AdminField>
          <AdminField label="Nội dung chương"><textarea className="story-input leading-relaxed" name="content" defaultValue={selected?.content} rows={14} maxLength={50000} required /></AdminField>
          <MediaPicker name="audioAssetId" label="Mã audio chương" kind="audio" initial={selected?.audioAssetId} />
          {selected?.audioAssetId && <a href={`/api/v1/admin/media/preview/${selected.audioAssetId}/audio`}
            className="story-link text-sm" target="_blank" rel="noreferrer">Mở bản audio xem trước</a>}
          {selected?.audioDurationSeconds && <p className="text-sm text-muted">{Math.round(selected.audioDurationSeconds)} giây</p>}
          <div className="flex flex-wrap gap-3">
            <button className="story-button" disabled={busy}>{selected ? "Lưu chương" : "Tạo bản nháp chương"}</button>
            {selected && (selected.publicationStatus === "published"
              ? <button type="button" disabled={busy} className="story-outline" onClick={() => void changeState("archive")}>Gỡ chương</button>
              : <button type="button" disabled={busy} className="story-outline" onClick={() => void changeState("publish")}>Xuất bản chương</button>)}
          </div>
        </form>
      </div>
    </div>
  );
}
