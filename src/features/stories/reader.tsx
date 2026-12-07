"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChapterPicker } from "./chapter-picker";
import { ComicPages } from "./comic-pages";
import { chapterLabel } from "./chapter-label";
import { storyRequest } from "./client-api";
import { defaultPreferences, guestPosition, guestPreferences, storeGuestPosition, storeGuestPreferences, type GuestPosition, type Preferences } from "./reading-storage";
import { useReadingSignal } from "./use-reading-signal";
import type { ChapterView } from "@/server/stories/catalog.mts";

type Props = { data: ChapterView; resume: boolean };
type Save = "idle" | "saving" | "saved" | "error";

function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function samePosition(a: GuestPosition | null, b: GuestPosition | null) {
  return !!a && !!b && a.chapterId === b.chapterId && a.number === b.number && Math.abs(a.textPosition - b.textPosition) < 0.01 && Math.abs(a.audioPositionSeconds - b.audioPositionSeconds) < 2;
}

export function Reader({ data, resume }: Props) {
  const story = data.story;
  const chapter = data.chapter;
  const router = useRouter();
  const [state, setState] = useState<Save>("idle");
  const [prefs, setPrefs] = useState<Preferences>(() => {
    if (typeof window === "undefined") return defaultPreferences;
    return guestPreferences();
  });
  const [conflict, setConflict] = useState<GuestPosition | null>(null);
  const article = useRef<HTMLElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const local = useRef<GuestPosition | null>(null);
  const server = useRef<GuestPosition | null>(null);
  const saving = useRef(false);
  const lastSent = useRef(0);
  const reported = useRef(false);

  const isNovel = !chapter.pages.length;
  const saveText = state === "saving" ? "Đang lưu tiến độ..." : state === "saved" ? "Đã lưu tiến độ." : state === "error" ? "Chưa lưu được tiến độ." : "Tiến độ sẽ tự động lưu.";

  function currentPosition(): GuestPosition {
    const node = article.current;
    let textPosition = local.current?.textPosition ?? 0;
    if (node) {
      const start = node.getBoundingClientRect().top + window.scrollY;
      const total = node.scrollHeight - window.innerHeight * 0.72;
      textPosition = total > 0 ? Math.max(0, Math.min(1, (window.scrollY - start) / total)) : 0;
    }
    return { chapterId: chapter.id, number: chapter.chapterNumber, textPosition, audioPositionSeconds: audio.current?.currentTime ?? 0 };
  }

  function persist(next: GuestPosition, force = false) {
    local.current = next;
    storeGuestPosition(story.id, { ...next, slug: story.slug, title: story.title, updatedAt: new Date().toISOString() });
    const now = Date.now();
    if (saving.current || (!force && now - lastSent.current < 15000)) return;
    saving.current = true;
    setState("saving");
    void storyRequest(`/stories/${story.slug}/progress`, { method: "PUT", body: JSON.stringify(next), keepalive: force })
      .then(() => { server.current = next; lastSent.current = Date.now(); setState("saved"); })
      .catch(() => setState("error"))
      .finally(() => { saving.current = false; });
  }

  function go(number: number) {
    persist(currentPosition(), true);
    router.push(`/truyen/${story.slug}/chuong/${number}`);
  }

  useEffect(() => {
    const localPos = guestPosition(story.id);
    local.current = localPos;
    reported.current = false;

    void storyRequest<{ progress: GuestPosition | null }>(`/stories/${story.slug}/progress`).then((res) => {
      const remote = res.progress;
      server.current = remote;
      if (remote && localPos && !samePosition(remote, localPos)) {
        setConflict(remote);
        return;
      }
      const chosen = remote ?? localPos;
      if (chosen && chosen.number !== chapter.chapterNumber) {
        if (resume || remote) { window.location.replace(`/truyen/${story.slug}/chuong/${chosen.number}?tiep=1`); return; }
      }
      if (chosen && chosen.number === chapter.chapterNumber) {
        local.current = chosen;
        if (audio.current && chosen.audioPositionSeconds > 0) audio.current.currentTime = chosen.audioPositionSeconds;
        if (isNovel && article.current && chosen.textPosition > 0) {
          const start = article.current.getBoundingClientRect().top + window.scrollY;
          const total = article.current.scrollHeight - window.innerHeight * 0.72;
          window.scrollTo({ top: start + total * chosen.textPosition, behavior: "auto" });
        }
        setState(remote ? "saved" : "idle");
      } else if (localPos) {
        persist(localPos, true);
      }
    }).catch(() => {
      if (localPos && localPos.number !== chapter.chapterNumber && resume) {
        window.location.replace(`/truyen/${story.slug}/chuong/${localPos.number}?tiep=1`);
      }
    });

    function onScroll() {
      if (!isNovel) return;
      window.clearTimeout((onScroll as unknown as { t?: number }).t);
      (onScroll as unknown as { t?: number }).t = window.setTimeout(() => persist(currentPosition()), 900);
    }
    function flush() { persist(currentPosition(), true); }
    function hidden() { if (document.visibilityState === "hidden") flush(); }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    const node = audio.current;
    node?.addEventListener("pause", flush);
    node?.addEventListener("seeked", () => persist(currentPosition(), true));
    return () => {
      flush();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
      node?.removeEventListener("pause", flush);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id]);

  useReadingSignal(`/stories/${story.slug}/chapters/${chapter.chapterNumber}/read`, article, audio, false);

  function updatePrefs(next: Partial<Preferences>) {
    const value = { ...prefs, ...next };
    setPrefs(value);
    storeGuestPreferences(value);
  }

  const themeClass = prefs.theme === "dark" ? "bg-[#171513] text-[#f3eee8] border-[#3a342d]" : prefs.theme === "paper" ? "bg-[#f6f0e4] text-[#2f2a24] border-[#e7dcc8]" : "bg-[var(--reader-bg)] text-[var(--reader-fg)] border-[var(--reader-line)]";

  return <div className={`reader-shell space-y-4 rounded-2xl border p-4 sm:p-6 ${themeClass}`} style={{ ["--reader-size" as string]: `${prefs.fontSize}px`, ["--reader-leading" as string]: String(prefs.lineHeight) }}>
    <div className="space-y-3">
      <p className="text-sm text-muted"><Link href="/" className="hover:text-accent">Trang chủ</Link> / <Link href={`/truyen/${story.slug}`} className="hover:text-accent">{story.title}</Link> / <span className="text-foreground">{chapterLabel(chapter)}</span></p>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{story.title}</p>
          <h1 className="story-title mt-1 text-2xl sm:text-3xl">{chapterLabel(chapter)}: {chapter.title}</h1>
          <p className="mt-2 text-sm text-muted">{chapter.pages.length ? "Truyện tranh" : "Truyện chữ"}{chapter.audio?.durationSeconds ? ` / ${formatTime(chapter.audio.durationSeconds)}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/truyen/${story.slug}`} className="story-outline">Mục lục</Link>
          <ChapterPicker slug={story.slug} current={chapter.chapterNumber} go={go} />
        </div>
      </div>

      <div className="sticky top-20 z-10 grid gap-3 rounded-xl border border-current/10 bg-[color-mix(in_oklab,currentColor_4%,transparent)] p-3 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm" aria-live="polite">{saveText}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="story-outline" disabled={!data.previous} onClick={() => data.previous && go(data.previous.chapterNumber)}>Chương trước</button>
            <button type="button" className="story-button" disabled={!data.next} onClick={() => data.next && go(data.next.chapterNumber)}>Chương sau</button>
          </div>
        </div>
        {isNovel && <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm"><span className="mb-1 block text-muted">Cỡ chữ</span>
            <select className="story-input" value={prefs.fontSize} onChange={(e) => updatePrefs({ fontSize: Number(e.target.value) })}>
              {[16,18,20,22,24].map((v) => <option key={v} value={v}>{v}px</option>)}
            </select></label>
          <label className="text-sm"><span className="mb-1 block text-muted">Giãn dòng</span>
            <select className="story-input" value={prefs.lineHeight} onChange={(e) => updatePrefs({ lineHeight: Number(e.target.value) })}>
              {[1.6,1.8,2,2.2].map((v) => <option key={v} value={v}>{v}</option>)}
            </select></label>
          <label className="text-sm"><span className="mb-1 block text-muted">Nền đọc</span>
            <select className="story-input" value={prefs.theme} onChange={(e) => updatePrefs({ theme: e.target.value as Preferences["theme"] })}>
              <option value="light">Sáng</option><option value="paper">Giấy</option><option value="dark">Tối</option>
            </select></label>
        </div>}
      </div>

      {conflict && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-medium">Có tiến độ đọc khác trên thiết bị trước.</p>
        <p className="mt-1">Máy chủ đang lưu chương {conflict.number}. Bạn có thể dùng tiến độ đó hoặc giữ vị trí đang mở.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="story-button" onClick={() => { const c = conflict; setConflict(null); if (c) router.push(`/truyen/${story.slug}/chuong/${c.number}?tiep=1`); }}>Dùng tiến độ máy chủ</button>
          <button type="button" className="story-outline" onClick={() => { const p = local.current ?? currentPosition(); server.current = p; setConflict(null); persist(p, true); }}>Giữ vị trí đang mở</button>
        </div>
      </div>}

      {chapter.audio && <div className="space-y-2 rounded-xl border border-current/10 p-3">
        <p className="text-sm font-medium">Nghe chương</p>
        <audio ref={audio} className="w-full" controls preload="metadata" src={`/api/v1/audio/${chapter.audio.assetId}`}
          onLoadedMetadata={(e) => { const rate = Number(window.localStorage.getItem("story-audio-rate") || "1"); e.currentTarget.playbackRate = [0.75,1,1.25,1.5,2].includes(rate) ? rate : 1; }}
          onRateChange={(e) => window.localStorage.setItem("story-audio-rate", String(e.currentTarget.playbackRate))} />
        <div className="flex flex-wrap gap-2 text-sm">
          {[0.75, 1, 1.25, 1.5, 2].map((rate) => <button key={rate} type="button" className="story-outline" onClick={() => { if (audio.current) { audio.current.playbackRate = rate; window.localStorage.setItem("story-audio-rate", String(rate)); } }}>{rate}x</button>)}
        </div>
      </div>}
    </div>

    {isNovel ? <article ref={article} className="story-content mx-auto max-w-[var(--reader-width)] space-y-5 py-2 text-[length:var(--reader-size)] leading-[var(--reader-leading)]">
      {chapter.content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      {!chapter.content.trim() && <p className="site-empty">Nội dung chương đang được cập nhật.</p>}
    </article> : chapter.pages.length ? <ComicPages pages={chapter.pages} /> : <p className="site-empty">Chương ảnh đang được cập nhật.</p>}

    <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-4" aria-label="Điều hướng chương">
      <button type="button" className="story-outline" disabled={!data.previous} onClick={() => data.previous && go(data.previous.chapterNumber)}>Chương trước</button>
      <Link href={`/truyen/${story.slug}`} className="story-link">Về mục lục</Link>
      <button type="button" className="story-button" disabled={!data.next} onClick={() => data.next && go(data.next.chapterNumber)}>Chương sau</button>
    </nav>
  </div>;
}
