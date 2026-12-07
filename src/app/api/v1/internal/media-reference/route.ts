import { ObjectId } from "mongodb";
import { getMongoDb } from "@/server/db/mongodb.mts";
import { internalMediaRequest } from "@/server/media/client";
import { objectId, type Chapter, type Story } from "@/server/stories/schema.mts";

export async function GET(request: Request) {
  try {
    if (!internalMediaRequest(request)) return new Response(null, { status: 401 });
    const query = new URL(request.url).searchParams;
    const owner = objectId.safeParse(query.get("ownerId")).data;
    const asset = objectId.safeParse(query.get("assetId")).data;
    const type = query.get("ownerType");
    const key = query.get("key");
    if (!owner || !asset) return new Response(null, { status: 400 });
    const db = await getMongoDb();
    let attached = false;
    let published = false;
    if (type === "story" && ["cover", "illustration"].some((slot) => key === "story:" + owner + ":" + slot)) {
      const story = await db.collection<Story>("stories").findOne({ _id: new ObjectId(owner) });
      attached = (key?.endsWith(":cover") ? story?.cover?.assetId === asset
        : story?.illustrations?.some((value) => value.assetId === asset)) ?? false;
      published = attached && story?.publicationStatus === "published";
    } else if (type === "chapter" && key === "chapter:" + owner + ":audio") {
      const chapter = await db.collection<Chapter>("chapters").findOne({ _id: new ObjectId(owner), audioAssetId: asset });
      attached = Boolean(chapter);
      const story = chapter && await db.collection<Story>("stories").findOne({ _id: chapter.storyId, publicationStatus: "published" });
      published = Boolean(story && chapter?.publicationStatus === "published");
    } else return new Response(null, { status: 400 });
    return Response.json({ attached, published }, { headers: { "Cache-Control": "no-store" } });
  } catch { return new Response(null, { status: 503 }); }
}
