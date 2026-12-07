import { listBookshelf } from "@/server/stories/progress.mts";
import { memberRequest, storyResponse } from "@/server/stories/http.mts";

export const runtime = "nodejs";

export function GET(request: Request) {
  return storyResponse(async () => listBookshelf(await memberRequest(request), new URL(request.url).searchParams.get("includeProgress") === "1"));
}
