import { AccountError, accountResponse, assertAccountOrigin, requireAccount } from "@/server/accounts/api.mts";
import { profileUpdateSchema, toProfileDto, updateProfile } from "@/server/accounts/profile.mts";

export const runtime = "nodejs";

export function GET(request: Request) {
  return accountResponse(async () => {
    const { user, profile } = await requireAccount(request.headers);
    return toProfileDto(profile, user.email);
  });
}

export function PATCH(request: Request) {
  return accountResponse(async () => {
    assertAccountOrigin(request);
    const { user } = await requireAccount(request.headers);
    const result = profileUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!result.success) {
      throw new AccountError(400, "BAD_REQUEST", "Thông tin hồ sơ không hợp lệ.");
    }
    const profile = await updateProfile(user.id, result.data);
    return toProfileDto(profile, user.email);
  });
}
