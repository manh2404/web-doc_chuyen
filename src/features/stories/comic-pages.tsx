"use client";

import { useState } from "react";

type Page = { order: number; url: string; width: number; height: number };

function ComicPage({ page }: { page: Page }) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const src = retry ? page.url + (page.url.includes("?") ? "&" : "?") + "v=" + retry : page.url;
  return <li className="bg-[var(--reader-bg)]">
    {failed ? <div className="grid place-content-center justify-items-center gap-3 border border-line p-6 text-sm"
      style={{ aspectRatio: page.width + " / " + page.height }}>
      <p role="status">Chưa tải được trang {page.order}.</p>
      <button type="button" className="story-outline" onClick={() => { setRetry(retry + 1); setFailed(false); }}>Tải lại trang {page.order}</button>
    </div> : (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="mx-auto block h-auto w-full" src={src} width={page.width} height={page.height}
        alt={"Trang " + page.order} loading={page.order === 1 || retry ? "eager" : "lazy"} decoding="async"
        fetchPriority={page.order === 1 ? "high" : "auto"} onError={() => setFailed(true)} />
    )}
  </li>;
}

export function ComicPages({ pages }: { pages: Page[] }) {
  return <ol aria-label="Các trang truyện" className="mx-auto grid w-full max-w-[1000px] overflow-hidden rounded-xl border border-[var(--reader-line)] bg-black/5">
    {pages.map((page) => <ComicPage key={page.url} page={page} />)}
  </ol>;
}
