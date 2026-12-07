import { listRankings } from "@/server/stories/home.mts";
import { parseInput, storyResponse } from "@/server/stories/http.mts";
import { rankingDay, rankingPeriod } from "@/server/stories/ranking-period.mts";
import { pageQuery, queryValues } from "@/server/stories/schema.mts";

export function GET(request: Request) {
  return storyResponse(async () => {
    const { page, limit, period } = parseInput(pageQuery.extend({ period: rankingPeriod.default("all") }),
      queryValues(new URL(request.url).searchParams, ["page", "limit", "period"]));
    return { ...await listRankings(page, limit, rankingDay(period)), period };
  });
}
