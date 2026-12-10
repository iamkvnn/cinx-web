import { applyOps } from "@/features/instructor/lesson-ai/model";
import { encodeWav } from "@/features/instructor/lesson-ai/voice-wav";
import { previewProposal } from "@/shared/config/preview";
import type { AiBuildAllowance, AiLessonBuild, AiBuildsView } from "@/shared/api/endpoints/ai-build-api";
import type { InstructorVoice } from "@/shared/api/endpoints/instructor-voice-api";
import type { DraftPatch, LessonDraft, Scene } from "@/shared/api/endpoints/lesson-draft-api";
import flowJson from "@/features/instructor/lesson-ai/composed/data/examples/illustration-flow.json";
import type { Illustration } from "@/shared/types/lesson-style";
import { BOLD, SCENE_PAGE } from "./lesson-style";
import type { CourseMaterial } from "@/shared/types/assistant";
import type { VideoLessonResponse } from "@/shared/types";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

// CozX in the course editor (flow 2026-11-24-ai-lesson-authoring, phase 5): the `co-` flags pick the conversation (`assistant-companion.ts`) and, from
// "co-writing" on, the draft of lesson l-5-3: "co-writing" 6 of 10 scenes being written, "co-draft" / "co-permit" / "co-building" / "co-done" the
// finished draft at version 3 (CozX rewrote scene 3), "co-building" its build at 40 %, "co-done" the video attached; "co-art-v1" and the panel
// flags need the finished draft too.
// flags (the frame name's third part): "la-none" no draft yet, "la-start-bare" no materials, "la-drafting" first draft being written,
// "la-article" the draft is of an ARTICLE lesson and "la-export-pdf" / "la-export-slides" open its export dialog (the list of scenes with overflowing text),
// "la-error" the draft cannot be read, "la-agent" CozX just changed two scenes, "la-long" 30 scenes, "la-free" no Studio plan,
// "la-short" 4 minutes left, "la-building" / "la-build-failed" / "la-build-ready" / "la-build-stale" / "la-review" the video build,
// "la-attached" the lesson l-1-1 holds an AI video; the instructor's own voice: "la-voice-ready" / "la-voice-processing" / "la-voice-failed" (none otherwise),
// "la-voice-off" not allowed; "la-voice" opens the recording dialog and "la-rec-recording" / "la-rec-recorded" / "la-rec-denied" freeze its recorder (`lesson-ai/preview-view.ts`)

const COURSE = "c-db";
const GIAO_TRINH = "Giáo trình CSDL nâng cao.pdf";
const SLIDE = "Chương 5 - Chỉ mục.pptx";
const flag = previewProposal;

const source = (file: string, locator: string, quote: string) => ({ materialId: file === SLIDE ? "m-2" : "m-1", file, locator, quote });
const scene = (id: string, rest: Omit<Scene, "id" | "code" | "columns"> & Partial<Pick<Scene, "code" | "columns">>): Scene => ({ id, code: null, columns: null, ...rest });

export const SCENES: Scene[] = [
  scene("s1", {
    kind: "title", heading: "Những lỗi thường gặp khi đánh chỉ mục", lines: ["Chương 2 · Chỉ mục và tối ưu truy vấn"],
    narration: "Ở hai bài trước, chúng ta đã biết chỉ mục B-Tree hoạt động thế nào và cách đọc EXPLAIN. Bài này đi qua năm lỗi mà gần như ai mới dùng chỉ mục cũng mắc, và cách nhận ra từng lỗi ngay trong kế hoạch thực thi.",
    seconds: 22, sources: [source(SLIDE, "slide 2", "Mục tiêu: nhận diện 5 lỗi đánh chỉ mục phổ biến qua EXPLAIN.")], origin: "ai",
  }),
  scene("s2", {
    kind: "bullets", heading: "Năm lỗi sẽ gặp", lines: ["Đánh chỉ mục cho mọi cột", "Sai thứ tự cột trong chỉ mục ghép", "Bọc cột trong hàm", "LIKE bắt đầu bằng %", "Quên chi phí khi ghi"],
    narration: "Năm lỗi này xếp theo mức độ hay gặp. Ba lỗi đầu làm chỉ mục có đó mà không được dùng. Hai lỗi sau làm hệ thống chậm đi ở chỗ bạn không ngờ tới.",
    seconds: 26, sources: [source(SLIDE, "slide 3", "5 anti-pattern: over-indexing, wrong column order, function on column, leading wildcard, write cost.")], origin: "ai",
  }),
  scene("s3", {
    kind: "compare", heading: "Thứ tự cột quyết định chỉ mục có được dùng", lines: [],
    columns: [
      { title: "INDEX (ma_lop, ngay_nop)", items: ["WHERE ma_lop = 12", "WHERE ma_lop = 12 AND ngay_nop > …", "Dùng được chỉ mục"] },
      { title: "Cùng chỉ mục đó", items: ["WHERE ngay_nop > …", "Thiếu cột đứng đầu", "Quét toàn bảng"] },
    ],
    narration: "Chỉ mục ghép giống danh bạ xếp theo họ rồi mới tới tên. Tìm theo họ thì nhanh, tìm theo họ và tên cũng nhanh, nhưng chỉ biết tên thì phải lật cả cuốn. Cột đứng đầu chỉ mục phải là cột bạn luôn lọc.",
    seconds: 41, sources: [source(GIAO_TRINH, "trang 118", "Quy tắc tiền tố trái nhất: chỉ mục (a, b) phục vụ điều kiện trên a, hoặc a và b, không phục vụ riêng b.")], origin: "ai",
  }),
  scene("s4", {
    kind: "code", heading: "Bọc cột trong hàm", lines: ["Chỉ mục trên ngay_nop bị bỏ qua"],
    code: "-- Không dùng được chỉ mục\nSELECT * FROM bai_nop\nWHERE YEAR(ngay_nop) = 2026;\n\n-- Dùng được chỉ mục\nSELECT * FROM bai_nop\nWHERE ngay_nop >= '2026-01-01'\n  AND ngay_nop <  '2027-01-01';",
    narration: "Khi bạn bọc cột trong một hàm, cơ sở dữ liệu phải tính hàm đó cho từng dòng rồi mới so sánh, nên chỉ mục trên cột gốc không còn giúp được gì. Cách sửa là viết lại điều kiện thành một khoảng trên chính cột đó.",
    seconds: 38, sources: [source(GIAO_TRINH, "trang 121", "Biểu thức trên cột được đánh chỉ mục làm mất khả năng tìm kiếm theo chỉ mục (non-sargable).")], origin: "ai",
  }),
  scene("s5", {
    kind: "code", heading: "LIKE bắt đầu bằng %", lines: ["Không có tiền tố thì không có điểm bắt đầu"],
    code: "-- Quét toàn bảng\nWHERE ho_ten LIKE '%Anh';\n\n-- Tìm theo chỉ mục\nWHERE ho_ten LIKE 'Nguyễn%';",
    narration: "Chỉ mục B-Tree xếp chuỗi từ trái sang phải. Mẫu bắt đầu bằng dấu phần trăm không cho nó biết bắt đầu từ đâu, nên nó đành quét hết. Nếu thật sự cần tìm ở giữa chuỗi, đó là việc của chỉ mục toàn văn.",
    seconds: 34, sources: [], origin: "ai",
  }),
  scene("s6", {
    kind: "bullets", heading: "Mỗi chỉ mục là một khoản phí khi ghi", lines: ["INSERT phải cập nhật mọi chỉ mục của bảng", "UPDATE trên cột có chỉ mục tốn gấp đôi", "Chỉ mục không ai dùng vẫn tốn chỗ và thời gian"],
    narration: "Chỉ mục không miễn phí. Mỗi lần thêm một dòng, cơ sở dữ liệu phải chèn vào bảng và vào từng chỉ mục. Một bảng ghi nhiều mà có mười chỉ mục thì chậm thấy rõ.",
    seconds: 31, sources: [source(GIAO_TRINH, "trang 124", "Chi phí bảo trì chỉ mục tỉ lệ với số chỉ mục trên bảng trong mỗi thao tác ghi.")], origin: "ai",
  }),
  scene("s7", {
    kind: "bullets", heading: "Câu chuyện từ lớp năm ngoái", lines: ["Bảng điểm danh có 14 chỉ mục", "Ghi một lượt điểm danh mất 9 giây", "Bỏ 11 chỉ mục: còn 0,4 giây"],
    narration: "Năm ngoái một nhóm trong lớp tôi đánh chỉ mục cho mọi cột của bảng điểm danh vì nghĩ càng nhiều càng nhanh. Tới buổi demo, bấm lưu điểm danh mất chín giây. Bỏ đi mười một chỉ mục không dùng, còn chưa tới nửa giây.",
    seconds: 36, sources: [], origin: "instructor",
  }),
  scene("s8", {
    kind: "compare", heading: "Đọc EXPLAIN để bắt lỗi", lines: [],
    columns: [
      { title: "Dấu hiệu xấu", items: ["type = ALL", "rows gần bằng số dòng của bảng", "Extra: Using filesort"] },
      { title: "Dấu hiệu tốt", items: ["type = ref hoặc range", "key có tên chỉ mục", "rows nhỏ hơn hẳn"] },
    ],
    narration: "Bạn không cần đoán. Chạy EXPLAIN và nhìn ba chỗ: cột type, cột key và cột rows. Nếu type là ALL và rows gần bằng cả bảng, truy vấn đang quét toàn bộ, dù bạn có chỉ mục hay không.",
    seconds: 44, sources: [source(SLIDE, "slide 11", "type=ALL → full table scan; key=NULL → không dùng chỉ mục.")], origin: "ai",
  }),
  scene("s9", {
    kind: "bullets", heading: "Quy trình ba bước trước khi thêm chỉ mục", lines: ["Tìm truy vấn chậm thật sự", "EXPLAIN trước và sau", "Đo lại thời gian ghi"],
    narration: "Trước khi thêm một chỉ mục, hãy làm ba việc. Tìm truy vấn chậm bằng số đo chứ không bằng cảm giác. Chạy EXPLAIN trước và sau khi thêm. Rồi đo lại tốc độ ghi của bảng đó.",
    seconds: 33, sources: [source(GIAO_TRINH, "trang 127", "Đo, giải thích, rồi mới đánh chỉ mục.")], origin: "ai",
  }),
  scene("s10", {
    kind: "takeaway", heading: "Chỉ mục đúng là chỉ mục được truy vấn dùng tới", lines: ["Bài sau: kiểm tra nhanh chỉ mục và EXPLAIN"],
    narration: "Điều cần nhớ chỉ có một: chỉ mục tốt không phải là chỉ mục có mặt, mà là chỉ mục được truy vấn dùng tới. Ở bài kiểm tra nhanh tiếp theo, bạn sẽ tự bắt năm lỗi này trong sáu truy vấn.",
    seconds: 24, sources: [source(SLIDE, "slide 14", "Tổng kết: index được dùng > index tồn tại.")], origin: "ai",
  }),
];

// A course style with a layout set ("ls-cards", "ls-editorial", "ls-layouts" in `lesson-style.ts`): the demo scenes pick variants by family-A name (the set's variant at
// that position), carry icons (one line with none, one with an id the library lacks), and "ls-first-s4" puts scene s4 third, where the player opens.
const DEMO: Record<string, Partial<Scene>> = {
  s1: { layout: "split" },
  s2: { layout: "list", icons: ["lucide:layers", "lucide:list-checks", "lucide:code", "lucide:search", "lucide:clock"] },
  s3: { layout: "columns" },
  s4: { layout: "wide" },
  s5: { layout: "beside" },
  s6: {
    layout: "spotlight", narration: `${SCENES[5].narration} Vì vậy mỗi chỉ mục mới đều phải trả giá bằng thời gian ghi, và bạn chỉ nên thêm nó khi một truy vấn thật sự cần.`, icons: ["lucide:zap", null, "lucide:no-such-icon"],
  },
  s8: { layout: "table" },
  s9: { layout: "list", lines: ["Tìm truy vấn chậm thật sự", "EXPLAIN trước và sau", "Đo lại thời gian ghi", "Xoá chỉ mục không dùng"], icons: ["lucide:search", "lucide:gauge", "lucide:clock", null] },
  s10: {
    layout: "card", lines: ["Đo trước khi thêm chỉ mục", "EXPLAIN trước và sau", "Bỏ chỉ mục không ai dùng"], icons: ["lucide:target", "lucide:shield-check", "lucide:rocket"], cues: null,
  },
};
// The diagram set: variants by slot (the N-th of the kind) and by id; s9 is a process with the drawn flow (`examples/illustration-flow.json`).
const FLOW = flowJson as unknown as Illustration;
const DEMO_DIAGRAM: Record<string, Partial<Scene>> = {
  s1: { layout: "slot-2" }, s2: { layout: "slot-3" }, s3: { layout: "slot-2" }, s4: { layout: "slot-2" }, s5: { layout: "slot-2" }, s6: { layout: "slot-3", narration: DEMO.s6.narration }, s8: { layout: "slot-2" },
  s9: { layout: "dg-flow", lines: ["Tìm truy vấn chậm thật sự", "EXPLAIN trước và sau", "Đo lại thời gian ghi"], illustration: FLOW }, s10: { layout: "slot-2" },
};
// A lesson with its own set (bold) over a family-A course: the scenes keep family-A names or slots, which read as slots of the lesson's set; s9 has an illustration.
const DEMO_BOLD: Record<string, Partial<Scene>> = {
  s1: { layout: "split" }, s2: { layout: "slot-1", label: "Điều cần nhớ" }, s7: { layout: "slot-1", label: "Câu chuyện" }, s3: { layout: "columns" }, s4: { layout: "slot-1", label: "SQL" }, s5: { layout: "beside" },
  s6: { layout: "slot-2" }, s8: { layout: "table" }, s9: { layout: "slot-3", lines: ["Tìm truy vấn chậm thật sự", "EXPLAIN trước và sau", "Đo lại thời gian ghi"], illustration: FLOW }, s10: { layout: "slot-2" },
};
// The sheet and magazine sets (phase 4: glyph, pattern, motif, emphasis): scenes pick variants by slot; "ls-alt" takes the second title and takeaway variants instead of the first.
const slots = (alt: boolean): Record<string, Partial<Scene>> => ({
  s1: { layout: alt ? "slot-2" : "slot-1" }, s2: { layout: "slot-1" }, s3: { layout: "slot-1" }, s4: { layout: "slot-1" }, s5: { layout: "slot-2" },
  s6: { layout: "slot-2", narration: DEMO.s6.narration }, s7: { layout: "slot-1" }, s8: { layout: "slot-2" }, s9: { layout: "slot-3" }, s10: { layout: alt ? "slot-2" : "slot-1" },
});
const hasPage = () => flag("ls-page") || flag("ls-page-card");
const hasLessonSet = () => flag("ls-lesson-bold") || flag("ls-lesson-card");
function withDemo(list: Scene[]): Scene[] {
  const diagram = flag("ls-diagram");
  const bold = hasLessonSet();
  const art = flag("ls-sheet") || flag("ls-magazine") || flag("ls-diff");
  if (!flag("ls-cards") && !flag("ls-editorial") && !flag("ls-layouts") && !diagram && !bold && !hasPage() && !art) return list;
  // "ls-overflow": lines too long for their tiles even at the smallest size, so the scene is marked `data-overflow`
  const long = "Một dòng quá dài để vừa ô ở cỡ chữ nhỏ nhất của bộ bố cục, nên cảnh này sẽ bị đánh dấu chữ tràn khi vẽ. ".repeat(3);
  const demo = art ? slots(flag("ls-alt")) : diagram ? DEMO_DIAGRAM : bold ? DEMO_BOLD : DEMO;
  // a scene's own page (BR-AIS-29): s9 on the cards set, with its drawn flow and a label
  const own: Record<string, Partial<Scene>> = hasPage() ? { s9: { lines: ["Tìm truy vấn chậm thật sự", "EXPLAIN trước và sau", "Đo lại thời gian ghi"], illustration: FLOW, label: "Ba bước", page: SCENE_PAGE } } : {};
  const shown = list.map((s) => ({ ...s, ...demo[s.id.replace(/[bc]$/, "")], ...own[s.id.replace(/[bc]$/, "")], ...(flag("ls-overflow") && s.id === "s9" ? { lines: [long, long, long, long] } : {}) }));
  const first = shown.findIndex((s) => flag(`ls-first-${s.id}`));
  // the player opens on the third scene
  const rest = shown.filter((_, i) => i !== first);
  return first >= 0 && first !== 2 ? [rest[0], rest[1], shown[first], ...rest.slice(2)] : shown;
}

const MATERIALS: CourseMaterial[] = [GIAO_TRINH, SLIDE, "Bài tập EXPLAIN.docx"].map((fileName, i) => ({
  id: `m-${i + 1}`, courseId: COURSE, fileName, contentType: "application/octet-stream", status: "READY", error: null, units: 40 - i * 9, createdAt: "2026-11-10T08:00:00+07:00",
}));

const VERSION = 3;

/** CozX's rewrite of scene 3 at version 3: what the change card and the version menu show. */
export const REWRITTEN =
  "Hãy nghĩ tới danh bạ điện thoại xếp theo họ rồi mới tới tên. Tìm theo họ thì lật ngay tới đúng trang. Chỉ biết tên thì phải đọc từ đầu tới cuối. Chỉ mục nhiều cột cũng vậy: cột đứng đầu phải là cột bạn luôn lọc.";

const CO_WRITING = () => flag("co-writing");
const CO_FINISHED = () => ["draft", "permit", "building", "done", "sheet", "art-side", "art-wide", "art-v1", "art-script"].some((name) => flag(`co-${name}`));
const LA_ANY = () => ["la-agent", "la-drafting", "la-long", "la-building", "la-build-failed", "la-build-ready", "la-build-stale", "la-review"].some(flag);

/** Whether CozX holds a draft for the lesson in this frame. */
function exists(lessonId: string) {
  if (flag("la-none")) return false;
  if (lessonId === "l-1-1") return flag("la-attached");
  return lessonId === "l-5-3" && (CO_WRITING() || CO_FINISHED() || LA_ANY());
}

/** What the live walk did in this frame: a draft CozX wrote after the instructor approved an outline, a build started, a build attached. */
let drafted = false;
let startedAt: number | null = null;
let attachedLive = false;
export const walk = {
  drafted: () => (drafted = true),
  startBuild: () => (startedAt = Date.now()),
  attach: () => (attachedLive = true),
};

function draft(lessonId: string): LessonDraft {
  const long = flag("la-long");
  const rewritten = (list: Scene[]) => list.map((s) => (s.id === "s3" ? { ...s, narration: REWRITTEN } : s));
  const co = CO_WRITING() || CO_FINISHED() || drafted;
  const scenes = withDemo(long ? [...SCENES, ...SCENES.map((s) => ({ ...s, id: `${s.id}b` })), ...SCENES.map((s) => ({ ...s, id: `${s.id}c` }))] : co && !CO_WRITING() ? rewritten(SCENES) : SCENES);
  const drafting = flag("la-drafting") || CO_WRITING();
  // as the server sends a draft being written from an outline (assistant `skeleton`): every planned scene, the unwritten ones pending
  const done = flag("la-drafting") ? 3 : 6;
  const shown = drafting ? SCENES.map((s, i) => (i < done ? s : { ...s, lines: [], code: null, columns: null, narration: "", sources: [], pending: true })) : scenes;
  return {
    id: "d-1", courseId: COURSE, lessonId, lessonType: flag("la-article") ? "ARTICLE" : "VIDEO", layoutSet: hasLessonSet() ? BOLD : null, status: drafting ? "DRAFTING" : "OPEN",
    brief: "Những lỗi thường gặp khi đánh chỉ mục", language: "vi", targetMinutes: 5, voice: co ? "vieneu-mai-anh" : "vi-vais1000", version: CO_WRITING() ? 1 : VERSION, scenes: shown,
    seconds: shown.reduce((n, s) => n + s.seconds, 0), unsourcedCount: shown.filter((s) => s.origin === "ai" && !s.sources.length).length,
    changed: flag("la-agent") ? ["s3", "s8"] : CO_FINISHED() ? ["s3"] : [], progress: drafting ? { done, total: SCENES.length } : null,
    error: null, reason: null, createdBy: "u-instructor",
    createdAt: "2026-11-24T01:00:00+00:00", updatedAt: "2026-11-24T02:00:00+00:00",
  };
}

// edits in one frame persist in memory, so a reload of the draft query shows what was typed
let current: LessonDraft | null = null;
const stored = (lessonId: string) => (current && current.lessonId === lessonId ? current : (current = draft(lessonId)));

const VERSIONS = [
  { version: 3, actor: "agent" as const, summary: "Viết lại lời giảng cảnh 3", createdAt: "2026-11-24T02:18:00+00:00" },
  { version: 2, actor: "instructor" as const, summary: "Sửa lời giảng cảnh 5", createdAt: "2026-11-24T02:16:00+00:00" },
  { version: 1, actor: "agent" as const, summary: null, createdAt: "2026-11-24T02:14:00+00:00" },
];
const revisionScenes = (version: number): Scene[] => (version >= 3 ? SCENES.map((s) => (s.id === "s3" ? { ...s, narration: REWRITTEN } : s)) : SCENES);

function allowance(): AiBuildAllowance {
  if (flag("la-free")) return { slidesAllowed: false, videoAllowed: false, videoMinutesLeft: null, videoMinutesTotal: null, maxVideoMinutes: null, resetsAt: null };
  return { slidesAllowed: true, videoAllowed: true, videoMinutesLeft: flag("la-short") ? 4 : 46, videoMinutesTotal: 60, maxVideoMinutes: 15, resetsAt: "2026-12-01T00:00:00+07:00" };
}

function build(status: AiLessonBuild["status"], extra: Partial<AiLessonBuild> = {}): AiLessonBuild {
  return {
    id: "b-1", kind: "VIDEO", status, percent: 0, draftId: "d-1", draftVersion: VERSION, estimatedSeconds: 329, durationSeconds: null, heldMinutes: 6, chargedMinutes: null,
    files: {}, error: null, createdAt: "2026-11-24T02:10:00+00:00", finishedAt: null, ...extra,
  };
}

function builds(lessonId: string): AiBuildsView {
  const done = { durationSeconds: 329, chargedMinutes: 6, finishedAt: "2026-11-24T02:20:00+00:00", percent: 100, files: { videoUrl: "/preview-media/bai-giang-01.webm", subtitlesUrl: "/preview-media/l-1-1.vi.vtt" } };
  if (startedAt !== null) {
    // a build the instructor started in this frame climbs 12 points every 1.5 s, then waits to be attached
    const percent = Math.min(100, 5 + Math.floor((Date.now() - startedAt) / 1500) * 12);
    return { allowance: allowance(), builds: [percent < 100 ? build("RUNNING", { percent, createdAt: new Date(startedAt).toISOString() }) : build(attachedLive ? "ATTACHED" : "READY", { ...done, createdAt: new Date(startedAt).toISOString() })] };
  }
  if (lessonId !== "l-5-3") return { allowance: allowance(), builds: [] };
  const list = flag("co-building") ? [build("RUNNING", { percent: 40 })]
    : flag("co-done") ? [build("ATTACHED", done)]
    : flag("la-building") ? [build("RUNNING", { percent: 40 })]
    : flag("la-build-failed") ? [build("FAILED", { error: "RENDER_FAILED", finishedAt: "2026-11-24T02:15:00+00:00" })]
    : flag("la-build-ready") || flag("la-review") ? [build("READY", done)]
    : flag("la-build-stale") ? [build("READY", { ...done, draftVersion: VERSION - 1 })]
    : [];
  return { allowance: allowance(), builds: list };
}

const MEDIA = (lessonId: string): VideoLessonResponse => ({
  videoUrl: "/preview-media/bai-giang-01.webm", fileName: "bai-giang-01.webm", fileType: "video/webm", fileSize: 19_750_000, duration: 523, status: "READY",
  hasQuestions: false, questionCount: 0, hasSubtitles: true, subtitleCount: 1, aiAssisted: true,
  subtitles: [{ id: `st-${lessonId}`, languageCode: "vi", displayName: "Tiếng Việt", isDefault: true, status: "READY", format: "VTT", source: "AI_GENERATED", fileUrl: `/preview-media/${lessonId}.vi.vtt`, fileName: `${lessonId}.vi.vtt`, fileType: "text/vtt", fileSize: 14_200 }],
});

const CONSENT = "Tôi là Trần Thu Hà, tôi đồng ý dùng giọng của mình để Cinx đọc bài giảng của tôi.";

// two seconds of a soft tone stand in for the cloned voice's sample
let tone: string | null = null;
function sample() {
  if (tone) return tone;
  const rate = 8000;
  const wave = Float32Array.from({ length: rate * 2 }, (_, i) => Math.sin((2 * Math.PI * 220 * i) / rate) * 0.25 * Math.sin((Math.PI * i) / (rate * 2)));
  tone = URL.createObjectURL(new Blob([encodeWav(wave, rate)], { type: "audio/wav" }));
  return tone;
}

// what the recording dialog changed in this frame: saving makes the voice PROCESSING, which turns READY four seconds later; deleting clears it
let saved: number | "deleted" | null = null;

function voiceView(): InstructorVoice {
  const base = { allowed: !flag("la-voice-off"), consentText: CONSENT, previewUrl: null, error: null, updatedAt: null };
  const ready = { ...base, status: "READY" as const, previewUrl: sample(), updatedAt: "2026-11-24T02:00:00+00:00" };
  if (typeof saved === "number") return Date.now() - saved < 4000 ? { ...base, status: "PROCESSING", updatedAt: new Date(saved).toISOString() } : ready;
  if (saved === "deleted") return { ...base, status: "NONE" };
  if (flag("la-voice-ready")) return ready;
  if (flag("la-voice-processing")) return { ...base, status: "PROCESSING", updatedAt: "2026-11-24T02:00:00+00:00" };
  if (flag("la-voice-failed")) return { ...base, status: "FAILED", error: "Đoạn ghi quá ồn để nhân bản giọng.", updatedAt: "2026-11-24T02:00:00+00:00" };
  return { ...base, status: "NONE" };
}

/** CozX's drafts and builds (flow 2026-11-24-ai-lesson-authoring): the draft, its versions, the course's materials and the lesson's builds. Registered before the editor's catch-all writes. */
export function lessonAiRoutes(_ctx: FixtureContext): FixtureRoute[] {
  const DRAFTS = "/assistant/instructor/lesson-drafts";
  return [
    {
      method: "GET",
      path: DRAFTS,
      reply: (req) => {
        const lessonId = req.query.get("lessonId") ?? "l-5-3";
        return flag("la-error") ? problem(500, "The draft could not be read") : { body: { item: exists(lessonId) || drafted ? stored(lessonId) : null } };
      },
    },
    { method: "POST", path: DRAFTS, reply: () => ({ status: 202, body: { ...draft("l-5-3"), status: "DRAFTING", scenes: [], seconds: 0, unsourcedCount: 0, version: 1 } }) },
    { method: "GET", path: /^\/assistant\/instructor\/lesson-drafts\/([^/]+)$/, reply: () => ({ body: stored(current?.lessonId ?? "l-5-3") }) },
    {
      method: "GET",
      path: /^\/assistant\/instructor\/courses\/([^/]+)\/lesson-drafts$/,
      reply: () => {
        if (!(exists("l-5-3") || drafted)) return { body: { items: [] } };
        const d = stored("l-5-3");
        const progress = d.progress;
        return { body: { items: [{ id: d.id, lessonId: d.lessonId, lessonType: d.lessonType, status: d.status, version: d.version, sceneCount: d.scenes.length, seconds: d.seconds, progress, updatedAt: d.updatedAt }] } };
      },
    },
    {
      method: "GET",
      path: /^\/assistant\/instructor\/lesson-drafts\/([^/]+)\/revisions$/,
      reply: () => {
        const version = stored(current?.lessonId ?? "l-5-3").version;
        return { body: { items: VERSIONS.filter((v) => v.version <= version).map((v) => ({ ...v, sceneCount: SCENES.length, seconds: 329 })) } };
      },
    },
    {
      method: "GET",
      path: /^\/assistant\/instructor\/lesson-drafts\/([^/]+)\/revisions\/(\d+)$/,
      reply: (_req, m) => {
        const v = VERSIONS.find((item) => item.version === Number(m![2])) ?? VERSIONS[0];
        return { body: { ...v, sceneCount: SCENES.length, seconds: 329, scenes: revisionScenes(v.version) } };
      },
    },
    {
      method: "POST",
      path: /^\/assistant\/instructor\/lesson-drafts\/([^/]+)\/revisions\/(\d+)\/restore$/,
      reply: (req, m) => {
        const base = stored(current?.lessonId ?? "l-5-3");
        if ((req.body as { version: number }).version !== base.version) return problem(409, "The draft changed since you loaded it; reload it", "CONFLICT");
        const scenes = revisionScenes(Number(m![2]));
        current = { ...base, scenes, version: base.version + 1, changed: [], seconds: scenes.reduce((n, sc) => n + sc.seconds, 0) };
        return { body: current };
      },
    },
    {
      method: "PATCH",
      path: /^\/assistant\/instructor\/lesson-drafts\/([^/]+)$/,
      reply: (req) => {
        const body = req.body as DraftPatch;
        const base = stored(current?.lessonId ?? "l-5-3");
        if (body.version !== base.version) return problem(409, "The draft changed since you loaded it; reload it", "CONFLICT");
        const scenes = applyOps(base.scenes, body.ops);
        current = {
          ...base, scenes, version: base.version + 1, voice: body.voice ?? base.voice, changed: [], layoutSet: "layoutSet" in body ? body.layoutSet : base.layoutSet,
          seconds: scenes.reduce((n, s) => n + s.seconds, 0), unsourcedCount: scenes.filter((s) => s.origin === "ai" && !s.sources.length).length,
        };
        return { body: current };
      },
    },
    { method: "DELETE", path: /^\/assistant\/instructor\/lesson-drafts\/([^/]+)$/, reply: () => ({ status: 204 }) },
    { method: "GET", path: /^\/assistant\/instructor\/courses\/([^/]+)\/materials$/, reply: () => ({ body: { items: flag("la-start-bare") ? [] : MATERIALS } }) },
    { method: "GET", path: /^\/courses\/[^/]+\/lessons\/([^/]+)\/ai-builds$/, reply: (_req, m) => ok(builds(m![1])) },
    { method: "POST", path: /^\/courses\/[^/]+\/lessons\/[^/]+\/ai-builds$/, reply: () => { walk.startBuild(); return { status: 202, body: ok(build("RUNNING", { percent: 5 })).body }; } },
    { method: "POST", path: /^\/courses\/[^/]+\/lessons\/[^/]+\/ai-builds\/[^/]+\/cancel$/, reply: () => ok(build("CANCELLED", { chargedMinutes: 2 })) },
    { method: "POST", path: /^\/courses\/[^/]+\/lessons\/[^/]+\/ai-builds\/[^/]+\/attach$/, reply: () => { walk.attach(); return ok(build("ATTACHED", { percent: 100 })); } },
    { method: "GET", path: "/learning/instructor/voice", reply: () => ok(voiceView()) },
    { method: "POST", path: "/learning/instructor/voice/upload-url", reply: () => ok({ uploadUrl: "https://preview.invalid/voice.wav", fileKey: "instructor-voice/preview.wav" }) },
    { method: "PUT", path: "/learning/instructor/voice", reply: () => { saved = Date.now(); return ok(voiceView()); } },
    { method: "DELETE", path: "/learning/instructor/voice", reply: () => { saved = "deleted"; return { status: 204 }; } },
    // the editor's first lesson holds a video that came from a draft
    ...(flag("la-attached") || flag("co-done") ? [{ method: "GET", path: flag("co-done") ? /^\/courses\/c-db\/lessons\/(l-5-3)\/videos$/ : /^\/courses\/c-db\/lessons\/(l-1-1)\/videos$/, reply: (_req: unknown, m: RegExpMatchArray | null) => ok(MEDIA(m![1])) } satisfies FixtureRoute] : []),
  ];
}
