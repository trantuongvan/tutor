import { tmpdir } from "node:os";
import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "@playwright/test";
const localChrome = process.platform === "win32" && existsSync(
  path.join(process.env.ProgramFiles || "C:/Program Files", "Google/Chrome/Application/chrome.exe"),
);
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5186",
    channel: process.env.BROWSER_CHANNEL || (localChrome ? "chrome" : undefined),
  },
  webServer: {
    command: "node server/main.js",
    url: "http://127.0.0.1:5186/api/session",
    reuseExistingServer: false,
    env: {
      PORT: "5186",
      TURSO_DATABASE_URL: "",
      VERCEL: "",
      RESEND_API_KEY: "",
      DATABASE_PATH: ":memory:",
      DEMO_MODE: "1",
      MAILBOX_DIR: path.join(tmpdir(), "tutorconnect-playwright"),
    },
  },
});
