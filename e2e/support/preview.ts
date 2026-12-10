import type { Page } from "@playwright/test";
import type { PreviewState } from "../../src/dev/fixtures/types";
import type { PreviewRoute } from "../../src/dev/preview/routes";
import { FIXED_NOW } from "./viewports";

/** Problems found while a route loads, keyed by check; an empty list is a pass. */
export type Findings = Record<string, string[]>;

const AVATAR = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#e8e7fb"/></svg>`;

// these console lines are already reported under "fixtures" and "external"
const ECHOED = /^\[preview\] no fixture|ERR_BLOCKED_BY_CLIENT/;

/**
 * Opens a route in preview mode (`src/dev/preview-mode.ts`) at a fixed instant. Nothing may leave the
 * dev server: the avatar service gets a placeholder, anything else is blocked and reported.
 */
export async function openPreview(page: Page, baseURL: string, route: PreviewRoute, state: PreviewState): Promise<Findings> {
  const findings: Findings = { console: [], external: [], redirect: [] };
  const origin = new URL(baseURL).origin;

  await page.clock.setFixedTime(FIXED_NOW);
  await page.addInitScript((name) => {
    window.name = name;
  }, `cinx-preview:${route.persona}:${state}${route.flags ? `:${route.flags}` : ""}`);
  page.on("console", (m) => {
    // the first line names the error; the stack below it is the app's, not the finding
    if (m.type() === "error" && !ECHOED.test(m.text())) findings.console.push(m.text().split("\n")[0]);
  });
  page.on("pageerror", (e) => findings.console.push(`pageerror: ${e.message}`));
  await page.route(
    (url) => url.origin !== origin,
    (r) => {
      const url = r.request().url();
      if (url.startsWith("https://ui-avatars.com/")) return r.fulfill({ contentType: "image/svg+xml", body: AVATAR });
      findings.external.push(`${r.request().method()} ${url}`);
      return r.abort("blockedbyclient");
    },
  );

  await page.goto(route.path);
  await settle(page);
  const landed = new URL(page.url()).pathname;
  // the route may carry a query (?lessonId=, ?view=); only the path says where the page ended
  if (landed !== new URL(route.path, baseURL).pathname) findings.redirect.push(`ended on ${landed}`);
  findings.fixtures = await page.evaluate(() => (window as Window & { __cinxPreview?: { misses: string[] } }).__cinxPreview?.misses ?? []);
  return findings;
}

/** Waits for requests, fonts and effects to finish; a loading state's pending requests never do, so idle is best effort. */
export async function settle(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(600);
}
