import { progressInput, readProgress, removeHistory, writeProgress } from "@/server/stories/progress.mts";
import { body, memberRequest, parseInput, storyResponse } from "@/server/stories/http.mts";
import { objectId } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function GET(request: Request, context: RouteContext<"/api/v1/progress/[storyId]">) {
  return storyResponse(async () => readProgress(await memberRequest(request), parseInput(objectId, (await context.params).storyId)));
}
export function PUT(request: Request, context: RouteContext<"/api/v1/progress/[storyId]">) {
  return storyResponse(async () => writeProgress(await memberRequest(request), parseInput(objectId, (await context.params).storyId), await body(request, progressInput)));
}
export function DELETE(request: Request, context: RouteContext<"/api/v1/progress/[storyId]">) {
  return storyResponse(async () => removeHistory(await memberRequest(request), parseInput(objectId, (await context.params).storyId)));
}
