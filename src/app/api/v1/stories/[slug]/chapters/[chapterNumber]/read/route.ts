import { assertAccountOrigin } from "@/server/accounts/api.mts";
import { parseInput, storyResponse } from "@/server/stories/http.mts";
import { recordChapterRead } from "@/server/stories/readers.mts";
import { chapterPathNumber } from "@/server/stories/schema.mts";

export async function POST(request: Request, context: RouteContext<"/api/v1/stories/[slug]/chapters/[chapterNumber]/read">) {
  let cookie: string | undefined;
  const response = await storyResponse(async () => {
    assertAccountOrigin(request);
    const { slug, chapterNumber } = await context.params;
    const result = await recordChapterRead(request.headers, slug, parseInput(chapterPathNumber, chapterNumber));
    cookie = result.cookie;
    return { counted: result.counted };
  });
  if (cookie) response.headers.set("Set-Cookie", cookie);
  return response;
}
