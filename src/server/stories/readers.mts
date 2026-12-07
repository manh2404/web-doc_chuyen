import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { MongoServerError, type ObjectId } from "mongodb";
import { AccountError, requireAccount } from "../accounts/api.mts";
import { readAuthConfig } from "../auth/config.mts";
import { getMongoDb } from "../db/mongodb.mts";
import { publicStory } from "./catalog.mts";
import { StoryError } from "./http.mts";
import { rankingDay } from "./ranking-period.mts";
import type { Chapter } from "./schema.mts";

const cookieName = "hien_reader";
const validVisitor = /^[a-f0-9-]{36}$/;

export async function recordChapterRead(headers: Headers, slug: string, number: number) {
  const db = await getMongoDb();
  const story = await publicStory(db, slug);
  const chapter = story && await db.collection<Chapter>("chapters").findOne({
    storyId: story._id, chapterNumber: number, publicationStatus: "published",
  }, { projection: { _id: 1 } });
  if (!story || !chapter) throw new StoryError(404, "Không tìm thấy chương công khai.");

  const config = readAuthConfig();
  const cookies = (headers.get("cookie") ?? "").split(";").map((part) => part.trim());
  const sign = (value: string) => createHmac("sha256", config.BETTER_AUTH_SECRET).update(value).digest("hex");
  let identity = "";
  let cookie: string | undefined;
  if (cookies.some((part) => /^(?:__Secure-)?story\.session_token=/.test(part))) {
    const account = await requireAccount(headers).catch((error: unknown) => {
      if (error instanceof AccountError && error.status === 401) return null;
      throw error;
    });
    if (account) identity = "member:" + account.user.id;
  }
  if (!identity) {
    const value = cookies.find((part) => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1) ?? "";
    const [candidate, mac] = value.split(".");
    const valid = validVisitor.test(candidate) && /^[a-f0-9]{64}$/.test(mac ?? "") &&
      timingSafeEqual(Buffer.from(mac, "hex"), Buffer.from(sign("visitor:" + candidate), "hex"));
    const visitor = valid ? candidate : randomUUID();
    identity = "guest:" + visitor;
    if (!valid) {
      const secure = config.origin.startsWith("https://") ? "; Secure" : "";
      cookie = cookieName + "=" + visitor + "." + sign("visitor:" + visitor) +
        "; Path=/api/v1; HttpOnly; SameSite=Lax; Max-Age=31536000" + secure;
    }
  }
  const now = new Date();
  const day = rankingDay("day", now.getTime())!;
  const key = sign("read:" + day + ":" + story._id.toHexString() + ":" + identity);
  const collection = db.collection<{ _id: string; day: string; storyId: ObjectId; createdAt: Date }>("story_readers");
  const updated = await collection.updateOne({ _id: key }, { $setOnInsert: { day, storyId: story._id, createdAt: now } }, { upsert: true })
    .catch((error: unknown) => {
      if (error instanceof MongoServerError && error.code === 11000) return null;
      throw error;
    });
  return { counted: Boolean(updated?.upsertedCount), cookie };
}
