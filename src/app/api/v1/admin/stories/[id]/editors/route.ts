import { assignEditors } from "@/server/stories/admin.mts";
import { body, parseInput, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { editorInput, objectId } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function PUT(request: Request, context: RouteContext<"/api/v1/admin/stories/[id]/editors">) {
  return storyResponse(async () => {
    const actor = await staffRequest(request, true);
    return assignEditors(actor, parseInput(objectId, (await context.params).id), (await body(request, editorInput)).editorUserIds);
  });
}
