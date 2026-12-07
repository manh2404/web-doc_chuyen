import { saveGenre } from "@/server/stories/admin.mts";
import { body, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { genreInput } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function POST(request: Request) {
  return storyResponse(async () => saveGenre(await staffRequest(request, true), await body(request, genreInput)), 201);
}
