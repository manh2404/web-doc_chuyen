import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 240_000,
  workers: 1,
  expect: { timeout: 15_000 },
  outputDir: process.env.DUAWEB_E2E_OUTPUT || "test-results",
  use: {
    baseURL: "http://localhost:3001",
    channel: "msedge",
    actionTimeout: 20_000,
    trace: "off",
  },
});
