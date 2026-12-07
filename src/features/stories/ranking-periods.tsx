import Link from "next/link";
import { rankingLabels, type RankingPeriod } from "@/server/stories/ranking-period.mts";

export function RankingPeriods({ selected, href }: { selected: RankingPeriod; href: (period: RankingPeriod) => string }) {
  return <nav className="site-ranking-periods" aria-label="Khoảng thời gian xếp hạng">
    {(Object.entries(rankingLabels) as [RankingPeriod, string][]).map(([value, label]) => <Link key={value}
      href={href(value)} aria-current={selected === value ? "page" : undefined} scroll={false}>{label}</Link>)}
  </nav>;
}
