import type { Metadata } from "next";
import Link from "next/link";
import { RankingList } from "@/features/stories/ranking-list";
import { Pagination } from "@/features/layout/pagination";
import { RankingPeriods } from "@/features/stories/ranking-periods";
import { listRankings } from "@/server/stories/home.mts";
import { rankingDay, rankingPeriod } from "@/server/stories/ranking-period.mts";
import { pageQuery } from "@/server/stories/schema.mts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bảng xếp hạng", alternates: { canonical: "/xep-hang" } };

export default async function Rankings({ searchParams }: PageProps<"/xep-hang">) {
  const params = await searchParams;
  const page = pageQuery.safeParse({ page: params.page }).data?.page;
  const period = rankingPeriod.safeParse(params.period).data ?? "all";
  const ranking = await listRankings(page, 20, rankingDay(period));
  return <section className="mx-auto grid w-full max-w-3xl gap-4">
    <h1 className="story-title text-3xl">Bảng xếp hạng</h1>
    <RankingPeriods selected={period} href={(selection) => "/xep-hang?period=" + selection} />
    <div className="story-panel"><RankingList stories={ranking.stories} /></div>
    <Pagination page={ranking.page} pages={ranking.pages} href={(value) => `/xep-hang?period=${period}&page=${value}`} />
    <Link href="/truyen" className="story-link justify-self-start">Khám phá thư viện</Link>
  </section>;
}
