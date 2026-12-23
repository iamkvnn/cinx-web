import { previewProposal } from "@/shared/config/preview";
import type { CourseLessonStyle, SaveLessonStyle } from "@/shared/api/endpoints/lesson-style-api";
import { REFERENCE_LAYOUTS } from "@/features/instructor/lesson-ai/composed/data";
import diffArt from "@/features/instructor/lesson-ai/composed/data/examples/diff-art.json";
import sheetArt from "@/features/instructor/lesson-ai/composed/data/examples/sheet-art.json";
import type { LayoutSet, LayoutVariant, LessonStyle } from "@/features/instructor/lesson-ai/style/spec";
import type { AssistantEvent, AssistantSessionDetail, AssistantTurn } from "@/shared/types/assistant";
import { problem, ok } from "./envelope";
import { assistantCompanionRoutes } from "./assistant-companion";
import { editorCurriculum, editorRow } from "./editor";
import type { FixtureContext, FixtureReply, FixtureRoute } from "./types";

// The course's lesson style (flow 2026-11-29-ai-lesson-styles, step 7). Frame flags: "ls-cozx" the course already holds a style CozX made (version 3, three
// lessons built on an older one); "ls-template" the third option is the owner's template; "style-editor" the caller is an EDITOR. The conversations
// `s-co-style-options` and `s-co-style-changed` (flags "co-style-options", "co-style-changed") replay the two cards; saves persist in the frame.
// Layout sets (step 13): "ls-cards" / "ls-editorial" the course holds a style with CozX's layout set (the reference layouts in `contracts/lesson-style/layouts`),
// and with "co-draft" the draft's scenes carry layouts and icons (`lesson-ai.ts`, `ls-first-<scene id>` puts one first); "co-style-changed+ls-layouts" replays the
// `style_changed` card for a layout change, from family A to the cards set (use with "co-draft", which gives the card its page).
// Phase 5: "ls-diff" the course holds the printed-diff style with page parts of its own; "co-style-changed+ls-parts-card" replays the card of kind `components`.
// Phase 4: "ls-sheet" / "ls-magazine" the course holds the sheet set with its art direction / the magazine set, and with "co-draft" the draft's scenes pick variants by slot
// (`lesson-ai.ts`; "ls-alt" the second title and takeaway variants); "co-style-changed+ls-art-card" replays the `style_changed` card of kind `artDirection`.
// Phase 3: "ls-diagram" the course holds the diagram set (24 × 12, illustration regions) and the demo scenes pick its variants by slot and id, one with an illustration;
// "ls-lesson-bold" the course is family A and the draft carries its own set (bold, `draft.layoutSet`); "ls-page" the cards set and scene s9 has a page of its own and an
// illustration; "ls-lesson-card" / "ls-page-card" replay the `style_changed` card for the lesson's set / the scene's page (kind `lessonLayouts` / `scenePage`, undo patches the draft).

const flag = previewProposal;

// the four styles of `cinx/contracts/lesson-style/examples/*.json`
export const SAO_MAI: LessonStyle = {
  version: 1, family: "A", name: "Sao Mai Data", logo: null,
  palette: { bg: "#F4F8F7", ink: "#0E1B1A", muted: "#5A6B69", brand: "#0F766E", deep: "#0B3F3B", soft: "#D3F3EC", accent: "#F59E0B", accentInk: "#231400", surface: "#FFFFFF", line: "#DFE8E5", codeBg: "#0F201F", keyword: "#5EEAD4", string: "#FCD34D", number: "#FDA4AF" },
  font: "jakarta", corner: 1, backdrop: "dots", layouts: { title: "split", bullets: "list", code: "wide", compare: "columns", takeaway: "card" }, template: null,
};
export const NGAN_HA: LessonStyle = {
  version: 1, family: "A", name: "Học viện Ngân Hà", logo: null,
  palette: { bg: "#F5F7FB", ink: "#0F172A", muted: "#5B6478", brand: "#1D3FBB", deep: "#0B1A4A", soft: "#DCE5FF", accent: "#FF6B4A", accentInk: "#2A0D05", surface: "#FFFFFF", line: "#DDE3EE", codeBg: "#0B1230", keyword: "#8FB4FF", string: "#FFD08A", number: "#FF9DB0" },
  font: "bevietnam", corner: 0.35, backdrop: "grid", layouts: { title: "split", bullets: "spotlight", code: "wide", compare: "columns", takeaway: "card" }, template: null,
};
export const NOCTURNE: LessonStyle = {
  version: 1, family: "A", name: "Nocturne Labs", logo: null,
  palette: { bg: "#0E1116", ink: "#EEF1F6", muted: "#9AA4B5", brand: "#8B7CFF", deep: "#1A1640", soft: "#26224D", accent: "#3DDC97", accentInk: "#04130C", surface: "#171B23", line: "#262C38", codeBg: "#0A0C10", keyword: "#A99CFF", string: "#FFD08A", number: "#FF9DB0" },
  font: "jakarta", corner: 0.8, backdrop: "glow", layouts: { title: "split", bullets: "spotlight", code: "wide", compare: "columns", takeaway: "card" }, template: null,
};
export const XUONG_MOC: LessonStyle = {
  version: 1, family: "A", name: "Xưởng Mộc", logo: null,
  palette: { bg: "#FAF5EC", ink: "#2B2118", muted: "#75675A", brand: "#9A3412", deep: "#4A1D0A", soft: "#F6DEC9", accent: "#2F6B4F", accentInk: "#FFFFFF", surface: "#FFFDF8", line: "#E9DFD0", codeBg: "#2B2118", keyword: "#F6B26B", string: "#B7E3C3", number: "#FF9DB0" },
  font: "noto-sans", corner: 1.5, backdrop: "none", layouts: { title: "split", bullets: "list", code: "wide", compare: "columns", takeaway: "card" }, template: null,
};

// a style with a layout set: the cards set on the default palette (`examples/cards-layout.json`), and an editorial one on warm paper with a serif face
export const CARDS: LessonStyle = { ...SAO_MAI, name: "Cinx · Thẻ mềm", layoutSet: REFERENCE_LAYOUTS.cards as LayoutSet, icons: { enabled: true } };
export const EDITORIAL: LessonStyle = {
  ...XUONG_MOC, name: "Xưởng Mộc · Biên tập", font: "noto-serif", corner: 0.5, layoutSet: REFERENCE_LAYOUTS.editorial as LayoutSet, icons: { enabled: true },
};

export const DIAGRAM: LessonStyle = { ...SAO_MAI, name: "Cinx · Sơ đồ", layoutSet: REFERENCE_LAYOUTS.diagram as LayoutSet, icons: { enabled: true } };
export const BOLD = REFERENCE_LAYOUTS.bold as LayoutSet;

// phase 4: the course style with an art direction (`examples/sheet-art.json`: spreadsheet idea, grid, glyphs, motif, emphasis), the same style as the course held before CozX
// made it (the Cinx default's palette, no art direction), and the magazine set on warm paper in a serif face (huge numerals, stripes, underline; no art direction, so no motif)
export const SHEET_ART = sheetArt as unknown as LessonStyle;
// phase 5: the printed-diff idea with page parts of its own (ledger frame, paper code and background, outline cards, rows, kicker headings), and the same style on default parts
export const DIFF_ART = diffArt as unknown as LessonStyle;
export const DIFF_DEFAULT_PARTS: LessonStyle = { ...DIFF_ART, backdrop: "glow", artDirection: { ...DIFF_ART.artDirection!, components: null } };
export const BEFORE_ART: LessonStyle = { ...SAO_MAI, name: "Cinx · Thẻ mềm", layoutSet: REFERENCE_LAYOUTS.cards as LayoutSet, icons: { enabled: true } };
export const MAGAZINE: LessonStyle = { ...XUONG_MOC, name: "Xưởng Mộc · Tạp chí", font: "noto-serif", corner: 0.4, layoutSet: REFERENCE_LAYOUTS.magazine as LayoutSet, icons: { enabled: true } };

/** A page CozX drew for one scene (BR-AIS-29): a soft page with a tilted label, a slanted shape, points and a diagram. It names no grid, so it counts on the set that applies. */
export const SCENE_PAGE: LayoutVariant = {
  id: "pg-steps", name: "Trang các bước", useWhen: "three steps with a diagram", background: "soft",
  decor: [{ shape: "polygon", at: { col: 14, row: 1, colSpan: 11, rowSpan: 12 }, bleed: true, fill: "brand", opacity: 0.14, points: "26,0 100,0 100,100 0,100" }],
  regions: [
    { role: "label", at: { col: 1, row: 3, colSpan: 5, rowSpan: 1 }, surface: "accent", rotate: -3, layer: 2 },
    { role: "heading", at: { col: 1, row: 4, colSpan: 12, rowSpan: 3 }, step: "h1", valign: "center" },
    { role: "lines", at: { col: 1, row: 8, colSpan: 12, rowSpan: 5 }, items: { flow: "stack", marker: "number", surface: "card", gap: "tight" } },
    { role: "illustration", at: { col: 14, row: 3, colSpan: 11, rowSpan: 9 }, layer: 1 },
  ],
};

const LESSONS = editorCurriculum.sections!.flatMap((section) => section.lessons!);
const OUTDATED = ["l-1-1", "l-4-1", "l-5-2"].map((id) => ({ lessonId: id, title: LESSONS.find((lesson) => lesson.id === id)!.title! }));

function initial(): CourseLessonStyle {
  if (flag("ls-diff") || flag("ls-parts-card")) return { style: DIFF_ART, source: "COZX", version: 4, templateId: null, outdatedLessons: [], assets: {} };
  if (flag("ls-sheet") || flag("ls-art-card")) return { style: SHEET_ART, source: "COZX", version: 2, templateId: null, outdatedLessons: [], assets: {} };
  if (flag("ls-magazine")) return { style: MAGAZINE, source: "COZX", version: 2, templateId: null, outdatedLessons: [], assets: {} };
  if (flag("ls-diagram")) return { style: DIAGRAM, source: "COZX", version: 2, templateId: null, outdatedLessons: [], assets: {} };
  if (flag("ls-page") || flag("ls-page-card")) return { style: CARDS, source: "COZX", version: 2, templateId: null, outdatedLessons: [], assets: {} };
  if (flag("ls-lesson-bold") || flag("ls-lesson-card")) return { style: SAO_MAI, source: "DEFAULT", version: 0, templateId: null, outdatedLessons: [], assets: {} };
  if (flag("ls-cards") || (flag("ls-layouts") && flag("co-style-changed"))) return { style: CARDS, source: "COZX", version: 2, templateId: null, outdatedLessons: [], assets: {} };
  if (flag("ls-editorial")) return { style: EDITORIAL, source: "COZX", version: 2, templateId: null, outdatedLessons: [], assets: {} };
  if (flag("ls-cozx")) return { style: NGAN_HA, source: "COZX", version: 3, templateId: null, outdatedLessons: OUTDATED, assets: {} };
  if (flag("co-style-changed")) return { style: NOCTURNE, source: "COZX", version: 2, templateId: null, outdatedLessons: [], assets: {} };
  return { style: SAO_MAI, source: "DEFAULT", version: 0, templateId: null, outdatedLessons: [], assets: {} };
}
let current: CourseLessonStyle | null = null;
const stored = () => (current ??= initial());

function save(body: SaveLessonStyle): CourseLessonStyle {
  const before = stored();
  const style = body.source === "COZX" && body.spec ? body.spec : body.source === "TEMPLATE" ? XUONG_MOC : SAO_MAI;
  current = { style, source: body.source, version: before.version + 1, templateId: body.templateId ?? null, outdatedLessons: before.version === 0 ? [] : OUTDATED, assets: {} };
  return current;
}

const CHOOSE = "Đổi giao diện cho khoá này giúp tôi";
const OPTIONS: Extract<AssistantEvent, { event: "style_options" }>["data"] = {
  id: "st1",
  options: [
    { label: "Xanh Ngân Hà", mood: "Gọn và nghiêm túc, hợp bài kỹ thuật", style: NGAN_HA },
    { label: "Tím đêm · tối", mood: "Nền tối, đoạn code nổi bật", style: NOCTURNE },
    flag("ls-template")
      ? { label: "Theo mẫu của tôi", mood: "", style: { source: "TEMPLATE", templateId: "tpl-1" } }
      : { label: "Gỗ ấm", mood: "Ấm và gần gũi cho người mới", style: XUONG_MOC },
  ],
};
const changed = (): Extract<AssistantEvent, { event: "style_changed" }>["data"] => {
  if (flag("ls-parts-card")) return { kind: "components", before: DIFF_DEFAULT_PARTS, after: DIFF_ART };
  if (flag("ls-art-card")) return { kind: "artDirection", concept: SHEET_ART.artDirection!.concept, before: BEFORE_ART, after: SHEET_ART };
  if (flag("ls-lesson-card")) return { kind: "lessonLayouts", draftId: "d-1", version: 3, before: null, after: BOLD };
  if (flag("ls-page-card")) return { kind: "scenePage", draftId: "d-1", version: 3, sceneId: "s9", before: null, after: SCENE_PAGE };
  return { kind: flag("ls-layouts") ? "layouts" : undefined, before: SAO_MAI, after: flag("ls-layouts") ? CARDS : NOCTURNE };
};

const detail = (id: string): AssistantSessionDetail => ({ id, persona: "instructor", placement: "instructor_course", title: "Giao diện bài giảng", updatedAt: "2026-11-29T02:30:00Z", summary: null, compactedMessages: 0, summaryTurnId: null, contextTokens: 3_000, contextLimit: 32_768 });
const turn = (message: string, answer: string, events: AssistantEvent[]): AssistantTurn => ({
  id: `t-st-${events[0].event}`, message, answer, status: "COMPLETED", capabilityId: "instructor.lesson_author", events,
  context: { tokens: 3_000, limit: 32_768 }, createdAt: "2026-11-29T02:10:00Z",
});
const thread = (state: string): AssistantTurn[] => state === "options"
  ? [turn(CHOOSE, "Mình đề xuất ba kiểu, mỗi kiểu có trang mở đầu và một trang nội dung của bài bạn đang soạn.", [{ event: "style_options", data: OPTIONS }])]
  : [(flag("ls-parts-card")
      ? turn("Đổi khối code sang kiểu giấy in và bỏ thanh tiến độ giúp tôi", "Mình đã đổi kiểu từng phần cho cả khoá: khung trang kiểu báo cáo, code in trên giấy, thẻ viền và hàng kẻ.", [{ event: "style_changed", data: changed() }])
      : flag("ls-art-card")
      ? turn("Làm khoá này có cá tính hơn giúp tôi", "Mình đã chọn một ý tưởng cho cả khoá: bảng tính, với lưới ô mờ và ô đang chọn làm điểm nhấn. Bài đã xuất giữ giao diện cũ.", [{ event: "style_changed", data: changed() }])
      : flag("ls-lesson-card")
      ? turn("Làm bố cục kiểu đậm cho bài này giúp tôi", "Mình đã làm bộ bố cục kiểu đậm riêng cho bài này, các bài khác của khoá giữ nguyên.", [{ event: "style_changed", data: changed() }])
      : flag("ls-page-card")
      ? turn("Vẽ trang riêng cho cảnh 9 giúp tôi", "Mình đã vẽ một trang riêng cho cảnh 9, có sơ đồ ba bước bên cạnh.", [{ event: "style_changed", data: changed() }])
      : flag("ls-layouts")
      ? turn("Làm bố cục dạng thẻ giúp tôi", "Mình đã làm bộ bố cục dạng thẻ mềm cho cả khoá, mỗi kiểu trang có hai hay ba cách xếp. Bài đã xuất giữ giao diện cũ.", [{ event: "style_changed", data: changed() }])
      : turn("Làm giao diện tối hơn giúp tôi", "Mình đã chuyển sang nền tối, giữ nguyên bố cục. Bài đã xuất giữ giao diện cũ.", [{ event: "style_changed", data: changed() }]))];

const sse = (events: AssistantEvent[]): FixtureReply => ({
  contentType: "text/event-stream",
  body: events.map((e, i) => `id: ${i}\nevent: ${e.event}\ndata: ${JSON.stringify({ v: 2, turnId: "t-preview", seq: i, data: e.data })}\n\n`).join(""),
});
let sent = 0;

export function lessonStyleRoutes(ctx: FixtureContext): FixtureRoute[] {
  const companion = assistantCompanionRoutes(ctx).find((route) => route.method === "POST" && route.path === "/assistant/chat")!;
  const editor = flag("style-editor");
  return [
    { method: "GET", path: /^\/assistant\/sessions\/s-co-style-(options|changed)\/messages$/, reply: (_req, m) => ({ body: { session: detail(`s-co-style-${m![1]}`), turns: thread(m![1]) } }) },
    { method: "GET", path: /^\/assistant\/sessions\/s-co-style-(options|changed)$/, reply: (_req, m) => ({ body: detail(`s-co-style-${m![1]}`) }) },
    // the follow-up a pick or a skip sends is answered here; any other message goes to the scripted conversation
    {
      method: "POST",
      path: "/assistant/chat",
      reply: (req, m) => {
        const message = String((req.body as { message?: string })?.message ?? "");
        if (!/giao diện|thiết kế của khoá/i.test(message)) return companion.reply(req, m);
        sent += 1;
        return sse([
          { event: "session", data: { sessionId: "s-co-live", persona: "instructor", turnId: `t-style-${sent}` } },
          { event: "done", data: { answer: "Xong. Từ giờ xem thử và xuất bài của khoá đều theo giao diện này; bài đã xuất giữ giao diện cũ.", capabilityId: "instructor.lesson_author", credits: 1 } },
        ]);
      },
    },
    { method: "GET", path: /^\/learning\/instructor\/courses\/[^/]+\/lesson-style$/, reply: () => ok(stored()) },
    {
      method: "PUT",
      path: /^\/learning\/instructor\/courses\/[^/]+\/lesson-style$/,
      reply: (req) => (editor ? problem(403, "Only the owner or a manager changes the style", "FORBIDDEN") : ok(save(req.body as SaveLessonStyle))),
    },
    ...(editor ? [{ method: "GET", path: "/learning/instructor/courses/c-db", reply: () => ok({ ...editorRow, myRole: "EDITOR" as const, ownerName: "Trần Thị Hoa" }) } satisfies FixtureRoute] : []),
  ];
}
