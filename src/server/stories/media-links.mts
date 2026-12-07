import { ObjectId, type Db } from "mongodb";
import { getAsset, stageMedia, syncMedia, type MediaRef } from "../media/client.ts";
import { StoryError } from "./http.mts";
import type { Chapter, Staff, Story } from "./schema.mts";
import { getMongoDb } from "../db/mongodb.mts";

export function storyRefs(story: Pick<Story, "cover" | "illustrations" | "publicationStatus">, id: string): MediaRef[] {
  const make = (assetId: string, field: string): MediaRef => ({
    assetId, ownerType: "story", ownerId: id, key: "story:" + id + ":" + field,
    kind: "image", published: story.publicationStatus === "published",
  });
  const cover = story.cover?.assetId;
  return [...(cover ? [make(cover, "cover")] : []),
    ...[...new Set(story.illustrations?.map(({ assetId }) => assetId))].map((assetId) => make(assetId, "illustration"))];
}

export function chapterRefs(chapter: Pick<Chapter, "audioAssetId" | "publicationStatus">, id: string, publicStory: boolean): MediaRef[] {
  return chapter.audioAssetId ? [{ assetId: chapter.audioAssetId, ownerId: id, ownerType: "chapter",
    kind: "audio", key: "chapter:" + id + ":audio", published: publicStory && chapter.publicationStatus === "published" }] : [];
}

export async function stageChapterAudio(actor: Staff, desired: MediaRef[], previous: MediaRef[]) {
  const ref = desired[0];
  if (!ref) return null;
  if (previous.some((entry) => entry.assetId === ref.assetId)) return undefined;
  await stageMedia(desired, previous, actor.role === "editor" ? actor.id : undefined);
  const asset = await getAsset(ref.assetId);
  if (!(asset.durationSeconds && asset.durationSeconds > 0)) throw new StoryError(400, "Audio chưa có thời lượng hợp lệ.");
  return asset.durationSeconds;
}

export async function syncStoryChapters(db: Db, storyId: string, published: boolean) {
  for await (const chapter of db.collection<Chapter>("chapters").find({ storyId: new ObjectId(storyId), audioAssetId: { $type: "string" } })) {
    await syncMedia(chapterRefs(chapter, chapter._id.toHexString(), published));
  }
}

export async function assignedMedia(actorId: string, assetId: string, kind: MediaRef["kind"]) {
  const db = await getMongoDb();
  const stories = db.collection<Story>("stories");
  if (kind === "image") {
    return Boolean(await stories.findOne({ editorUserIds: actorId,
      $or: [{ coverAssetId: assetId }, { "illustrations.assetId": assetId }] }, { projection: { _id: 1 } }));
  }
  const assigned = await stories.find({ editorUserIds: actorId }, { projection: { _id: 1 } }).toArray();
  return Boolean(await db.collection<Chapter>("chapters").findOne({
    storyId: { $in: assigned.map(({ _id }) => _id) }, audioAssetId: assetId,
  }, { projection: { _id: 1 } }));
}
