import { saveChapter } from "@/server/stories/admin.mts";
import { body, parseInput, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { chapterPatch, objectId } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function PATCH(request: Request, context: RouteContext<"/api/v1/admin/chapters/[id]">) {
  return storyResponse(async () => saveChapter(await staffRequest(request), parseInput(objectId, (await context.params).id), await body(request, chapterPatch)));
}
