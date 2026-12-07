"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/features/layout/icons";
import type { CatalogStory } from "@/server/stories/catalog.mts";
import { CoverArt } from "./story-cover";
import { RetryButton } from "@/features/layout/retry-button";
import { chapterLabel } from "./chapter-label";

export function FeaturedShelf({ stories, curated, unavailable }: { stories: CatalogStory[]; curated: boolean; unavailable?: boolean }) {
  const rail = useRef<HTMLUListElement>(null);
  const [available, setAvailable] = useState({ before: false, after: false });
  useEffect(() => {
    const list = rail.current;
    if (!list) return;
    const update = () => setAvailable({ before: list.scrollLeft > 2, after: list.scrollLeft + list.clientWidth + 2 < list.scrollWidth });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener("scroll", update, { passive: true });
    return () => { observer.disconnect(); list.removeEventListener("scroll", update); };
  }, [stories.length]);
  function scroll(direction: number) {
    const list = rail.current;
    if (!list) return;
    list.scrollBy({ left: list.clientWidth * direction, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <section aria-labelledby="featured-heading" className="featured-section">
    <div className="site-section-heading">
      <h1 id="featured-heading"><Icon name="star" />{curated ? "Truyện nổi bật" : "Khám phá thư viện"}</h1>
      <div className="site-section-actions">
        <Link href="/truyen">Tất cả truyện</Link>
        {(available.before || available.after) && <div className="site-carousel-arrows">
          <button type="button" className="site-icon" aria-label="Bìa trước" disabled={!available.before} onClick={() => scroll(-1)}><Icon name="left" /></button>
          <button type="button" className="site-icon" aria-label="Bìa sau" disabled={!available.after} onClick={() => scroll(1)}><Icon name="right" /></button>
        </div>}
      </div>
    </div>
    {stories.length ? <ul ref={rail} aria-label="Dải truyện" className={`featured-rail${stories.length <= 4 ? " featured-rail-short" : ""}`}>
      {stories.map((story, index) => {
        const chapter = story.latestChapters[0];
        const href = `/truyen/${story.slug}`;
        return <li key={story.id} className="featured-card">
          <Link href={href} className="featured-cover-link" aria-label={`Xem ${story.title}`}>
            <CoverArt cover={story.cover} title={story.title} size={320}
              sizes="(max-width: 767px) 40vw, 166px" eager={index === 0} />
          </Link>
          <div className="featured-card-copy">
            {story.genres[0] && <span className="featured-genre">{story.genres[0].name}</span>}
            <h2><Link href={href}>{story.title}</Link></h2>
            <p className="featured-author">{story.author}</p>
            <p className="featured-description">{story.description}</p>
            {chapter && <Link className="featured-chapter" href={`${href}/chuong/${chapter.chapterNumber}`}>{chapterLabel(chapter)}</Link>}
          </div>
        </li>;
      })}
    </ul> : unavailable ? <div className="site-problem"><p>Chưa tải được thư viện.</p><RetryButton /></div>
      : <p className="site-empty">Thư viện chưa có truyện công khai.</p>}
  </section>;
}
