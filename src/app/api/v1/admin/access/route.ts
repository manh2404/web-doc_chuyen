import { accountResponse, requireAdmin } from "@/server/accounts/api.mts";

export const runtime = "nodejs";

export function GET(request: Request) {
  return accountResponse(async () => {
    await requireAdmin(request.headers);
    return { role: "admin" };
  });
}
