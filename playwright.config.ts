import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.e2e.ts",
  webServer: {
    command: "bun src/server.ts",
    env: { PORT: "4173" },
    url: baseURL,
  },
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL || "chrome" },
});
