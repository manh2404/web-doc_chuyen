import { getAuth } from "@/server/auth/auth.mts";

export const runtime = "nodejs";

async function handle(request: Request) {
  try {
    const auth = await getAuth();
    return await auth.handler(request);
  } catch {
    return Response.json(
      { code: "AUTH_UNAVAILABLE", message: "Dịch vụ xác thực tạm thời không khả dụng." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export { handle as GET, handle as POST };
