import { open } from "node:fs/promises";
import { ObjectId } from "mongodb";
import { blobPath } from "@/server/comics/files.mts";
import { ImportError } from "@/server/comics/model.mts";
import { chapters, publicComicFilter, requireStoryRights, stories } from "@/server/comics/repository.mts";
import { getMongoDb } from "@/server/db/mongodb.mts";
import { chapterPathNumber, objectId } from "@/server/stories/schema.mts";
import { staffRequest } from "@/server/stories/http.mts";

export const runtime = "nodejs";
const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers: noStore });

async function serve(request: Request, context: RouteContext<"/api/v1/comic-media/[storyId]/[item]">) {
  const { storyId, item } = await context.params;
  if (!objectId.safeParse(storyId).success) return missing();
  const query = new URL(request.url).searchParams;
  const preview = query.get("preview") === "1";
  if (preview) {
    try { await staffRequest(request, true); }
    catch { return missing(); }
  }
  try {
    const db = await getMongoDb();
    const _id = new ObjectId(storyId);
    const story = await stories(db).findOne({ _id, type: "comic", ...(preview ? {} : publicComicFilter()) });
    if (!story) return missing();
    const { record } = await requireStoryRights(db, story);
    const pair = /^(\d{1,6}(?:\.\d{1,3})?)-([1-9]\d{0,2})$/.exec(item);
    const cover = preview ? story.pendingComicCover ?? story.comicCover : story.comicCover;
    const thumbnail = preview ? story.pendingComicCoverThumbnail ?? story.comicCoverThumbnail : story.comicCoverThumbnail;
    let image = item === "cover" ? (query.get("size") === "320" ? thumbnail ?? cover : cover) : undefined;
    if (pair) {
      const number = chapterPathNumber.safeParse(pair[1]);
      if (!number.success) return missing();
      const chapter = await chapters(db).findOne({ storyId: _id, chapterNumber: number.data,
        ...(preview ? {} : { publicationStatus: "published" }) });
      if (!chapter || (record.chapterIds && (!chapter.externalId || !record.chapterIds.includes(chapter.externalId)))) return missing();
      image = (preview ? chapter.pendingComic ?? chapter.comic : chapter.comic)?.pages[Number(pair[2]) - 1];
    }
    if (!image) return missing();
    const handle = await open(blobPath(image.sha256)).catch(() => null);
    if (!handle) return missing();
    const stat = await handle.stat().catch(() => null);
    if (!stat?.isFile() || stat.size !== image.sizeBytes) { await handle.close(); return missing(); }
    const headers = { ...noStore, "Content-Type": image.mime, "Content-Length": String(image.sizeBytes) };
    if (request.method === "HEAD") { await handle.close(); return new Response(null, { headers }); }
    const stream = handle.readableWebStream({ autoClose: true }) as unknown as ReadableStream<Uint8Array>;
    return new Response(stream, { headers });
  } catch (error) {
    if (error instanceof ImportError) return missing();
    return new Response(null, { status: 503, headers: noStore });
  }
}
export { serve as GET, serve as HEAD };
