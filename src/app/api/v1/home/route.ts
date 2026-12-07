import { loadHomepage } from "@/server/stories/home.mts";
import { parseInput, storyResponse } from "@/server/stories/http.mts";
import { pageQuery, queryValues } from "@/server/stories/schema.mts";
import { rankingPeriod } from "@/server/stories/ranking-period.mts";

export function GET(request: Request) {
  return storyResponse(async () => {
    const { page, limit, period } = parseInput(pageQuery.extend({ period: rankingPeriod.optional() }),
      queryValues(new URL(request.url).searchParams, ["page", "limit", "period"]));
    const home = await loadHomepage(page, limit, period);
    if (Object.values(home.errors).every(Boolean)) throw new Error("Homepage unavailable");
    return home;
  });
}
