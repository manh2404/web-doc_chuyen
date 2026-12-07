import { listChapters } from "@/server/stories/catalog.mts";
import { parseInput, storyResponse } from "@/server/stories/http.mts";
import { chapterQuery, queryValues } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function GET(request: Request, context: RouteContext<"/api/v1/stories/[slug]/chapters">) {
  return storyResponse(async () => {
    const query = parseInput(chapterQuery, queryValues(new URL(request.url).searchParams, ["page", "limit", "q", "order"]));
    return listChapters((await context.params).slug, query);
  });
}
