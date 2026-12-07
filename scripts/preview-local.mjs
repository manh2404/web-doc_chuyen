import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const server = spawn(process.execPath, [
  require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "3001",
], {
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: "production", DUAWEB_LOCAL_STORY_PREVIEW: "1" },
});
server.on("error", () => {
  console.error("Không khởi chạy được bản xem cục bộ.");
  process.exitCode = 1;
});
server.on("exit", (code) => { process.exitCode = code ?? 1; });
