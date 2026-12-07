"use client";

import { useState } from "react";
import Image from "next/image";
import type { StoryView } from "@/server/stories/catalog.mts";
import { Icon } from "@/features/layout/icons";

export function CoverArt({ cover, title, className = "", size = 768, sizes = "96px", eager = false }: {
  cover: StoryView["cover"]; title: string; className?: string; size?: 320 | 768; sizes?: string; eager?: boolean;
}) {
  const local = cover?.comicUrl ? cover.comicUrl + (size === 320 ? "?size=320" : "") : cover?.src;
  const primary = cover?.assetId ? `/api/v1/media/${cover.assetId}/w${size}` : local;
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const src = primary && !unavailable.includes(primary) ? primary
    : local && !unavailable.includes(local) ? local : undefined;
  const cell = src && src === local ? cover?.cell : undefined;
  const coverTile = src === "/images/stories/covers.png" && cell !== undefined ? `/images/stories/cover-${cell}.webp` : undefined;
  return <div className={`site-cover ${className}`}>
    {coverTile && !unavailable.includes(coverTile) ? <Image src={coverTile} width={591} height={887} sizes={sizes} alt={cover?.alt || `Bìa ${title}`}
      loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"}
      onError={() => setUnavailable((items) => [...items, coverTile])} />
    : src ? (
      // Media passes through the existing proxy so its visibility is revalidated.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={cover?.alt || `Bìa ${title}`} loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"} decoding="async" className={cell === undefined ? undefined : "site-cover-atlas"}
        style={cell === undefined ? undefined : { left: `${-100 * cell}%` }}
        onError={() => setUnavailable((items) => [...items, src])} />
    ) : <div className="site-cover-fallback" role="img" aria-label={`Bìa chữ của ${title}`}>
      <Icon name="book" /><span aria-hidden="true">{title}</span>
    </div>}
  </div>;
}
