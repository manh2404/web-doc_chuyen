"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LibraryView } from "@/server/stories/progress.mts";
import { StoryRequestError, storyMessage, storyRequest } from "./client-api";
import { CoverArt } from "./story-card";
import { guestHistory, removeGuestHistory, type GuestHistoryEntry } from "./reading-storage";
import { PublishedTime } from "./published-time";

export function Library({ historyOnly = false }: { historyOnly?: boolean }) {
  const [items, setItems] = useState<LibraryView>();
  const [guest, setGuest] = useState(false);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const [guestItems, setGuestItems] = useState<GuestHistoryEntry[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    void storyRequest<LibraryView>("/bookshelf?includeProgress=1", { signal: controller.signal }).then(setItems).catch((exception: unknown) => {
      if (controller.signal.aborted) return;
      if (exception instanceof StoryRequestError && exception.status === 401) {
        setGuest(true);
        setGuestItems(guestHistory());
      } else setError(storyMessage(exception));
    });
    return () => controller.abort();
  }, [retry]);

  async function remove(id: string) {
    setBusy(id); setError(""); setMessage("");
    try {
      await storyRequest(`/bookshelf/${id}`, { method: "DELETE" });
      setItems(await storyRequest<LibraryView>("/bookshelf?includeProgress=1"));
      setMessage("Đã bỏ truyện khỏi tủ. Tiến độ đọc vẫn được giữ.");
    } catch (exception) { setError(storyMessage(exception)); }
    finally { setBusy(undefined); }
  }

  async function erase(id?: string) {
    if (!window.confirm(id ? "Xóa lịch sử đọc của truyện này?" : "Xóa toàn bộ lịch sử đọc?")) return;
    setBusy(id ?? "all");
    setMessage(""); setError("");
    try {
      if (guest) {
        removeGuestHistory(id);
        setGuestItems(guestHistory());
      } else {
        await storyRequest(id ? "/progress/" + id : "/progress", { method: "DELETE" });
        setItems(await storyRequest<LibraryView>("/bookshelf?includeProgress=1"));
      }
      setMessage("Đã xóa lịch sử đọc.");
    } catch (error) { setError(storyMessage(error)); }
    finally { setBusy(undefined); }
  }

  const displayed = historyOnly ? items?.filter((item) => item.progress).sort((left, right) =>
    (right.progress?.updatedAt ?? "").localeCompare(left.progress?.updatedAt ?? "")) : items;

  const canClear = historyOnly && (guest ? guestItems.length > 0 : Boolean(displayed?.length));
  const [now] = useState(() => Date.now());

  return <section className="mx-auto w-full max-w-4xl space-y-5">
    <h1 className="story-title text-3xl">{historyOnly ? "Lịch sử đọc" : "Tủ sách"}</h1>
    <nav className="flex flex-wrap gap-2" aria-label="Thư viện cá nhân">
      <Link className="story-outline" href="/tu-sach" aria-current={historyOnly ? undefined : "page"}>Tủ sách</Link>
      <Link className="story-outline" href="/tu-sach?xem=lich-su" aria-current={historyOnly ? "page" : undefined}>Lịch sử đọc</Link>
    </nav>
    {guest && <div className="story-panel space-y-3"><p>{historyOnly ? "Lịch sử khách được lưu trên trình duyệt này." : "Đăng nhập để mở tủ sách và đồng bộ vị trí đọc."}</p>
      <Link className="story-button" href="/dang-nhap">Đăng nhập</Link></div>}
    {canClear && <button type="button" className="story-outline" disabled={!!busy} onClick={() => void erase()}>Xóa toàn bộ lịch sử</button>}
    {!guest && !items && !error && <p role="status">Đang tải tủ sách…</p>}
    {error && <div className="story-error"><p role="alert">{error}</p>
      <button type="button" className="story-link mt-2" onClick={() => { setError(""); setRetry((attempt) => attempt + 1); }}>Thử lại</button>
    </div>}
    {message && <p className="story-notice" role="status">{message}</p>}
    {guest && historyOnly && (guestItems.length ? <ul className="grid gap-3">{guestItems.map((item) =>
      <li key={item.id} className="story-panel flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><Link className="story-link" href={"/truyen/" + item.slug}>{item.title}</Link>
          <p className="text-sm text-muted">Chương {item.number} · <PublishedTime value={item.updatedAt} now={now} /></p></div>
        <div className="flex flex-wrap gap-3">
          <Link className="story-outline" href={"/truyen/" + item.slug + "/chuong/" + item.number + "?tiep=1"}>Đọc tiếp</Link>
          <button type="button" className="story-link" disabled={!!busy} onClick={() => void erase(item.id)}>Xóa mục này</button>
        </div>
      </li>)}</ul> : <p className="site-empty">Bạn chưa có lịch sử đọc trên trình duyệt này.</p>)}
    {displayed?.length ? <div className="space-y-3">{displayed.map((item) => <article key={item.storyId}
      className="story-panel flex flex-wrap items-center gap-4">
      {item.story && <CoverArt title={item.story.title} cover={item.story.cover} className="w-15 shrink-0 rounded-md" />}
      <div className="min-w-[145px] flex-1">
        {item.story ? <Link className="story-title text-2xl hover:text-accent" href={`/truyen/${item.story.slug}`}>{item.story.title}</Link> :
          <h2 className="text-lg font-semibold">Truyện đã ngừng công khai</h2>}
        <p className="mt-1 text-sm text-muted">{item.progress?.chapter ? `Chương ${item.progress.chapter.number}. ${item.progress.chapter.title} · ${Math.round(item.progress.textPosition * 100)}%` :
          item.progress?.unavailable ? "Chương đã lưu không còn công khai." : item.saved ? "Đã lưu trong tủ sách" : "Tiến độ đã lưu"}</p>
        {historyOnly && <PublishedTime value={item.progress?.updatedAt} now={now} />}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {item.story && item.progress?.chapter && <Link className="story-button" href={`/truyen/${item.story.slug}/chuong/${item.progress.chapter.number}?tiep=1`}>Đọc tiếp</Link>}
        {!historyOnly && item.saved && <button type="button" disabled={busy === item.storyId} className="story-link text-sm" onClick={() => void remove(item.storyId)}>Bỏ khỏi tủ</button>}
        {historyOnly && <button type="button" disabled={!!busy} className="story-link text-sm" onClick={() => void erase(item.storyId)}>Xóa mục này</button>}
      </div>
    </article>)}</div> : displayed && <p className="story-panel">{historyOnly ? "Bạn chưa có lịch sử đọc." : "Tủ sách đang trống."} <Link className="story-link" href="/truyen">Khám phá thư viện</Link></p>}
  </section>;
}
