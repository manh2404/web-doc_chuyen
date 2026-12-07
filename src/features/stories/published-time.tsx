import { relativePublication } from "./publication-time";

export function PublishedTime({ value, now }: { value?: string | null; now: number }) {
  const date = value ? relativePublication(value, now) : null;
  return date ? <time className="site-time" dateTime={value ?? undefined} title={date.absolute}>{date.label}</time> : null;
}
