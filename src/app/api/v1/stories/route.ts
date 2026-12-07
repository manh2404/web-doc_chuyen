import { listStories } from "@/server/stories/catalog.mts";
import { parseInput, storyResponse } from "@/server/stories/http.mts";
import { queryValues, storyQuery, storyQueryKeys } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function GET(request: Request) {
  return storyResponse(async () => listStories(parseInput(storyQuery, queryValues(new URL(request.url).searchParams, storyQueryKeys))));
}
