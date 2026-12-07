import { AccountError, assertAccountOrigin } from "@/server/accounts/api.mts";
import { adminMedia, mediaFailure, MediaLinkError } from "@/server/media/client";
import { loadActor, StoryError } from "@/server/stories/http.mts";
import { assignedMedia } from "@/server/stories/media-links.mts";

async function handle(request: Request, context: RouteContext<"/api/v1/admin/media/[[...path]]">) {
  try {
    const actor = await loadActor(request.headers);
    if (request.method !== "GET" && request.method !== "HEAD") assertAccountOrigin(request);
    const { path = [] } = await context.params;
    return await adminMedia(request, path, actor, true, (asset) => assignedMedia(actor.id, asset.id, asset.kind));
  } catch (error) {
    if (error instanceof MediaLinkError) return mediaFailure(error);
    if (error instanceof AccountError || error instanceof StoryError) {
      return Response.json({ error: { message: error.message } }, { status: error.status, headers: { "Cache-Control": "no-store" } });
    }
    return mediaFailure(new MediaLinkError(503,"Kho media tạm thời không khả dụng."));
  }
}

export { handle as GET, handle as HEAD, handle as POST, handle as DELETE };
