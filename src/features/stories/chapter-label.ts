export function chapterLabel(chapter: { chapterNumber: number; numberLabel?: string | null }) {
  return chapter.numberLabel ?? "Chương " + String(chapter.chapterNumber);
}
