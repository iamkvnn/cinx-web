import { defineConfig } from "@playwright/test";

/**
 * System (E2E) tests for the thesis test suite: a real browser against the local docker stack and its seed data.
 * Never point E2E_WEB / E2E_API at production. Run: `pnpm e2e:system`.
 */
export default defineConfig({
  testDir: "e2e/system",
  outputDir: "e2e/.out/system/results",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "e2e/.out/system/report.json" }]],
  use: {
    baseURL: process.env.E2E_WEB ?? "http://localhost:5176",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    viewport: { width: 1440, height: 900 },
    // the machine's own Edge: no browser download needed
    channel: process.env.E2E_CHANNEL ?? "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
