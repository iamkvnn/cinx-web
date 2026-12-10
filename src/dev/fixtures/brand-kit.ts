import type { TemplateLayout } from "@/features/instructor/lesson-ai/style/spec";
import { previewProposal } from "@/shared/config/preview";
import type { BrandKit, BrandTemplate } from "@/shared/api/endpoints/brand-kit-api";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// The instructor's brand kit on /instructor/profile (flow 2026-11-29-ai-lesson-styles, step 6).
// flags: "bk-empty" no kit saved yet, "bk-reading" one template being read, "bk-review" the default kit with the mapping dialog open on the template that needs review.
// The default kit holds a logo, one READY template (five layouts), one NEEDS_REVIEW and one FAILED; adding a template makes a READING one that is read after two polls.

const flag = previewProposal;
const LOGO_LIGHT = "brand-kit/u-instructor/logo/light.png";
const LOGO_DARK = "brand-kit/u-instructor/logo/dark.png";
const SEAL = "brand-kit/u-instructor/templates/t-school/seal.png";

const svg = (body: string) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 96">${body}</svg>`)}`;
const LOGO_URL = svg(`<rect x="8" y="14" width="68" height="68" rx="16" fill="#1E3A5F"/><path d="M26 62V34l22 28V34" stroke="#E8C872" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="92" y="64" font-family="Arial" font-weight="700" font-size="40" fill="#1E3A5F">Nhung Lab</text>`);
const LOGO_DARK_URL = svg(`<rect x="8" y="14" width="68" height="68" rx="16" fill="#E8C872"/><path d="M26 62V34l22 28V34" stroke="#1E3A5F" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="92" y="64" font-family="Arial" font-weight="700" font-size="40" fill="#FFFFFF">Nhung Lab</text>`);
const SEAL_URL = svg(`<circle cx="48" cy="48" r="40" fill="#E8C872"/><circle cx="48" cy="48" r="30" fill="none" stroke="#1E3A5F" stroke-width="4"/>`);

const NAVY = "#1E3A5F";
const GOLD = "#E8C872";
const bar = { type: "rect", box: { x: 0, y: 0, w: 1, h: 0.15 }, fill: NAVY } as const;
const rule = { type: "line", box: { x: 0.05, y: 0.9, w: 0.9, h: 0 }, stroke: "#D6DCE4" } as const;
const number = { role: "slideNumber", box: { x: 0.9, y: 0.92, w: 0.06, h: 0.05 }, size: 0.026, color: "#5B6573", align: "right" } as const;
const footer = { role: "footer", box: { x: 0.05, y: 0.92, w: 0.5, h: 0.05 }, size: 0.026, color: "#5B6573" } as const;
const barTitle = { role: "title", box: { x: 0.05, y: 0.02, w: 0.9, h: 0.11 }, font: "noto-serif", size: 0.056, color: "#FFFFFF", bold: true } as const;

/** The school template: serif titles on a navy bar, gold on the cover (5 layouts). */
const SCHOOL_LAYOUTS: TemplateLayout[] = [
  {
    index: 0, name: "Title Slide", background: { color: NAVY },
    shapes: [{ type: "rect", box: { x: 0, y: 0, w: 0.022, h: 1 }, fill: GOLD }, { type: "rect", box: { x: 0.08, y: 0.62, w: 0.12, h: 0.008 }, fill: GOLD }, { type: "image", box: { x: 0.84, y: 0.07, w: 0.1, h: 0.18 }, imageKey: SEAL }],
    texts: [
      { role: "title", box: { x: 0.08, y: 0.26, w: 0.74, h: 0.32 }, font: "noto-serif", size: 0.084, color: "#FFFFFF", bold: true },
      { role: "subtitle", box: { x: 0.08, y: 0.67, w: 0.7, h: 0.1 }, size: 0.038, color: GOLD },
    ],
  },
  { index: 1, name: "Title and Content", background: { color: "#FFFFFF" }, shapes: [bar, rule], texts: [barTitle, { role: "body", box: { x: 0.05, y: 0.22, w: 0.9, h: 0.64 }, size: 0.042, color: "#1B2530" }, footer, number] },
  {
    index: 2, name: "Two Content", background: { color: "#FFFFFF" }, shapes: [bar, rule, { type: "rect", box: { x: 0.495, y: 0.22, w: 0.004, h: 0.62 }, fill: "#D6DCE4" }],
    texts: [barTitle, { role: "body", box: { x: 0.05, y: 0.22, w: 0.43, h: 0.64 }, size: 0.036, color: "#1B2530" }, { role: "body", box: { x: 0.52, y: 0.22, w: 0.43, h: 0.64 }, size: 0.036, color: "#1B2530" }, footer, number],
  },
  {
    index: 3, name: "Section Header", background: { color: GOLD },
    shapes: [{ type: "ellipse", box: { x: 0.72, y: 0.3, w: 0.42, h: 0.75 }, fill: "#EFD493" }, { type: "rect", box: { x: 0.1, y: 0.58, w: 0.1, h: 0.008 }, fill: NAVY }],
    texts: [{ role: "title", box: { x: 0.1, y: 0.3, w: 0.7, h: 0.25 }, font: "noto-serif", size: 0.07, color: NAVY, bold: true }, { role: "body", box: { x: 0.1, y: 0.63, w: 0.65, h: 0.2 }, size: 0.036, color: "#3A2E0E" }],
  },
  { index: 4, name: "Title Only", background: { color: "#FFFFFF" }, shapes: [bar, rule], texts: [barTitle, footer, number] },
];

/** A company template read with a warning and a replaced font: three layouts, one body only, so Compare is a temporary fit. */
const COMPANY_LAYOUTS: TemplateLayout[] = [
  {
    index: 0, name: "Cover", background: { color: "#111827" },
    shapes: [{ type: "roundRect", box: { x: 0.06, y: 0.08, w: 0.14, h: 0.05 }, fill: "#22D3EE" }],
    texts: [{ role: "title", box: { x: 0.06, y: 0.3, w: 0.8, h: 0.3 }, size: 0.08, color: "#F9FAFB", bold: true }, { role: "subtitle", box: { x: 0.06, y: 0.65, w: 0.7, h: 0.1 }, size: 0.036, color: "#9CA3AF" }],
  },
  {
    index: 1, name: "Content", background: { color: "#111827" },
    shapes: [{ type: "rect", box: { x: 0.06, y: 0.17, w: 0.06, h: 0.007 }, fill: "#22D3EE" }],
    texts: [{ role: "title", box: { x: 0.06, y: 0.05, w: 0.88, h: 0.11 }, size: 0.056, color: "#F9FAFB", bold: true }, { role: "body", box: { x: 0.06, y: 0.24, w: 0.88, h: 0.62 }, size: 0.04, color: "#E5E7EB" }, number],
  },
  {
    index: 2, name: "Divider", background: { color: "#22D3EE" },
    shapes: [],
    texts: [{ role: "title", box: { x: 0.08, y: 0.36, w: 0.8, h: 0.25 }, size: 0.08, color: "#0B1220", bold: true }],
  },
];

const MAPPING_SCHOOL = { title: 0, bullets: 1, code: 1, compare: 2, takeaway: 3 };

const school = (): BrandTemplate => ({
  id: "t-school", name: "Mẫu khoa CNTT", status: "READY", failureCode: null, aspect: 16 / 9, layouts: SCHOOL_LAYOUTS, mapping: { ...MAPPING_SCHOOL },
  theme: { colors: { dk1: "#1B2530", lt1: "#FFFFFF", accent1: NAVY, accent2: GOLD }, fonts: { major: "noto-serif", minor: "noto-sans" } },
  replacedFonts: [], warnings: ["EFFECTS"], createdAt: "2026-11-20T08:30:00Z",
});
const company = (): BrandTemplate => ({
  id: "t-company", name: "Mẫu đào tạo nội bộ", status: "NEEDS_REVIEW", failureCode: null, aspect: 16 / 9, layouts: COMPANY_LAYOUTS, mapping: { title: 0, bullets: 1, code: 1, compare: 1, takeaway: 2 },
  theme: { colors: { dk1: "#111827", lt1: "#F9FAFB", accent1: "#22D3EE" }, fonts: { major: "noto-sans", minor: "noto-sans" } },
  replacedFonts: [{ from: "Segoe UI Semibold", to: "Noto Sans" }, { from: "Calibri", to: "Noto Sans" }], warnings: ["SMARTART", "CHART", "EFFECTS"], createdAt: "2026-11-27T14:05:00Z",
});
const failed = (): BrandTemplate => ({
  id: "t-old", name: "Giáo trình 2019 (có macro)", status: "FAILED", failureCode: "MACROS", aspect: null, layouts: null, mapping: null, theme: null, replacedFonts: null, warnings: null, createdAt: "2026-11-28T09:12:00Z",
});
const reading = (id = "t-reading", name = "Mẫu bài giảng mới"): BrandTemplate => ({
  id, name, status: "READING", failureCode: null, aspect: null, layouts: null, mapping: null, theme: null, replacedFonts: null, warnings: null, createdAt: "2026-11-29T07:00:00Z",
});

const ASSETS: Record<string, string> = { [LOGO_LIGHT]: LOGO_URL, [LOGO_DARK]: LOGO_DARK_URL, [SEAL]: SEAL_URL };

function initial(): BrandKit {
  if (flag("bk-empty")) return { displayName: null, logoLightKey: null, logoDarkKey: null, brandColor: null, accentColor: null, version: 0, updatedAt: null, templates: [], assets: {} };
  return {
    displayName: "Nhung Lab", logoLightKey: LOGO_LIGHT, logoDarkKey: LOGO_DARK, brandColor: "#1E3A5F", accentColor: "#E8C872", version: 3, updatedAt: "2026-11-28T10:00:00Z",
    templates: flag("bk-reading") ? [reading()] : [school(), company(), failed()],
    assets: ASSETS,
  };
}

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** What the server does to a brand colour: darkened until white text on it reaches 4.5:1 (BR-AIS-07). */
function adjusted(hex: string) {
  let n = parseInt(hex.slice(1), 16);
  let colour = hex.toUpperCase();
  while (1.05 / (luminance(colour) + 0.05) < 4.5) {
    const channel = (shift: number) => Math.round(((n >> shift) & 255) * 0.93);
    n = (channel(16) << 16) | (channel(8) << 8) | channel(0);
    colour = `#${n.toString(16).padStart(6, "0").toUpperCase()}`;
  }
  return colour;
}

let kit: BrandKit | null = null;
let polls = 0;
let uploads = 0;
const current = () => (kit ??= initial());

/** A template added in this visit is read after two polls. */
function read(): BrandKit {
  const state = current();
  if (!flag("bk-reading") && state.templates.some((template) => template.status === "READING")) {
    polls += 1;
    if (polls >= 2) state.templates = state.templates.map((template) => (template.status === "READING" ? { ...company(), id: template.id, name: template.name } : template));
  }
  return state;
}

export function brandKitRoutes({ state }: FixtureContext): FixtureRoute[] {
  if (state === "error") return [{ method: "GET", path: "/learning/instructor/brand-kit", reply: () => problem(500, "Preview error") }];
  if (state === "loading") return [{ method: "GET", path: "/learning/instructor/brand-kit", reply: () => "never" }];
  return [
    { method: "GET", path: "/learning/instructor/brand-kit", reply: () => ok(read()) },
    {
      method: "PUT",
      path: "/learning/instructor/brand-kit",
      reply: (req) => {
        const body = req.body as Pick<BrandKit, "displayName" | "logoLightKey" | "logoDarkKey" | "brandColor" | "accentColor">;
        const now = current();
        kit = {
          ...now, ...body, version: now.version + 1, updatedAt: new Date().toISOString(),
          brandColor: body.brandColor ? adjusted(body.brandColor) : null,
          assets: { ...now.assets, ...Object.fromEntries([body.logoLightKey, body.logoDarkKey].filter((key): key is string => !!key && !(key in now.assets)).map((key) => [key, LOGO_URL])) },
        };
        return ok(kit);
      },
    },
    {
      method: "POST",
      path: "/learning/instructor/brand-kit/uploads",
      reply: (req) => {
        const { purpose } = req.body as { purpose: "LOGO" | "TEMPLATE" };
        uploads += 1;
        const fileKey = purpose === "LOGO" ? `brand-kit/u-instructor/logo/preview-${uploads}.png` : `brand-kit/u-instructor/source/preview-${uploads}.pptx`;
        return ok({ uploadUrl: "https://preview.invalid/brand-kit", fileKey });
      },
    },
    {
      method: "POST",
      path: "/learning/instructor/brand-kit/templates",
      reply: (req) => {
        const now = current();
        if (now.templates.length >= 3) return problem(409, "TEMPLATE_LIMIT");
        const template = reading(`t-new-${++uploads}`, (req.body as { name: string }).name);
        polls = 0;
        kit = { ...now, templates: [...now.templates, template] };
        return ok(template);
      },
    },
    {
      method: "PUT",
      path: /^\/learning\/instructor\/brand-kit\/templates\/([^/]+)\/mapping$/,
      reply: (req, match) => {
        const now = current();
        const saved = now.templates.find((template) => template.id === match![1]);
        if (!saved) return problem(404, "Template not found");
        const next: BrandTemplate = { ...saved, status: "READY", mapping: (req.body as { mapping: BrandTemplate["mapping"] }).mapping };
        kit = { ...now, templates: now.templates.map((template) => (template.id === next.id ? next : template)) };
        return ok(next);
      },
    },
    {
      method: "DELETE",
      path: /^\/learning\/instructor\/brand-kit\/templates\/([^/]+)$/,
      reply: (_req, match) => {
        const now = current();
        kit = { ...now, templates: now.templates.filter((template) => template.id !== match![1]) };
        return { status: 204 };
      },
    },
  ];
}
