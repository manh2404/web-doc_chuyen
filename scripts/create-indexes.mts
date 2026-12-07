import { ensureDevelopmentIndexes } from "../src/server/db/indexes.mts";
import { getMongoDb } from "../src/server/db/mongodb.mts";
import { createStoryIndexes } from "../src/server/stories/indexes.mts";
import { runMongoTask } from "./mongo-task.mts";

await runMongoTask(async () => {
  const db = await getMongoDb();
  await ensureDevelopmentIndexes(db);
  await createStoryIndexes(db);
  console.log(`Đã kiểm tra và tạo index cần thiết trong ${db.databaseName}.`);
});
