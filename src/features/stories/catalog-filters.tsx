"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { Icon } from "@/features/layout/icons";

export function CatalogFilters({ children }: { children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();

  return <>
    <div className="catalog-filters-desktop">{children}</div>
    <button className="story-button catalog-filters-trigger" type="button" aria-haspopup="dialog"
      onClick={() => drawer.current?.showModal()}>Bộ lọc truyện</button>
    <dialog ref={drawer} className="catalog-filters-drawer" aria-label="Bộ lọc truyện"
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="catalog-filters-content" onSubmit={close}>
        <div className="site-drawer-top mb-3"><h2>Bộ lọc truyện</h2>
          <button className="site-icon" type="button" aria-label="Đóng bộ lọc" onClick={close}><Icon name="close" /></button>
        </div>
        {children}
        <Link href="/truyen" className="story-link mt-3 inline-flex min-h-11 items-center" onClick={close}>Xóa bộ lọc</Link>
      </div>
    </dialog>
  </>;
}
