import { defineConfig } from "@playwright/test";

/**
 * The live end-to-end suite (claude-dev/2026-11-02-e2e-suite): a real browser against the real local stack and
 * seeded data. `pnpm e2e:live` runs the web and admin journeys; `pnpm e2e:film` runs the filmed journeys (F1–F6)
 * with video and stitches them. The stack must already be up: `e2e/live/global-setup.ts` checks it first.
 */
const WEB = process.env.E2E_WEB ?? "http://localhost:5176";
const ADMIN = process.env.E2E_ADMIN ?? "http://localhost:5175";

export default defineConfig({
  testDir: "e2e/live",
  // every run wipes its outputDir; E2E_OUT keeps parallel runs from deleting each other's traces
  outputDir: `e2e/.out/live/${process.env.E2E_OUT ?? "results"}`,
  globalSetup: "./e2e/live/global-setup.ts",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: Number(process.env.E2E_WORKERS ?? 3),
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "e2e/.out/live/report.json" }], ["html", { outputFolder: "e2e/.out/live/html", open: "never" }]],
  use: {
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    colorScheme: "light",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    { name: "web", testIgnore: [/admin.*\.spec\.ts/, /film\.spec\.ts/], use: { baseURL: WEB } },
    { name: "admin", testMatch: /admin.*\.spec\.ts/, use: { baseURL: ADMIN } },
    {
      name: "film",
      testMatch: /film\.spec\.ts/,
      use: { baseURL: WEB, video: { mode: "on", size: { width: 1440, height: 900 } }, launchOptions: { slowMo: Number(process.env.E2E_SLOWMO ?? 250) } },
    },
  ],
});
