import { readMongoTopology } from "../src/server/db/mongodb.mts";
import { runMongoTask } from "./mongo-task.mts";

await runMongoTask(async () => {
  const result = await readMongoTopology();
  console.log(`MongoDB ping OK · database ${result.database}`);
  console.log(`Topology ${result.topology}`);

  if (result.topology === "standalone") {
    console.log("Standalone không hỗ trợ transaction nhiều tài liệu.");
  } else if (result.topology !== "chưa xác định" && result.hasSessions) {
    console.log("Topology có session. Cần thử transaction trước khi triển khai đặt hàng.");
  } else {
    console.log("Chưa xác nhận được khả năng chạy transaction.");
  }
});
