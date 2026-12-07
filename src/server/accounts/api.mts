import { randomUUID } from "node:crypto";
import { getAuth } from "../auth/auth.mts";
import { readAuthConfig } from "../auth/config.mts";
import { ensureProfile } from "./profile.mts";

type AccountErrorCode = "UNAUTHORIZED" | "FORBIDDEN" | "BAD_REQUEST";

export class AccountError extends Error {
  readonly status: 400 | 401 | 403;
  readonly code: AccountErrorCode;

  constructor(status: 400 | 401 | 403, code: AccountErrorCode, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function requireAccount(headers: Headers) {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers });
  if (!session?.user.emailVerified) {
    throw new AccountError(401, "UNAUTHORIZED", "Vui lòng đăng nhập bằng email đã xác minh.");
  }

  const { user } = session;
  const profile = await ensureProfile(user.id, user.name);
  return { user, profile };
}

export async function requireAdmin(headers: Headers) {
  const account = await requireAccount(headers);
  if (account.profile.role !== "admin") {
    throw new AccountError(403, "FORBIDDEN", "Bạn cần quyền quản trị để truy cập.");
  }
  return account;
}

export function assertAccountOrigin(request: Request) {
  if (request.headers.get("origin") !== readAuthConfig().origin) {
    throw new AccountError(403, "FORBIDDEN", "Yêu cầu đến từ địa chỉ chưa được cấp phép.");
  }
}

export async function accountResponse(operation: () => Promise<unknown>) {
  const meta = { requestId: randomUUID() };
  const headers = { "Cache-Control": "no-store" };
  try {
    const data = await operation();
    return Response.json({ data, meta }, { headers });
  } catch (error) {
    if (error instanceof AccountError) {
      return Response.json(
        { error: { code: error.code, message: error.message }, meta },
        { status: error.status, headers },
      );
    }
    return Response.json(
      { error: { code: "ACCOUNT_UNAVAILABLE", message: "Tài khoản tạm thời không khả dụng." }, meta },
      { status: 503, headers },
    );
  }
}
