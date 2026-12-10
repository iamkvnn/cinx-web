import { defineConfig } from "@playwright/test";

/** One-off: the campus sessions walk against the local stack, without the admin app the full live suite needs. */
export default defineConfig({
  testDir: "e2e/live",
  testMatch: /campus-(sessions|probe)\.spec\.ts/,
  outputDir: "/private/tmp/claude-501/-Users-nolanvu-Src/12f538d2-3850-4bad-aecf-ec8f125a9ad0/scratchpad/pw-campus",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: process.env.E2E_WEB ?? "http://localhost:5176", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", viewport: { width: 1440, height: 900 }, screenshot: "only-on-failure", actionTimeout: 15_000, navigationTimeout: 30_000 },
});
