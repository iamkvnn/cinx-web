/** A problem found inside one specimen stage, or on a whole page. */
export interface AuditIssue {
  kind: "overflow" | "spill" | "default-style" | "font" | "unnamed" | "tiny-target" | "contrast" | "squeezed" | "overlap" | "tiny-text" | "covered" | "page-scroll" | "wrap" | "misaligned" | "diacritic-clip" | "clipped";
  detail: string;
  el: Element;
}

const INTERACTIVE = "button, a[href], input, select, textarea, [role=button], [role=tab], [role=switch], [role=menuitem]";

/** Kinds still being tuned on built screens: reported by `ui:check`, failing it only under `UI_CHECK_STRICT=1`. */
export const ADVISORY_KINDS: ReadonlySet<AuditIssue["kind"]> = new Set(["wrap", "misaligned", "diacritic-clip", "clipped"]);

// stacked marks over a capital rise above the cap height and need about 1.3; over a lowercase letter, about 1.15
const STACKED_UPPER = /[ẤẦẨẪẬẮẰẲẴẶẾỀỂỄỆỐỒỔỖỘỚỜỞỠỢ]/;
const STACKED_LOWER = /[ấầẩẫậắằẳẵặếềểễệốồổỗộ]/;

/** Lines a text node actually occupies. */
function lineCount(el: Element) {
  const range = document.createRange();
  const tops = new Set<number>();
  for (const n of el.childNodes) {
    if (n.nodeType !== 3 || !n.textContent?.trim()) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.top));
  }
  return tops.size;
}

// Georgia is the certificate paper's script face, so it is not a stray font
const APP_FONTS = /Plus Jakarta|Be Vietnam|JetBrains|Noto Sans|General Sans|Georgia/i;
// the forms plugin's grey and blue, in both spellings a browser reports them
const PLUGIN_GREY = /rgb\((107, 114, 128|142, 148, 163)\)|oklch\(0\.551 0\.027/;
const PLUGIN_BLUE = /rgb\(37, 99, 235\)|oklch\(0\.546 0\.245/;

const describe = (el: Element) => {
  const text = (el.getAttribute("aria-label") || (el as HTMLElement).innerText || "").trim().replace(/\s+/g, " ").slice(0, 32);
  return el.tagName.toLowerCase() + (text ? ` "${text}"` : "");
};

/** sRGB luminance of a computed colour; null when it is not a plain rgb()/rgba(). */
function luminance(color: string): [number, number] | null {
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b), a];
}

function backgroundLum(el: Element): number | null {
  for (let p: Element | null = el; p; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.backgroundImage !== "none") return null;
    const l = luminance(cs.backgroundColor);
    if (l && l[1] >= 0.99) return l[0];
  }
  return 1;
}

/** True when a scroller or clipper between the element and the stage contains it by design (carousels, marquees). */
function clippedInside(el: Element, stage: Element) {
  for (let p = el.parentElement; p && p !== stage; p = p.parentElement) {
    if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true;
  }
  return false;
}

/**
 * Scans one stage for overflow, spill, browser-default styling, missing names, small targets and low contrast.
 * @param box the frame spill is measured against; the stage's own box unless a page passes the viewport.
 */
export function auditStage(stage: HTMLElement, box: Pick<DOMRect, "left" | "right"> = stage.getBoundingClientRect()): AuditIssue[] {
  const issues: AuditIssue[] = [];
  for (const el of stage.querySelectorAll<HTMLElement>("*")) {
    const r = el.getBoundingClientRect();
    // a 1px box is the visually-hidden pattern (sr-only, also behind a breakpoint prefix)
    if (!r.width || !r.height || (r.width <= 1 && r.height <= 1)) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || el.closest("[data-audit-skip], .sr-only")) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());

    if (hasText && el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== "visible" && cs.textOverflow !== "ellipsis")
      issues.push({ kind: "overflow", detail: `${describe(el)} cắt chữ (${el.scrollWidth}>${el.clientWidth}px)`, el });
    if (cs.position !== "fixed" && (r.right > box.right + 1 || r.left < box.left - 1) && !el.closest(".sr-only") && !clippedInside(el, stage))
      issues.push({ kind: "spill", detail: `${describe(el)} tràn khỏi khung ${Math.round(Math.max(r.right - box.right, box.left - r.left))}px`, el });

    const interactive = el.matches(INTERACTIVE);
    // a control a non-scrolling ancestor cuts in part: it is there, but not all of it can be seen or hit
    if (interactive) {
      for (let p = el.parentElement; p && p !== stage; p = p.parentElement) {
        const pcs = getComputedStyle(p);
        // inside a scroller, a row half out of view is just scrolled; only a fixed frame that cuts a control counts
        if (/(auto|scroll)/.test(pcs.overflowX + pcs.overflowY)) break;
        if (!/(hidden|clip)/.test(pcs.overflowX + pcs.overflowY)) continue;
        const c = p.getBoundingClientRect();
        const w = Math.min(r.right, c.right) - Math.max(r.left, c.left);
        const h = Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top);
        const seen = Math.max(0, w) * Math.max(0, h);
        if (seen > 0 && seen < r.width * r.height * 0.8) issues.push({ kind: "clipped", detail: `${describe(el)} bị khung cha cắt, còn thấy ${Math.round((seen / (r.width * r.height)) * 100)}%`, el });
        break;
      }
    }
    if (interactive) {
      if (/outset|inset/.test(cs.borderTopStyle) || (el.tagName === "BUTTON" && cs.backgroundColor === "rgb(239, 239, 239)"))
        issues.push({ kind: "default-style", detail: `${describe(el)} còn style mặc định của trình duyệt`, el });
      const name = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || (el as HTMLInputElement).placeholder || el.getAttribute("aria-labelledby") || "").trim();
      const labelled = "labels" in el && (el as HTMLInputElement).labels !== null && (el as HTMLInputElement).labels!.length > 0;
      if (!name && !labelled && !(el instanceof HTMLInputElement && el.type === "hidden"))
        issues.push({ kind: "unnamed", detail: `${el.tagName.toLowerCase()} không có tên cho trình đọc màn hình`, el });
      // a checkbox or radio is hit through its label, so the label's box is the target
      const hit = el instanceof HTMLInputElement && el.closest("label") ? el.closest("label")!.getBoundingClientRect() : r;
      const visuallyHidden = r.width <= 1 && r.height <= 1;
      if ((hit.width < 24 || hit.height < 24) && cs.display !== "inline" && !visuallyHidden)
        issues.push({ kind: "tiny-target", detail: `${describe(el)} vùng chạm ${Math.round(hit.width)}×${Math.round(hit.height)}`, el });
    }
    if ((hasText || interactive) && !APP_FONTS.test(cs.fontFamily))
      issues.push({ kind: "font", detail: `${describe(el)} dùng font ${cs.fontFamily.split(",")[0]}`, el });
    // @tailwindcss/forms gives every bare text field a grey 1px border and a blue focus ring
    if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) && !["checkbox", "radio", "range", "file", "hidden", "color"].includes((el as HTMLInputElement).type ?? "")) {
      if (PLUGIN_GREY.test(cs.borderTopColor) && parseFloat(cs.borderTopWidth) >= 1)
        issues.push({ kind: "default-style", detail: `${describe(el)} còn viền xám mặc định của plugin forms (thêm border-0 hoặc border riêng)`, el });
      el.focus({ preventScroll: true });
      const focused = getComputedStyle(el);
      if (PLUGIN_BLUE.test(focused.boxShadow) || (parseFloat(focused.borderTopWidth) >= 1 && PLUGIN_BLUE.test(focused.borderTopColor)))
        issues.push({ kind: "default-style", detail: `${describe(el)} hiện vòng focus xanh mặc định của plugin forms`, el });
      el.blur();
    }
    // other controls that still draw with the browser's own widget
    if (el instanceof HTMLSelectElement && !el.multiple && cs.appearance !== "none")
      issues.push({ kind: "default-style", detail: `select còn mũi tên/giao diện gốc của trình duyệt (appearance: ${cs.appearance})`, el });
    if (el instanceof HTMLInputElement && ["date", "time", "datetime-local", "month", "week", "number"].includes(el.type) && cs.appearance !== "none" && cs.backgroundImage === "none")
      issues.push({ kind: "default-style", detail: `ô ${el.type} dùng widget gốc của trình duyệt`, el });
    if (el.tagName === "SUMMARY" && cs.display === "list-item")
      issues.push({ kind: "default-style", detail: "summary còn tam giác mở/đóng mặc định", el });
    if (el instanceof HTMLProgressElement || el.tagName === "METER")
      issues.push({ kind: "default-style", detail: `${el.tagName.toLowerCase()} dùng thanh gốc của trình duyệt`, el });
    if (el instanceof HTMLButtonElement && cs.backgroundColor === "rgb(239, 239, 239)")
      issues.push({ kind: "default-style", detail: `${describe(el)} có nền xám mặc định của nút`, el });
    if (el instanceof HTMLAnchorElement && el.href && cs.color === "rgb(0, 0, 238)")
      issues.push({ kind: "default-style", detail: `${describe(el)} có màu xanh link mặc định`, el });
    // text that runs past the right edge of its own box (nowrap or an unbroken word without truncation)
    if (hasText && cs.overflowX === "visible" && cs.display !== "inline" && cs.textOverflow !== "ellipsis") {
      const range = document.createRange();
      let right = -Infinity;
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent?.trim()) continue;
        range.selectNodeContents(n);
        right = Math.max(right, range.getBoundingClientRect().right);
      }
      const inner = r.right - parseFloat(cs.paddingRight || "0");
      if (right > inner + 2) issues.push({ kind: "overflow", detail: `${describe(el)} chữ tràn khỏi hộp ${Math.round(right - inner)}px`, el });
    }
    // text squeezed into a sliver wraps one word or letter per line
    const text = (el.textContent ?? "").trim();
    const lineH = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    if (hasText && text.length >= 10 && r.width < 70 && r.height > lineH * 4 && cs.display !== "inline")
      issues.push({ kind: "squeezed", detail: `${describe(el)} bị bóp ${Math.round(r.width)}px, chữ xuống ${Math.round(r.height / lineH)} dòng`, el });
    // a short label (button, tab, chip, header cell) broken onto a second line reads as a layout bug
    if (hasText && text.length <= 28 && text.split(/\s+/).length <= 4 && cs.whiteSpace !== "pre-wrap" && (el.closest(INTERACTIVE) || el.matches("th, label, dt, [class*=chip], [class*=badge]")) && lineCount(el) > 1)
      issues.push({ kind: "wrap", detail: `${describe(el)} xuống ${lineCount(el)} dòng`, el });
    // a clipping box with a tight line height cuts the marks above "Ễ, Ặ"
    const ratio = lineH / parseFloat(cs.fontSize);
    const clips = cs.overflowY !== "visible" || cs.webkitLineClamp !== "none";
    if (hasText && clips && ((STACKED_UPPER.test(text) && ratio < 1.3) || (STACKED_LOWER.test(text) && ratio < 1.15)))
      issues.push({ kind: "diacritic-clip", detail: `${describe(el)} line-height ${ratio.toFixed(2)} cắt dấu chồng`, el });
    if (hasText && parseFloat(cs.fontSize) < 10.5 && cs.textTransform !== "uppercase")
      issues.push({ kind: "tiny-text", detail: `${describe(el)} chữ ${cs.fontSize}`, el });
    // an input whose value is wider than its box shows a clipped value
    if ((el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && el.scrollWidth > el.clientWidth + 1 && !["checkbox", "radio", "range", "file", "hidden"].includes((el as HTMLInputElement).type))
      issues.push({ kind: "overflow", detail: `${describe(el)} giá trị bị cắt (${el.scrollWidth}>${el.clientWidth}px)`, el });
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio") && cs.appearance !== "none" && cs.accentColor === "auto")
      issues.push({ kind: "default-style", detail: `${el.type} dùng giao diện gốc của trình duyệt (chưa có accent-color)`, el });
    if (hasText) {
      const fg = luminance(cs.color);
      const bg = backgroundLum(el);
      if (fg && bg !== null && fg[1] >= 0.99) {
        const ratio = (Math.max(fg[0], bg) + 0.05) / (Math.min(fg[0], bg) + 0.05);
        const size = parseFloat(cs.fontSize);
        const need = size >= 24 || (+cs.fontWeight >= 700 && size >= 18.66) ? 3 : 4.5;
        // a ratio near 1 means the real backdrop is an image or gradient this check cannot read
        if (ratio < need && ratio > 1.3 && !el.closest("[disabled],[aria-disabled=true]"))
          issues.push({ kind: "contrast", detail: `${describe(el)} tương phản ${ratio.toFixed(2)}:1`, el });
      }
    }
  }
  issues.push(...findOverlaps(stage), ...findMisaligned(stage));
  return issues;
}

/**
 * A whole page (the Playwright check in `e2e/`): the stage audit against the viewport, a horizontal page
 * scroll, and controls hidden under another layer at any scroll position (a FAB or sticky bar on a button).
 */
export function auditPage(): AuditIssue[] {
  const root = document.documentElement;
  const issues = auditStage(document.body, { left: 0, right: root.clientWidth });
  if (root.scrollWidth > root.clientWidth + 1)
    issues.push({ kind: "page-scroll", detail: `trang cuộn ngang ${root.scrollWidth - root.clientWidth}px`, el: root });
  issues.push(...findCovered());
  return issues;
}

/** The box of an element its clipping ancestors (and the viewport, unless told not to) leave visible, or null. */
function clippedBox(el: Element, viewport = true) {
  const r = el.getBoundingClientRect();
  let { left, top, right, bottom } = r;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
    const c = p.getBoundingClientRect();
    left = Math.max(left, c.left);
    top = Math.max(top, c.top);
    right = Math.min(right, c.right);
    bottom = Math.min(bottom, c.bottom);
  }
  if (viewport) {
    left = Math.max(left, 0);
    top = Math.max(top, 0);
    right = Math.min(right, document.documentElement.clientWidth);
    bottom = Math.min(bottom, window.innerHeight);
  }
  return right - left > 2 && bottom - top > 2 ? { left, top, right, bottom } : null;
}

/** The centre of what its clipping ancestors and the viewport leave visible of an element, or null. */
function visibleRect(el: Element) {
  const b = clippedBox(el);
  return b ? { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 } : null;
}

/**
 * Sweeps the page one screen at a time and asks which element a click at each control's centre would reach.
 * A control counts as covered only when it is covered at every position where it shows: content passing
 * under a sticky header is normal, a FAB parked on the last button of the page is not.
 */
function findCovered(): AuditIssue[] {
  const seen = new Map<Element, { shown: number; covered: number; by: string; y: number }>();
  const start = window.scrollY;
  const step = Math.max(200, Math.round(window.innerHeight * 0.8));
  const end = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  for (let y = 0; ; y = Math.min(y + step, end)) {
    window.scrollTo(0, y);
    for (const el of document.querySelectorAll<HTMLElement>(INTERACTIVE)) {
      // the page behind an open modal is hidden from assistive tech and unreachable: not "covered"
      if (el.closest("[data-audit-skip], .sr-only, [aria-hidden='true'], [inert]")) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.pointerEvents === "none" || +cs.opacity === 0) continue;
      const point = visibleRect(el);
      if (!point) continue;
      const entry = seen.get(el) ?? { shown: 0, covered: 0, by: "", y: 0 };
      entry.shown++;
      const hit = document.elementFromPoint(point.x, point.y);
      // a deliberate overlay (data-audit-overlay, e.g. the floating assistant) covers by design
      if (hit && !el.contains(hit) && !hit.contains(el) && !hit.closest("[data-audit-overlay]")) Object.assign(entry, { covered: entry.covered + 1, by: describe(hit), y });
      seen.set(el, entry);
    }
    if (y >= end) break;
  }
  // a control the sweep only met under a sticky header or a bar is fine if it can be scrolled clear of it
  const stillCovered = (el: Element) => {
    el.scrollIntoView({ block: "center", inline: "nearest" });
    const point = visibleRect(el);
    const hit = point && document.elementFromPoint(point.x, point.y);
    return Boolean(hit && !el.contains(hit) && !hit.contains(el));
  };
  const covered = [...seen.entries()].filter(([el, e]) => e.covered === e.shown && stillCovered(el));
  window.scrollTo(0, start);
  return covered.map(([el, e]) => ({ kind: "covered" as const, detail: `${describe(el)} bị ${e.by} che (cuộn ${e.y}px)`, el }));
}

/** The nearest fixed or sticky box an element belongs to: a layer the page's content scrolls under. */
function layerOf(el: Element, cache: Map<Element, Element | null>): Element | null {
  if (cache.has(el)) return cache.get(el)!;
  const position = getComputedStyle(el).position;
  const layer = position === "fixed" || position === "sticky" ? el : el.parentElement && el.parentElement !== document.body ? layerOf(el.parentElement, cache) : null;
  cache.set(el, layer);
  return layer;
}

/** True when a scrolling or clipping ancestor hides the element entirely (a list row scrolled out of its panel). */
function scrolledAway(el: Element) {
  const r = el.getBoundingClientRect();
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
    const c = p.getBoundingClientRect();
    if (r.bottom <= c.top || r.top >= c.bottom || r.right <= c.left || r.left >= c.right) return true;
  }
  return false;
}

/**
 * Text or controls whose boxes cover each other (neither contains the other) read as one broken blob. Content
 * passing under a fixed or sticky bar is not one: a pair counts only when both sit in the same layer.
 */
function findOverlaps(stage: HTMLElement): AuditIssue[] {
  const found: AuditIssue[] = [];
  const layers = new Map<Element, Element | null>();
  const items = [...stage.querySelectorAll<HTMLElement>("*")].filter((el) => {
    if (el.closest("[data-audit-skip], .sr-only, svg")) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0 || cs.pointerEvents === "none") return false;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
    // an inline run that wraps (code or emphasis inside a sentence) has a box spanning both lines, over its neighbours
    if (cs.display === "inline" && el.getClientRects().length > 1) return false;
    return (own || el.matches("button, a[href], input, select, textarea")) && !scrolledAway(el);
  });
  for (let i = 0; i < items.length && found.length < 12; i++) {
    const a = items[i];
    // what is visible, after scrolling panels and clipping frames have cut the box
    const ra = clippedBox(a, false);
    if (!ra) continue;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (a.contains(b) || b.contains(a) || layerOf(a, layers) !== layerOf(b, layers)) continue;
      const rb = clippedBox(b, false);
      if (!rb) continue;
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w <= 2 || h <= 2) continue;
      const smaller = Math.min((ra.right - ra.left) * (ra.bottom - ra.top), (rb.right - rb.left) * (rb.bottom - rb.top));
      if ((w * h) / smaller < 0.3) continue;
      const label = (el: Element) => ((el as HTMLElement).innerText || el.getAttribute("aria-label") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 24);
      found.push({ kind: "overlap", detail: `"${label(a)}" đè lên "${label(b)}" (${Math.round(w)}×${Math.round(h)}px)`, el: a });
      break;
    }
  }
  return found;
}

/**
 * A vertical stack whose children's left edges almost line up (1–3px apart) reads as a mistake; a larger offset
 * is an indent by design. Rows are skipped: their children differ in left edge by construction.
 */
function findMisaligned(stage: HTMLElement): AuditIssue[] {
  const found: AuditIssue[] = [];
  for (const parent of stage.querySelectorAll<HTMLElement>("*")) {
    if (found.length >= 12) break;
    const cs = getComputedStyle(parent);
    const column = (cs.display.includes("flex") && cs.flexDirection.startsWith("column")) || cs.display === "block";
    if (!column || parent.closest("[data-audit-skip], svg")) continue;
    const kids = [...parent.children].filter((k) => {
      const r = k.getBoundingClientRect();
      const kcs = getComputedStyle(k);
      return r.width > 40 && r.height > 8 && kcs.position !== "absolute" && kcs.position !== "fixed" && kcs.display !== "inline";
    });
    if (kids.length < 3) continue;
    const lefts = kids.map((k) => Math.round(k.getBoundingClientRect().left));
    const counts = new Map<number, number>();
    for (const l of lefts) counts.set(l, (counts.get(l) ?? 0) + 1);
    const mode = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    kids.forEach((k, i) => {
      const off = Math.abs(lefts[i] - mode);
      if (off >= 1 && off <= 3) found.push({ kind: "misaligned", detail: `${describe(k)} lệch mép trái ${off}px so với các phần tử cùng cột`, el: k });
    });
  }
  return found.slice(0, 12);
}
