import { randomUUID } from "node:crypto";
import { mkdir, open, rename, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { getMongoDb } from "@/server/db/mongodb.mts";
import { importRoot } from "@/server/comics/files.mts";
import { ImportError, limits } from "@/server/comics/model.mts";
import { assertWriteTarget } from "@/server/comics/repository.mts";
import { staffRequest, storyResponse, StoryError } from "@/server/stories/http.mts";

export const runtime = "nodejs";
export async function POST(request: Request) {
  return storyResponse(async () => {
    await staffRequest(request, true);
    const query = new URL(request.url).searchParams;
    const extension = query.get("type");
    const db = await getMongoDb();
    try { assertWriteTarget(db, query.get("database") ?? undefined); }
    catch (error) {
      if (error instanceof ImportError) throw new StoryError(403, error.message);
      throw error;
    }
    if (!extension || !["zip", "cbz", "json"].includes(extension) || !request.body) {
      throw new StoryError(400, "Chọn tệp ZIP, CBZ hoặc JSON.");
    }
    const max = extension === "json" ? limits.manifest : limits.archive;
    if (Number(request.headers.get("content-length")) > max) throw new StoryError(413, "Tệp vượt giới hạn tải lên.");
    const folder = resolve(importRoot(), "uploads");
    const name = randomUUID() + "." + extension;
    const finalPath = resolve(folder, name);
    const temporary = finalPath + ".part";
    await mkdir(folder, { recursive: true });
    const file = await open(temporary, "wx");
    const reader = request.body.getReader();
    let size = 0;
    let completed = false;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (size + value.byteLength > max) throw new StoryError(413, "Tệp vượt giới hạn tải lên.");
        await file.writeFile(value);
        size += value.byteLength;
      }
      if (!size) throw new StoryError(400, "Tệp rỗng.");
      await file.close();
      await rename(temporary, finalPath);
      completed = true;
      return { path: "uploads/" + name, bytes: size };
    } finally {
      if (!completed) {
        await reader.cancel().catch(() => {});
        await file.close().catch(() => {});
        await unlink(temporary).catch(() => {});
      }
      reader.releaseLock();
    }
  }, 201);
}
