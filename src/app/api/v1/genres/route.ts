import { listGenres } from "@/server/stories/catalog.mts";
import { storyResponse } from "@/server/stories/http.mts";

export const runtime = "nodejs";

export function GET() { return storyResponse(listGenres); }
