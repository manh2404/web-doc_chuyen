import { getAdminStory, saveStory } from "@/server/stories/admin.mts";
import { body, parseInput, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { objectId, storyPatch } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function GET(request: Request, context: RouteContext<"/api/v1/admin/stories/[id]">) {
  return storyResponse(async () => getAdminStory(await staffRequest(request), parseInput(objectId, (await context.params).id)));
}
export function PATCH(request: Request, context: RouteContext<"/api/v1/admin/stories/[id]">) {
  return storyResponse(async () => saveStory(await staffRequest(request), await body(request, storyPatch), parseInput(objectId, (await context.params).id)));
}
