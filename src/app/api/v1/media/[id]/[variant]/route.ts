import { publicMedia } from "@/server/media/client";

async function handle(request: Request, context: RouteContext<"/api/v1/media/[id]/[variant]">) {
  const { id, variant } = await context.params;
  return publicMedia(request, id, variant);
}
export { handle as GET, handle as HEAD };
