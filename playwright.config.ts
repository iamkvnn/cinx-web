import { defineConfig } from "@playwright/test";
import { VIEWPORTS } from "./e2e/support/viewports";

const PORT = 5174;

/**
 * The UI round's check: every route in `src/dev/preview/routes.ts`, in preview mode (fixtures, fake
 * user), at nine widths. `pnpm ui:check` runs all of them, `pnpm ui:shots` the four design widths.
 * UI_CHECK_OUT picks where the contact sheet goes (default `e2e/.out/sheet`).
 */
export default defineConfig({
  testDir: "e2e",
  // the system and flow suites have their own configs (playwright.system.config.ts, playwright.flow.config.ts) and never run here
  testIgnore: ["system/**", "flow/**"],
  outputDir: "e2e/.out/results",
  fullyParallel: true,
  timeout: 60_000,
  reporter: [["list"], ["./e2e/contact-sheet.ts"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    colorScheme: "light",
    // the app's reduced-motion rules stop infinite animations, so screenshots hold still
    contextOptions: { reducedMotion: "reduce" },
    // UI_CHECK_SCROLLBARS=1 draws classic scrollbars, as a desktop Chrome with a mouse does; headless hides them
    ...(process.env.UI_CHECK_SCROLLBARS === "1" ? { launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } } : {}),
  },
  projects: VIEWPORTS.map((v) => ({
    name: v.name,
    metadata: { design: v.design },
    use: {
      viewport: { width: v.width, height: v.height },
      deviceScaleFactor: v.scale,
      isMobile: v.mobile,
      hasTouch: v.mobile,
    },
  })),
  webServer: {
    command: "pnpm dev",
    url: `http://localhost:${PORT}`,
    // the dev server is shared with the operator's own session when one is already running
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
