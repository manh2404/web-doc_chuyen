import Link from "next/link";

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages < 2) return null;
  const range = [...new Set([1, ...[page - 1, page, page + 1].filter((value) => value > 1 && value < pages), pages])];
  return <nav className="site-pagination" aria-label="Phân trang">
    {page > 1 && <Link href={href(page - 1)}>Trang trước</Link>}
    {range.map((value, index) => <span key={value} className="site-page-entry">
      {index > 0 && value - range[index - 1] > 1 && <span aria-hidden="true">…</span>}
      {value === page ? <span className="site-current-page" aria-current="page" aria-label={`Trang ${value} hiện tại`}>{value}</span>
        : <Link aria-label={`Trang ${value}`} href={href(value)}>{value}</Link>}
    </span>)}
    {page < pages && <Link href={href(page + 1)}>Trang sau</Link>}
    <span className="sr-only">Trang {page} / {pages}</span>
  </nav>;
}
