import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

// the admin app sits beside this repository (or one level further up from a git worktree)
const ADMIN_DIR = process.env.E2E_ADMIN_DIR ?? ["../cinx-fe-admin", "../../cinx-fe-admin"].find(existsSync) ?? "../cinx-fe-admin";
// both apps are pinned to the local gateway: the admin app's built-in default is production
const app = (port: number, cwd: string) => ({
  command: `node node_modules/vite/bin/vite.js --port ${port} --strictPort`,
  cwd,
  url: `http://localhost:${port}`,
  env: { VITE_API_URL: "http://localhost:9090" },
  reuseExistingServer: false,
  timeout: 120_000,
});

/**
 * System (E2E) tests for the thesis test suite: a real browser against the local docker stack and its seed data.
 * Never point E2E_WEB / E2E_API at production.
 * Run `pnpm e2e:system:full` (stack, data and tests), or `pnpm e2e:system` on a stack already reset.
 */
export default defineConfig({
  testDir: "e2e/system",
  webServer: [app(5176, "."), app(5177, ADMIN_DIR)],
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
