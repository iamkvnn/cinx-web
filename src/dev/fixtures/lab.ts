import { previewProposal } from "@/shared/config/preview";
import { CURRICULUM } from "@/dev/gallery/mocks/learner";
import type { LabAttempt, LabAttemptSummary, LabCaseResult, LabLanguage, LabRuntimeId, LabSignature, LabView, LabVisibleCase } from "@/shared/types/lab";
import { stubOf } from "./lab-stubs";
import { ok, problem } from "./envelope";
import type { FixtureContext, FixtureRoute } from "./types";

/**
 * A LAB lesson on the lesson `l8` of "React 19 thực chiến", in the shapes learning serves (`LabLearnerResponse`,
 * `LabAttemptResponse`). Flags: `lab` turns `l8` into the lab; `lab-fresh` no attempt yet; `lab-pass` submissions pass;
 * `lab-compile` every attempt fails to compile; `lab-quota` no run left this month; `lab-unreleased` the lab has no
 * released version (404); `lab-open-<running|passed|failed|compile>` opens a ready-made attempt in the console.
 */
export const LAB_LESSON_ID = "l8";
export const LAB_TITLE = "Lab: gộp các ca học trùng giờ";

const STATEMENT = `Bạn đang viết phần **lịch học trong tuần** của cinx. Mỗi ca học là một khoảng \`[bắt đầu, kết thúc]\` tính bằng phút kể từ 0 giờ. Học viên hay đặt các ca chồng lên nhau, nên trước khi vẽ lịch cần **gộp mọi ca chồng hoặc chạm nhau** thành một.

Hai ca \`[a, b]\` và \`[c, d]\` được gộp khi \`c ≤ b\` (ca sau bắt đầu trước hoặc đúng lúc ca trước kết thúc).

### Việc cần làm
Viết hàm \`merge(slots)\`:
- \`slots\`: danh sách các ca \`[bắt_đầu, kết_thúc]\`, **chưa được sắp xếp** (1 ≤ số ca ≤ 200 000; 0 ≤ bắt_đầu < kết_thúc ≤ 10 080).
- Trả về danh sách các ca sau khi gộp, theo thứ tự tăng dần của giờ bắt đầu.

### Ví dụ
\`slots = [[480,540],[600,660],[510,600]]\` trả về \`[[480,660]]\`: ca 480–540 và 510–600 chồng nhau nên thành 480–600; ca 600–660 chạm 600 nên cũng gộp vào.

> Gợi ý độ phức tạp: tới 200 000 ca, nên cần cách làm cỡ O(n log n).`;

export const LAB_SIGNATURE: LabSignature = { functionName: "merge", params: [{ name: "slots", type: "int[][]" }], returnType: "int[][]" };

const LANGUAGES: LabLanguage[] = [
  { runtimeId: "python-3.12", label: "Python 3.12", fileName: "solution.py", starterCode: stubOf(LAB_SIGNATURE, "python-3.12") },
  { runtimeId: "node-22-js", label: "JavaScript (Node 22)", fileName: "solution.js", starterCode: stubOf(LAB_SIGNATURE, "node-22-js") },
  { runtimeId: "node-22-ts", label: "TypeScript 5", fileName: "solution.ts", starterCode: stubOf(LAB_SIGNATURE, "node-22-ts") },
  { runtimeId: "java-21", label: "Java 21", fileName: "Solution.java", starterCode: stubOf(LAB_SIGNATURE, "java-21") },
  { runtimeId: "cpp-gcc14", label: "C++20 (GCC 14)", fileName: "solution.cpp", starterCode: stubOf(LAB_SIGNATURE, "cpp-gcc14") },
];

// test cases are named by position; the learner sees the visible ones whole
const VISIBLE: LabVisibleCase[] = [
  { id: "c1", name: null, input: "[[480,540],[600,660],[510,600]]", expected: "[[480,660]]" },
  { id: "c2", name: null, input: "[[1200,1260],[420,480]]", expected: "[[420,480],[1200,1260]]" },
  { id: "c3", name: null, input: "[[300,900],[360,420],[880,960]]", expected: "[[300,960]]" },
];
const HIDDEN = [null, null, null, null, null, null, null];
const WRONG_C1 = "[[480,600],[600,660]]";

// the learner's code so far: the merge loop with the touching case (c ≤ b) written as c < b
const WORK_PY = `class Solution:
    def merge(self, slots: List[List[int]]) -> List[List[int]]:
        slots.sort()
        merged = []
        for start, end in slots:
            if merged and start < merged[-1][1]:
                merged[-1][1] = max(merged[-1][1], end)
            else:
                merged.append([start, end])
        return merged
`;

const flag = (name: string) => previewProposal(name);
const fresh = () => flag("lab-fresh");

let submissions = 2;
let best: number | null = 7;
const HISTORY: LabAttemptSummary[] = [
  { id: "la-2", purpose: "SUBMIT", runtimeId: "python-3.12", status: "DONE", score: 7, passed: false, passedCases: 7, totalCases: 10, createdAt: "2026-10-14T01:41:00" },
  { id: "la-1", purpose: "SUBMIT", runtimeId: "python-3.12", status: "DONE", score: 4, passed: false, passedCases: 4, totalCases: 10, createdAt: "2026-10-14T01:22:00" },
];

// in "lab-pass" the learner has already passed once, so history and best score agree
const PASSED_ROW: LabAttemptSummary = { id: "la-0", purpose: "SUBMIT", runtimeId: "python-3.12", status: "DONE", score: 10, passed: true, passedCases: 10, totalCases: 10, createdAt: "2026-10-14T01:56:00" };

function view(): LabView {
  const passed = flag("lab-pass") || (!fresh() && (best ?? 0) >= 8);
  return {
    lessonId: LAB_LESSON_ID,
    releaseId: "lr-3",
    statement: STATEMENT,
    mode: "FUNCTION",
    signature: LAB_SIGNATURE,
    estimatedMinutes: 25,
    passScore: 8,
    timeLimitMs: 2000,
    memoryLimitMb: 256,
    comparator: "VALUE",
    languages: LANGUAGES,
    visibleCases: VISIBLE,
    hiddenCaseCount: HIDDEN.length,
    hints: [
      "Sắp xếp các ca theo giờ bắt đầu trước, khi đó chỉ cần so mỗi ca với ca vừa gộp xong.",
      "Hai ca chạm nhau đúng một phút (kết thúc 600, bắt đầu 600) vẫn phải gộp: điều kiện là c ≤ b, không phải c < b.",
      "Sắp xếp một lần rồi duyệt một lượt là đủ O(n log n); đừng so mọi cặp ca với nhau.",
    ],
    maxSubmissions: null,
    submissionsUsed: fresh() ? 0 : submissions,
    bestScore: fresh() ? null : flag("lab-pass") ? 10 : best,
    passed,
    workspace: fresh() ? {} : { "python-3.12": WORK_PY },
    lastRuntimeId: fresh() ? null : "python-3.12",
    runsLeftThisMonth: flag("lab-quota") ? 0 : 263,
  };
}

// an attempt answers QUEUED, then RUNNING, then its result, one step per poll
type Pending = { attempt: LabAttempt; polls: number };
const pending = new Map<string, Pending>();
let seq = 3;

const caseRow = (c: LabVisibleCase, status: LabCaseResult["status"], timeMs: number, stdout?: string): LabCaseResult => ({
  caseId: c.id, name: c.name, visible: true, status, timeMs, memoryKb: 9400, weight: 1, input: c.input, expected: c.expected, stdout: stdout ?? (status === "PASSED" ? c.expected : undefined),
});
const hiddenRow = (name: string | null, i: number, status: LabCaseResult["status"], timeMs: number): LabCaseResult => ({
  caseId: `h${i + 1}`, name, visible: false, status, timeMs, memoryKb: status === "TIME_LIMIT" ? 61200 : 9800 + i * 300, weight: 1,
});

/** `fixed` builds a ready-made attempt: its id, its outcome, and no change to the learner's counters. */
interface Fixed { id: string; pass?: boolean; compile?: boolean }

function resultOf(purpose: "RUN" | "SUBMIT", runtimeId: LabRuntimeId, customInput: string | null, fixed?: Fixed): LabAttempt {
  const base = { id: fixed?.id ?? `la-${seq++}`, lessonId: LAB_LESSON_ID, purpose, runtimeId, status: "DONE" as const, createdAt: new Date().toISOString(), finishedAt: new Date().toISOString(), customInput, customOutput: null, compileOutput: null };
  if (fixed?.compile ?? flag("lab-compile")) {
    return { ...base, outcome: "COMPILE_ERROR", compileOutput: `  File "solution.py", line 7\n    if merged and start < merged[-1][1]\n                                        ^\nSyntaxError: expected ':'`, cases: [], score: purpose === "SUBMIT" ? 0 : null, passed: purpose === "SUBMIT" ? false : null };
  }
  const pass = fixed?.pass ?? flag("lab-pass");
  if (customInput !== null) {
    // the program as written: right on the examples except where two slots touch (the c < b bug)
    const known = VISIBLE.find((c) => c.input.trim() === customInput.trim());
    const output = known ? (known.id === "c1" && !pass ? WRONG_C1 : known.expected) : "[[480,660]]";
    return { ...base, outcome: "OK", customOutput: output, cases: [], score: null, passed: null };
  }
  const visible = [
    caseRow(VISIBLE[0], pass ? "PASSED" : "WRONG_ANSWER", 41, pass ? undefined : WRONG_C1),
    caseRow(VISIBLE[1], "PASSED", 38),
    caseRow(VISIBLE[2], "PASSED", 40),
  ];
  if (purpose === "RUN") return { ...base, outcome: "OK", cases: visible, score: null, passed: null };
  const statuses: LabCaseResult["status"][] = pass ? HIDDEN.map(() => "PASSED") : ["PASSED", "WRONG_ANSWER", "PASSED", "TIME_LIMIT", "PASSED", "PASSED", "PASSED"];
  const hidden = HIDDEN.map((name, i) => hiddenRow(name, i, statuses[i], statuses[i] === "TIME_LIMIT" ? 2000 : 44 + i * 9));
  const cases = [...visible, ...hidden];
  const score = Math.round((cases.filter((c) => c.status === "PASSED").length / cases.length) * 100) / 10;
  if (!fixed) {
    submissions += 1;
    best = Math.max(best ?? 0, score);
  }
  // hidden cases count toward the score and never leave the server
  return { ...base, outcome: "OK", cases: visible, score, passed: score >= 8 };
}

function start(purpose: "RUN" | "SUBMIT", body: { runtimeId: LabRuntimeId; customInput?: string }) {
  if (flag("lab-quota")) return problem(400, "Monthly lab runs used up", "QUOTA_EXCEEDED");
  const done = resultOf(purpose, body.runtimeId, body.customInput ?? null);
  const queued: LabAttempt = { ...done, status: "QUEUED", outcome: null, cases: [], score: null, passed: null, finishedAt: null, customOutput: null, compileOutput: null };
  pending.set(done.id, { attempt: done, polls: 0 });
  return ok(queued);
}

// attempts a frame can open at once (`lab-open-<name>`): in flight, passed, failed on a sample, compile error
const READY: Record<string, () => LabAttempt> = {
  "pv-running": () => ({ ...resultOf("SUBMIT", "python-3.12", null, { id: "pv-running" }), status: "RUNNING", outcome: null, cases: [], score: null, passed: null, finishedAt: null }),
  "pv-passed": () => resultOf("SUBMIT", "python-3.12", null, { id: "pv-passed", pass: true }),
  "pv-failed": () => resultOf("SUBMIT", "python-3.12", null, { id: "pv-failed", pass: false }),
  "pv-compile": () => resultOf("SUBMIT", "python-3.12", null, { id: "pv-compile", compile: true }),
};

/** The learner's LAB lesson: view, workspace, runs and submissions that settle after two polls, history. */
export function labRoutes(_ctx: FixtureContext): FixtureRoute[] {
  if (!flag("lab")) return [];
  return [
    // the course's l8 becomes the lab
    {
      method: "GET",
      path: "/courses/c-react/curriculum",
      reply: () => ok({ ...CURRICULUM, sections: (CURRICULUM.sections ?? []).map((sec) => ({ ...sec, lessons: (sec.lessons ?? []).map((l) => (l.id === LAB_LESSON_ID ? { ...l, title: LAB_TITLE, duration: 25, lessonType: "LAB" as const } : l)) })) }),
    },
    { method: "GET", path: `/assessments/labs/${LAB_LESSON_ID}`, reply: () => (flag("lab-unreleased") ? problem(404, "This lab has no released version") : ok(view())) },
    { method: "PUT", path: `/assessments/labs/${LAB_LESSON_ID}/workspace`, reply: () => ok(null) },
    { method: "POST", path: `/assessments/labs/${LAB_LESSON_ID}/runs`, reply: (req) => start("RUN", req.body as { runtimeId: LabRuntimeId; customInput?: string }) },
    { method: "POST", path: `/assessments/labs/${LAB_LESSON_ID}/submissions`, reply: (req) => start("SUBMIT", req.body as { runtimeId: LabRuntimeId }) },
    {
      method: "GET",
      path: /^\/assessments\/lab-attempts\/([^/]+)$/,
      reply: (_req, m) => {
        const ready = READY[m![1]];
        if (ready) return ok(ready());
        const p = pending.get(m![1]);
        if (!p) return problem(404, "Attempt not found");
        p.polls += 1;
        if (p.polls === 1) return ok<LabAttempt>({ ...p.attempt, status: "QUEUED", outcome: null, cases: [], score: null, passed: null, finishedAt: null, customOutput: null, compileOutput: null });
        if (p.polls === 2) return ok<LabAttempt>({ ...p.attempt, status: "RUNNING", outcome: null, cases: [], score: null, passed: null, finishedAt: null, customOutput: null, compileOutput: null });
        return ok(p.attempt);
      },
    },
    { method: "GET", path: `/assessments/labs/${LAB_LESSON_ID}/attempts`, reply: () => ok(fresh() ? [] : flag("lab-pass") ? [PASSED_ROW, ...HISTORY] : HISTORY) },
  ];
}
