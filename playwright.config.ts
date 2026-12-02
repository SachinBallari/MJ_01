import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const channel =
  process.platform === "win32" &&
  existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe")
    ? "chrome"
    : undefined;
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://localhost:3100",
    channel,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next start -p 3100 -H localhost",
    url: "http://localhost:3100",
    timeout: 90000,
    reuseExistingServer: false,
  },
});
