import { addToBookshelf, removeFromBookshelf } from "@/server/stories/progress.mts";
import { memberRequest, parseInput, storyResponse } from "@/server/stories/http.mts";
import { objectId } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function PUT(request: Request, context: RouteContext<"/api/v1/bookshelf/[storyId]">) {
  return storyResponse(async () => addToBookshelf(await memberRequest(request), parseInput(objectId, (await context.params).storyId)));
}
export function DELETE(request: Request, context: RouteContext<"/api/v1/bookshelf/[storyId]">) {
  return storyResponse(async () => removeFromBookshelf(await memberRequest(request), parseInput(objectId, (await context.params).storyId)));
}
