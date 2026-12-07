import { saveGenre } from "@/server/stories/admin.mts";
import { body, parseInput, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { genreInput, objectId } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function PATCH(request: Request, context: RouteContext<"/api/v1/admin/genres/[id]">) {
  return storyResponse(async () => saveGenre(await staffRequest(request, true), await body(request, genreInput.partial()), parseInput(objectId, (await context.params).id)));
}
