import { developmentCollection, ensureDevelopmentIndexes } from "../src/server/db/indexes.mts";
import { getMongoDb } from "../src/server/db/mongodb.mts";
import { MongoTaskError, runMongoTask } from "./mongo-task.mts";

const samples = [
  { slug: "dev-buoc-2-du-ky", name: "Mẫu development · Du ký" },
  { slug: "dev-buoc-2-doi-thuong", name: "Mẫu development · Đời thường" },
];

await runMongoTask(async () => {
  if ((process.env.NODE_ENV ?? "development") !== "development") {
    throw new MongoTaskError("Script seed dành cho môi trường development.");
  }

  const db = await getMongoDb();
  await ensureDevelopmentIndexes(db);
  const now = new Date();
  const result = await db.collection(developmentCollection).bulkWrite(samples.map((sample) => ({
    updateOne: {
      filter: { slug: sample.slug },
      update: { $setOnInsert: { ...sample, isDevelopmentSeed: true, createdAt: now, updatedAt: now } },
      upsert: true,
    },
  })));
  console.log(`${db.databaseName}.${developmentCollection} đã thêm ${result.upsertedCount} bản ghi mẫu.`);
});
