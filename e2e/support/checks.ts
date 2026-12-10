import type { Page } from "@playwright/test";

type Issue = { kind: string; detail: string };

/** Runs `auditPage` from the gallery's audit, loaded as a module from the dev server. */
export async function auditPage(page: Page): Promise<Issue[]> {
  await page.addScriptTag({
    type: "module",
    content: `import { auditPage } from "/src/dev/gallery/audit.ts"; window.__cinxAudit = auditPage;`,
  });
  await page.waitForFunction(() => "__cinxAudit" in window);
  return page.evaluate(() => {
    const run = (window as unknown as { __cinxAudit: () => Issue[] }).__cinxAudit;
    return run().map(({ kind, detail }) => ({ kind, detail }));
  });
}

/**
 * Presses Tab up to `stops` times from the top of the page. Each stop must be visible, uncovered and
 * show a focus style: something on it or its parent has to differ from its unfocused look.
 */
export async function focusWalk(page: Page, stops = 40): Promise<string[]> {
  // a transition would make the focused and unfocused styles read the same at the instant they are compared
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  // the audit leaves the browser's Tab starting point wherever it last focused; a throwaway anchor resets it to the top
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    window.scrollTo(0, 0);
    const anchor = document.createElement("span");
    anchor.tabIndex = -1;
    document.body.prepend(anchor);
    anchor.focus({ preventScroll: true });
    anchor.remove();
  });
  const problems: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < stops; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate((n) => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body || el.tagName === "IFRAME") return null;
      el.dataset.focusStop ??= String(n);
      const text = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || "").trim().replace(/\s+/g, " ").slice(0, 32);
      const label = `${el.tagName.toLowerCase()}${text ? ` "${text}"` : ""}`;
      const found: string[] = [];
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return { id: el.dataset.focusStop, found: [`${label}: focus lands on an invisible element`] };
      if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) found.push(`${label}: focused but off-screen`);
      // a [data-audit-skip] control is one the operator accepted as misread here (e.g. pointer-events-none range inputs)
      else if (!el.closest("[data-audit-skip]")) {
        const hit = document.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1), Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1));
        if (hit && !el.contains(hit) && !hit.contains(el) && !hit.closest("[data-audit-overlay]")) found.push(`${label}: focused but covered by ${hit.tagName.toLowerCase()}`);
      }
      const look = (node: Element | null) => {
        if (!node) return "";
        const cs = getComputedStyle(node);
        return [cs.outlineStyle, cs.outlineWidth, cs.outlineColor, cs.boxShadow, cs.backgroundColor, cs.borderColor, cs.color, cs.textDecorationLine].join("|");
      };
      const focused = look(el) + look(el.parentElement);
      el.blur();
      const plain = look(el) + look(el.parentElement);
      el.focus({ preventScroll: true });
      if (focused === plain) found.push(`${label}: no visible focus style`);
      return { id: el.dataset.focusStop, found };
    }, i);
    if (!stop || seen.has(stop.id!)) break;
    seen.add(stop.id!);
    problems.push(...stop.found);
  }
  return problems;
}
