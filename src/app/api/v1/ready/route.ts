import { randomUUID } from "node:crypto";
import { pingMongoDb } from "@/server/db/mongodb.mts";
import { usesIsolatedTestDb } from "@/server/db/config.mts";

export const runtime = "nodejs";

export async function GET() {
  const meta = { requestId: randomUUID() };
  const headers = { "Cache-Control": "no-store" };

  try {
    await pingMongoDb();
    return Response.json({ data: { status: "ready", ...(usesIsolatedTestDb() ? { isolatedTest: true } : {}) }, meta }, { headers });
  } catch {
    return Response.json(
      {
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "Cơ sở dữ liệu chưa sẵn sàng.",
        },
        meta,
      },
      { status: 503, headers },
    );
  }
}
