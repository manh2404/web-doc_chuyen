import { getChapter } from "@/server/stories/catalog.mts";
import { parseInput, StoryError, storyResponse } from "@/server/stories/http.mts";
import { chapterPathNumber } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function GET(_request: Request, context: RouteContext<"/api/v1/stories/[slug]/chapters/[chapterNumber]">) {
  return storyResponse(async () => {
    const params = await context.params;
    const number = parseInput(chapterPathNumber, params.chapterNumber);
    const detail = await getChapter(params.slug, number);
    if (!detail) throw new StoryError(404, "Không tìm thấy chương.");
    return detail;
  });
}
