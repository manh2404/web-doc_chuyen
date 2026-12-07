import { z } from "zod";
import { listMembers } from "@/server/stories/admin.mts";
import { parseInput, staffRequest, storyResponse } from "@/server/stories/http.mts";
import { pageQuery, queryValues } from "@/server/stories/schema.mts";

export const runtime = "nodejs";

export function GET(request: Request) {
  return storyResponse(async () => {
    const actor = await staffRequest(request, true);
    const query = parseInput(pageQuery.extend({ q: z.string().trim().max(100).optional() }),
      queryValues(new URL(request.url).searchParams, ["page","q"]));
    return listMembers(actor, query.q, query.page);
  });
}
