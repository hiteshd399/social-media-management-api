import "dotenv/config";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  use: { baseURL: "http://127.0.0.1:8888", headless: true },
  webServer: {
    command: "npm start",
    url: "http://127.0.0.1:8888/api/health",
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
