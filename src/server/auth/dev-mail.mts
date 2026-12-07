import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { readAuthConfig } from "./config.mts";

export async function saveDevelopmentEmail(
  kind: "verify" | "reset",
  email: string,
  url: string,
) {
  const localPreview = process.env.DUAWEB_LOCAL_STORY_PREVIEW === "1" && readAuthConfig().origin === "http://localhost:3001";
  if (process.env.NODE_ENV !== "development" && !localPreview) {
    throw new Error("Email xác thực cần dịch vụ gửi thư ở môi trường triển khai.");
  }

  const directory = join(process.cwd(), ".dev-mail");
  await mkdir(directory, { recursive: true });
  const subject = kind === "verify" ? "Xác minh địa chỉ email" : "Đặt lại mật khẩu";
  const file = join(directory, `${Date.now()}-${kind}-${randomUUID()}.txt`);
  await writeFile(file, `To: ${email}\nSubject: ${subject}\n\n${url}\n`, {
    encoding: "utf8",
    flag: "wx",
    mode: 0o600,
  });
}
