import { z } from "zod";
import { authCollections } from "../src/server/auth/config.mts";
import { ensureProfile, getProfileModel } from "../src/server/accounts/profile.mts";
import { ensureAccountIndexes } from "../src/server/db/indexes.mts";
import { getMongoDb } from "../src/server/db/mongodb.mts";
import { MongoTaskError, runMongoTask } from "./mongo-task.mts";

await runMongoTask(async () => {
  const parsed = z.email().safeParse(process.argv[2]?.trim().toLowerCase());
  if (!parsed.success || process.argv.length !== 3) {
    throw new MongoTaskError("Dùng npm.cmd run admin:bootstrap -- email-da-xac-minh");
  }

  const db = await getMongoDb();
  const user = await db.collection<{ email: string; name: string; emailVerified: boolean }>(
    authCollections.user,
  ).findOne({ email: parsed.data, emailVerified: true });
  if (!user) throw new MongoTaskError("Chưa tìm thấy tài khoản có email đã xác minh.");

  await ensureAccountIndexes(db);
  const authUserId = user._id.toString();
  await ensureProfile(authUserId, user.name);
  const profile = await getProfileModel();
  const at = new Date();
  const result = await profile.updateOne(
    { authUserId, role: { $ne: "admin" } },
    { $set: { role: "admin", adminGrantedAt: at, adminGrantedBy: "bootstrap" } },
  );
  console.log(result.modifiedCount
    ? `Đã cấp quyền admin trong ${db.databaseName} lúc ${at.toISOString()}.`
    : `Tài khoản đã có quyền admin trong ${db.databaseName}.`);
});
