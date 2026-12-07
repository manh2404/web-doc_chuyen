"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LibraryView, ProgressView } from "@/server/stories/progress.mts";
import { storyMessage, storyRequest, StoryRequestError } from "./client-api";
import { guestPosition } from "./reading-storage";

type MarkState = { saved: boolean; member: boolean; chapterNumber?: number };

export function StoryBookmark({ storyId, slug }: { storyId: string; slug: string }) {
  const [state, setState] = useState<MarkState>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    async function initialize() {
      try {
        const shelf = await storyRequest<LibraryView>("/bookshelf", options);
        const progress = await storyRequest<ProgressView>(`/progress/${storyId}`, options);
        if (controller.signal.aborted) return;
        setState({ member: true, saved: shelf.some((item) => item.storyId === storyId), chapterNumber: progress.chapter?.number });
      } catch (exception) {
        if (controller.signal.aborted) return;
        if (exception instanceof StoryRequestError && exception.status === 401) {
          setState({ member: false, saved: false, chapterNumber: guestPosition(storyId)?.number });
        } else setError(storyMessage(exception));
      }
    }
    void initialize();
    return () => controller.abort();
  }, [storyId]);

  async function toggle() {
    if (!state?.member) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await storyRequest<{ saved: boolean }>(`/bookshelf/${storyId}`, { method: state.saved ? "DELETE" : "PUT" });
      setState({ ...state, saved: result.saved });
      setNotice(result.saved ? "Đã thêm vào tủ sách." : "Đã bỏ khỏi tủ sách.");
    } catch (exception) {
      setError(storyMessage(exception));
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      {state?.chapterNumber && <Link className="story-outline" href={`/truyen/${slug}/chuong/${state.chapterNumber}?tiep=1`}>Đọc tiếp</Link>}
      {state?.member ? <button className="story-outline" type="button" disabled={busy} onClick={() => void toggle()}>
        {state.saved ? "Bỏ khỏi tủ sách" : "Thêm vào tủ sách"}
      </button> : state && <Link className="story-outline"
        href={"/dang-nhap?tiep=" + encodeURIComponent("/truyen/" + slug)}>Đăng nhập để lưu truyện</Link>}
    </div>
    {notice && <p className="text-sm text-accent" role="status">{notice}</p>}
    {error && <p className="story-error" role="alert">{error}</p>}
  </div>;
}
