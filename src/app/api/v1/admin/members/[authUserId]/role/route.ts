import { changeRole } from "@/server/stories/admin.mts";
import { body, parseInput, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { memberInput, objectId } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function PATCH(request: Request, context: RouteContext<"/api/v1/admin/members/[authUserId]/role">) {
  return storyResponse(async () => {
    const actor = await staffRequest(request, true);
    const { role } = await body(request, memberInput);
    return changeRole(actor, parseInput(objectId, (await context.params).authUserId), role);
  });
}
