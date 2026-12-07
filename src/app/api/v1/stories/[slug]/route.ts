import { getStory } from "@/server/stories/catalog.mts";
import { StoryError, storyResponse } from "@/server/stories/http.mts";

export const runtime = "nodejs";

export function GET(_request: Request, context: RouteContext<"/api/v1/stories/[slug]">) {
  return storyResponse(async () => {
    const detail = await getStory((await context.params).slug);
    if (!detail) throw new StoryError(404, "Không tìm thấy truyện.");
    return detail;
  });
}
