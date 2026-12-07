"use client";

import { useState, type FormEvent } from "react";
import type { genreDto } from "@/server/stories/catalog.mts";
import { AdminFeedback, AdminField, useAdminMutation } from "./admin-controls";

type Genre = ReturnType<typeof genreDto>;

export function AdminGenres({ genres }: { genres: Genre[] }) {
  const [selected, select] = useState<Genre>();
  const { send, busy, feedback } = useAdminMutation();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected && !window.confirm("Lưu thay đổi thể loại và đường dẫn tương ứng?")) return;
    const data = new FormData(event.currentTarget);
    const result = await send<Genre>(selected ? `/admin/genres/${selected.id}` : "/admin/genres",
      selected ? "PATCH" : "POST", Object.fromEntries(data), "Đã lưu thể loại.");
    if (result) select(result);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <div className="story-panel grid gap-3">
        <button className="story-outline justify-self-start" disabled={busy} onClick={() => select(undefined)}>Thêm thể loại</button>
        <ul className="divide-y divide-line">{genres.map((genre) => <li key={genre.id} className="py-3">
          <button className="story-link" disabled={busy} aria-pressed={selected?.id === genre.id}
            onClick={() => select(genre)}>{genre.name}</button>
          <p className="mt-1 text-sm text-muted">{genre.description}</p>
        </li>)}</ul>
      </div>
      <div className="grid gap-3">
        <AdminFeedback feedback={feedback} />
        <form key={selected?.id ?? "new"} onSubmit={submit} className="story-panel grid gap-4">
          <h3 className="story-title text-2xl">{selected ? "Sửa thể loại" : "Thêm thể loại mới"}</h3>
          <AdminField label="Tên thể loại"><input name="name" className="story-input" defaultValue={selected?.name} required maxLength={100} /></AdminField>
          <AdminField label="Slug đường dẫn"><input name="slug" className="story-input" defaultValue={selected?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" required maxLength={140} /></AdminField>
          <AdminField label="Mô tả"><textarea name="description" className="story-input" defaultValue={selected?.description} rows={4} maxLength={400} /></AdminField>
          <button className="story-button justify-self-start" disabled={busy}>Lưu thể loại</button>
        </form>
      </div>
    </div>
  );
}
