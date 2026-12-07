import { z } from "zod";
import { listAdminStories, saveStory } from "@/server/stories/admin.mts";
import { body, parseInput, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { pageQuery, publication, queryValues, storyInput } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function GET(request: Request) {
  return storyResponse(async () => {
    const actor = await staffRequest(request);
    const query = parseInput(pageQuery.extend({ q: z.string().trim().max(100).optional(), status: publication.optional() }),
      queryValues(new URL(request.url).searchParams, ["page","q","status"]));
    return listAdminStories(actor, query);
  });
}
export function POST(request: Request) {
  return storyResponse(async () => saveStory(await staffRequest(request, true), await body(request, storyInput)), 201);
}
