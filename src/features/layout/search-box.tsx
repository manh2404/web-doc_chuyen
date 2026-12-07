import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import type { StoryView } from "@/server/stories/catalog.mts";
import { storyRequest } from "@/features/stories/client-api";
import { CoverArt } from "@/features/stories/story-cover";
import { Icon } from "./icons";

export function SearchBox() {
  const router = useRouter();
  const id = useId();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; stories: StoryView[]; failed?: boolean }>();
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const term = query.trim();
  const stories = result?.query === term ? result.stories : [];
  const show = focused && term.length >= 2 && result?.query === term;
  useEffect(() => {
    if (!focused || term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: term, limit: "6" });
      void storyRequest<{ stories: StoryView[] }>("/stories?" + params, { signal: controller.signal })
        .then(({ stories }) => { if (!controller.signal.aborted) setResult({ query: term, stories }); })
        .catch(() => { if (!controller.signal.aborted) setResult({ query: term, stories: [], failed: true }); });
    }, 280);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [focused, term]);

  return <form action="/truyen" role="search" className="site-search"
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    onSubmit={(event) => {
      if (show && stories[active]) {
        event.preventDefault();
        router.push("/truyen/" + stories[active].slug);
      }
      setFocused(false);
      setActive(-1);
    }}>
    <Icon name="search" width={19} height={19} />
    <input name="q" type="search" role="combobox" maxLength={100} aria-label="Tìm tên truyện hoặc tác giả"
      autoComplete="off" value={query} aria-expanded={Boolean(show && stories.length)}
      aria-autocomplete="list" aria-controls={show && stories.length ? id : undefined}
      aria-activedescendant={show && stories[active] ? `${id}-${active}` : undefined}
      placeholder="Tìm tên truyện, tác giả..." onFocus={() => setFocused(true)}
      onChange={(event) => { setQuery(event.currentTarget.value); setActive(-1); setFocused(true); }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && show) {
          event.preventDefault(); setFocused(false); setActive(-1);
        } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && stories.length) {
          event.preventDefault();
          setFocused(true);
          setActive((index) => index < 0 ? (event.key === "ArrowDown" ? 0 : stories.length - 1)
            : (index + (event.key === "ArrowDown" ? 1 : stories.length - 1)) % stories.length);
        }
      }} />
    <button type="submit">Tìm</button>
    {show && (stories.length ? <ul id={id} className="site-search-suggestions" role="listbox" aria-label="Gợi ý truyện">
      {stories.map((story, index) => <li key={story.id} role="presentation">
        <Link role="option" id={`${id}-${index}`} aria-selected={active === index} tabIndex={-1}
          href={"/truyen/" + story.slug} onClick={() => { setFocused(false); setActive(-1); }}>
          <CoverArt title={story.title} cover={story.cover} size={320} sizes="32px" className="w-8 rounded-sm" />
          <span><strong>{story.title}</strong><small>{story.author}</small></span>
        </Link>
      </li>)}
    </ul> : <p role="status" className="site-search-suggestions site-search-message">{result.failed
      ? "Chưa tải được gợi ý. Nhấn Enter để tìm." : "Không có truyện phù hợp."}</p>)}
  </form>;
}
