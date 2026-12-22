import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.FLOW_PORT ?? 5175);

/**
 * UI-flow tests: the real app in a real browser, with every `/api/v1` request answered by the test
 * (`e2e/flow/support.ts`). No backend, no fixtures: a test says which request it expects and what comes back.
 * Run: `pnpm e2e:flow`.
 */
export default defineConfig({
  testDir: "e2e/flow",
  outputDir: "e2e/.out/flow/results",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  // 8 workers (the default here) starve the single Vite server: tests time out and the suite is slower than with 4
  workers: 4,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "e2e/.out/flow/report.json" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    viewport: { width: 1440, height: 900 },
    // the machine's own Edge: no browser download needed
    channel: process.env.E2E_CHANNEL ?? "msedge",
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } }, grepInvert: /@phone/ },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, grep: /@phone/ },
  ],
  webServer: {
    command: `pnpm exec vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { VITE_API_URL: "http://api.flow.test" },
  },
});
