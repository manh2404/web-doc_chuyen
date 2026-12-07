import { createChapter, listAdminChapters } from "@/server/stories/admin.mts";
import { body, parseInput, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { chapterInput, objectId, pageQuery, queryValues } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function GET(request: Request, context: RouteContext<"/api/v1/admin/stories/[id]/chapters">) {
  return storyResponse(async () => {
    const actor = await staffRequest(request);
    const query = parseInput(pageQuery, queryValues(new URL(request.url).searchParams, ["page"]));
    return listAdminChapters(actor, parseInput(objectId, (await context.params).id), query.page);
  });
}
export function POST(request: Request, context: RouteContext<"/api/v1/admin/stories/[id]/chapters">) {
  return storyResponse(async () => createChapter(await staffRequest(request),
    parseInput(objectId, (await context.params).id), await body(request, chapterInput)), 201);
}
