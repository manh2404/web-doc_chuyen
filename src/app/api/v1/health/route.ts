import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export function GET() {
  return Response.json(
    {
      data: { status: "ok" },
      meta: { requestId: randomUUID() },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
