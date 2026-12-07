import Link from "next/link";

export function AdminPageNav({ page, pages, base, query = {} }: {
  page: number; pages: number; base: string; query?: Record<string, string>;
}) {
  if (pages < 2) return null;
  const at = (target: number) => `${base}?${new URLSearchParams({ ...query, page: String(target) })}`;
  return (
    <nav aria-label="Phân trang quản trị" className="flex flex-wrap items-center gap-4 text-sm">
      {page > 1 && <Link className="story-link" href={at(page - 1)}>Trang trước</Link>}
      <span>Trang {page}/{pages}</span>
      {page < pages && <Link className="story-link" href={at(page + 1)}>Trang sau</Link>}
    </nav>
  );
}
