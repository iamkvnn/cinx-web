import { expect, test } from "@playwright/test";
import { ADVISORY_KINDS } from "../src/dev/gallery/audit";
import { PREVIEW_ROUTES } from "../src/dev/preview/routes";
import { auditPage, focusWalk } from "./support/checks";
import { openPreview, settle } from "./support/preview";

for (const route of PREVIEW_ROUTES) {
  for (const state of route.states) {
    test(`${route.id} · ${state}`, async ({ page, baseURL }, testInfo) => {
      const design = testInfo.project.metadata.design === true;
      const findings = await openPreview(page, baseURL!, route, state);

      // the audit sweeps the page, which also loads lazy images before the screenshot
      for (const issue of await auditPage(page)) (findings[issue.kind] ??= []).push(issue.detail);
      await page.evaluate(() => window.scrollTo(0, 0));
      await settle(page);
      if (design || Object.values(findings).some((list) => list.length)) {
        const shot = await page.screenshot({ fullPage: design, animations: "disabled", mask: [page.locator("canvas")] });
        await testInfo.attach("screenshot", { body: shot, contentType: "image/png" });
      }
      if (route.baseline && design) {
        await expect.soft(page).toHaveScreenshot(`${route.id}-${state}.png`, { fullPage: true, mask: [page.locator("canvas")], maxDiffPixelRatio: 0.01 });
      }

      findings.focus = await focusWalk(page);
      await testInfo.attach("findings", { body: JSON.stringify(findings, null, 2), contentType: "application/json" });

      const strict = process.env.UI_CHECK_STRICT === "1";
      const failing = Object.entries(findings).filter(([kind, list]) => list.length && (strict || !ADVISORY_KINDS.has(kind as never)));
      const report = failing.map(([kind, list]) => `${kind} (${list.length}):\n  ${list.join("\n  ")}`).join("\n");
      expect(failing.map(([kind]) => kind), report).toEqual([]);
    });
  }
}
