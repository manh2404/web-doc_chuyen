import { z } from "zod";

export const authCollections = {
  user: "auth_users",
  session: "auth_sessions",
  account: "auth_accounts",
  verification: "auth_verifications",
} as const;

const authConfigSchema = z.object({
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
  BETTER_AUTH_SECRET: z.string().min(32),
  AUTH_COOKIE_PREFIX: z.literal("story").default("story"),
});

export function readAuthConfig() {
  const parsed = authConfigSchema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path[0]).join(", ");
    throw new Error(`Cấu hình xác thực chưa hợp lệ. Kiểm tra ${fields}.`);
  }

  const config = parsed.data;
  const origin = new URL(config.BETTER_AUTH_URL).origin;
  if (process.env.NODE_ENV === "development" && origin !== "http://localhost:3001") {
    throw new Error("Dùng http://localhost:3001 cho BETTER_AUTH_URL ở development.");
  }

  return { ...config, origin };
}
