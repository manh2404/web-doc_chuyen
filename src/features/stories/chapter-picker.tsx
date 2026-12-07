"use client";

import { useEffect, useRef, useState } from "react";
import { storyMessage, storyRequest } from "./client-api";
import { chapterLabel } from "./chapter-label";
import type { ChapterSummary } from "@/server/stories/catalog.mts";

export function ChapterPicker({ slug, current, go }: { slug: string; current: number; go: (number: number) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState({ page: 1, q: "", attempt: 0 });
  const [view, setView] = useState<{ chapters: ChapterSummary[]; page: number; pages: number }>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query.q, page: String(query.page), order: "newest" });
    void storyRequest<NonNullable<typeof view>>(`/stories/${slug}/chapters?${params}`, { signal: controller.signal })
      .then(setView).catch((error: unknown) => { if (!controller.signal.aborted) setError(storyMessage(error)); });
    return () => controller.abort();
  }, [opened, query, slug]);
  function request(page: number, q = query.q) {
    setView(undefined); setError("");
    setQuery(({ attempt }) => ({ page, q, attempt: attempt + 1 }));
  }
  return <>
    <button type="button" className="story-outline" onClick={() => {
      request(1, ""); setOpened(true); dialog.current?.showModal();
    }}>Chọn chương</button>
    <dialog ref={dialog} aria-label="Chọn chương" className="chapter-dialog" onClose={() => setOpened(false)}
      onClick={(event) => { if (event.currentTarget === event.target) dialog.current?.close(); }}>
      <div className="grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="story-title text-xl">Chọn chương</h2>
          <button className="story-outline" type="button" onClick={() => dialog.current?.close()}>Đóng</button>
        </div>
        <form className="flex gap-2" onSubmit={(event) => {
          event.preventDefault(); request(1, String(new FormData(event.currentTarget).get("q") ?? "").trim());
        }}>
          <input className="story-input" name="q" maxLength={100} type="search" aria-label="Tìm chương trong trình đọc" />
          <button className="story-outline">Tìm</button>
        </form>
        {error ? <div role="alert"><p>{error}</p><button className="story-outline" onClick={() => request(query.page)}>Thử lại</button></div>
          : !view ? <p role="status">Đang tải chương…</p>
            : view.chapters.length ? <ul className="max-h-[45vh] divide-y divide-line overflow-y-auto">
              {view.chapters.map((chapter) => <li key={chapter.id}>
                <button type="button" disabled={chapter.chapterNumber === current} className="min-h-11 w-full py-2 text-left hover:text-accent"
                  onClick={() => { dialog.current?.close(); go(chapter.chapterNumber); }}>
                  <strong>{chapterLabel(chapter)}</strong> · {chapter.title}{chapter.chapterNumber === current ? " · Đang đọc" : ""}
                </button></li>)}
            </ul> : <p>Không tìm thấy chương phù hợp.</p>}
        {view && view.pages > 1 && <div className="flex flex-wrap gap-2">
          <button className="story-outline" disabled={view.page === 1} onClick={() => request(view.page - 1)}>Trang trước</button>
          <button className="story-outline" disabled={view.page === view.pages} onClick={() => request(view.page + 1)}>Trang sau</button>
        </div>}
      </div>
    </dialog>
  </>;
}
