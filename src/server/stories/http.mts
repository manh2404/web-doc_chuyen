import { randomUUID } from "node:crypto";
import { MongoServerError } from "mongodb";
import { z } from "zod";
import { AccountError, assertAccountOrigin, requireAccount } from "../accounts/api.mts";
import type { Staff } from "./schema.mts";
import { MediaLinkError } from "../media/client.ts";

const codes = { 400: "BAD_REQUEST", 403: "FORBIDDEN", 404: "NOT_FOUND", 409: "CONFLICT", 413: "PAYLOAD_TOO_LARGE" } as const;
const maxJsonBytes = 400 * 1024;

export class StoryError extends Error {
  readonly status: keyof typeof codes;

  constructor(status: keyof typeof codes, message: string) {
    super(message);
    this.status = status;
  }
}

export function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const field = parsed.error.issues[0]?.path.join(".");
  throw new StoryError(400, field ? `Kiểm tra trường ${field}.` : "Thông tin gửi lên chưa hợp lệ.");
}

export async function body<T>(request: Request, schema: z.ZodType<T>, allowEmpty = false) {
  if (allowEmpty && request.body === null) return parseInput(schema, {});
  const tooLarge = () => new StoryError(413, "Dữ liệu gửi lên vượt giới hạn.");
  if (Number(request.headers.get("content-length")) > maxJsonBytes) throw tooLarge();
  if (!request.body) return parseInput(schema, null);
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let raw = "";
  let json: unknown;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxJsonBytes) throw tooLarge();
      raw += decoder.decode(value, { stream: true });
    }
    json = JSON.parse(raw + decoder.decode());
  } catch (error) {
    void reader.cancel().catch(() => {});
    if (error instanceof StoryError) throw error;
    json = null;
  } finally { reader.releaseLock(); }
  return parseInput(schema, json);
}

export async function loadActor(headers: Headers, admin = false): Promise<Staff> {
  const account = await requireAccount(headers);
  const role = account.profile.role;
  if ((role !== "admin" && role !== "editor") || (admin && role !== "admin")) {
    throw new StoryError(403, "Tài khoản chưa có quyền thực hiện thao tác này.");
  }
  return { id: account.user.id, role };
}

export async function staffRequest(request: Request, admin = false) {
  const actor = await loadActor(request.headers, admin);
  if (request.method !== "GET") assertAccountOrigin(request);
  return actor;
}

export async function memberRequest(request: Request) {
  const account = await requireAccount(request.headers);
  if (request.method !== "GET") assertAccountOrigin(request);
  return account.user.id;
}

export async function storyResponse<T>(operation: () => Promise<T>, status = 200) {
  const meta = { requestId: randomUUID() };
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json({ data: await operation(), meta }, { headers, status });
  } catch (error) {
    if (error instanceof MediaLinkError) {
      return Response.json({ error: { code: "MEDIA_REQUEST", message: error.message }, meta }, { status: error.status, headers });
    }
    if (error instanceof AccountError || error instanceof StoryError) {
      return Response.json({
        error: { code: error instanceof StoryError ? codes[error.status] : error.code, message: error.message }, meta,
      }, { headers, status: error.status });
    }
    if (error instanceof MongoServerError && error.code === 11000) {
      return Response.json({
        error: { code: "CONFLICT", message: "Slug hoặc số chương đã tồn tại." }, meta,
      }, { headers, status: 409 });
    }
    console.error("[stories] Request failed", meta.requestId, error instanceof Error ? error.name : "UnknownError");
    return Response.json({
      error: { code: "STORIES_UNAVAILABLE", message: "Thư viện tạm thời không khả dụng. Vui lòng thử lại." }, meta,
    }, { headers, status: 503 });
  }
}
