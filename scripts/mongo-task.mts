import nextEnv from "@next/env";
import mongoose from "mongoose";
import { MongoConfigError } from "../src/server/db/config.mts";

export class MongoTaskError extends Error {}

function safeErrorCode(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return "";
  const code = error.code;
  return typeof code === "number" || (typeof code === "string" && /^[A-Z0-9_]{1,40}$/.test(code))
    ? ` (${code})` : "";
}

export async function runMongoTask(task: () => Promise<void>) {
  try {
    let envLoadFailed = false;
    nextEnv.loadEnvConfig(process.cwd(), true, {
      info: () => {},
      error: () => { envLoadFailed = true; },
    });
    if (envLoadFailed) throw new MongoTaskError("Không đọc được tệp môi trường của dự án.");
    await task();
  } catch (error) {
    const message = error instanceof MongoConfigError || error instanceof MongoTaskError
      ? error.message
      : `Thao tác MongoDB thất bại${safeErrorCode(error)}. Kiểm tra kết nối và quyền của tài khoản.`;
    console.error(message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {
      console.error("Không đóng được kết nối MongoDB.");
      process.exitCode = 1;
    });
  }
}
