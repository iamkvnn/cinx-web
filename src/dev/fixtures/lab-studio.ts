import { previewProposal } from "@/shared/config/preview";
import type { LabAiDraft, LabSignature, LabAuthoring, LabCheckResult, LabDraft, LabDraftCase, LabRelease, LabRuntime, LabRuntimeId, LabValidation, LabValidationLanguage } from "@/shared/types/lab";
import { ok, problem } from "./envelope";
import { stubOf } from "./lab-stubs";
import type { FixtureContext, FixtureRoute } from "./types";

/**
 * The Studio side of a LAB lesson, in the shapes learning serves (`LabAuthoringResponse`, `LabCheckResponse`): lesson
 * `l-6-2` of the database course becomes "Lab: xếp hạng sách mượn nhiều nhất" while `lab-studio` is set. Every save
 * (`PUT …/lab?check=true`) derives starters and starts a check that walks QUEUED, RUNNING (the reference solution has
 * filled the expected outputs and the draft's hash has changed), then its result, one step per poll. Default: v1 live,
 * the draft changed since and checked, ready to release v2. Flags: `lab-s-new` a lab just created (empty);
 * `lab-s-checking` a check still running; `lab-s-failed` the check failed; `lab-s-compile` the reference solution does
 * not compile; `lab-s-released` the draft is what v1 published; `lab-s-program` a stdin/stdout lab; `open-lab` opens
 * the workspace. CozX drafts a lab from a description (`/assistant/lab-drafts`, bare JSON).
 */
export const LAB_STUDIO_LESSON = "l-6-2";
export const LAB_STUDIO_TITLE = "Lab: xếp hạng sách mượn nhiều nhất";

const flag = (name: string) => previewProposal(name);
const DAY = 24 * 60 * 60 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const RUNTIMES: LabRuntime[] = [
  { id: "python-3.12", label: "Python 3.12", language: "python", fileName: "solution.py", timeFactor: 1.5, functionMode: true },
  { id: "node-22-js", label: "JavaScript (Node 22)", language: "javascript", fileName: "solution.js", timeFactor: 1.5, functionMode: true },
  { id: "node-22-ts", label: "TypeScript 5", language: "typescript", fileName: "solution.ts", timeFactor: 1.5, functionMode: true },
  { id: "java-21", label: "Java 21", language: "java", fileName: "Solution.java", programFileName: "Main.java", timeFactor: 2, functionMode: true },
  { id: "cpp-gcc14", label: "C++20 (GCC 14)", language: "cpp", fileName: "main.cpp", timeFactor: 1, functionMode: true },
  { id: "postgres-16", label: "PostgreSQL 16", language: "sql", fileName: "query.sql", timeFactor: 1, functionMode: false },
];

const STATEMENT = `Thư viện số cần một **bảng xếp hạng sách mượn nhiều nhất** cho trang chủ. Bạn nhận nhật ký mượn trong tháng, mỗi dòng là mã một cuốn sách được mượn, và in ra \`k\` cuốn được mượn nhiều nhất.

### Đầu vào
- Dòng đầu: hai số \`n k\` (1 ≤ n ≤ 300 000, 1 ≤ k ≤ 50).
- \`n\` dòng tiếp theo: mã sách, gồm chữ in hoa và số, dài tối đa 12 ký tự (ví dụ \`B1024\`).

### Đầu ra
- Tối đa \`k\` dòng \`mã_sách số_lượt\`, theo số lượt giảm dần; cùng số lượt thì mã nhỏ hơn (theo thứ tự từ điển) đứng trước.

### Ví dụ
Nhật ký \`B2 B1 B2 B3 B1 B2\` với \`k = 2\`: B2 mượn 3 lượt, B1 mượn 2 lượt, nên in \`B2 3\` rồi \`B1 2\`.

> Cần cách làm cỡ O(n log n): n tới 300 000 dòng.`;

const PY_STARTER = `import sys
from collections import Counter

def top_books(codes, k):
    # TODO: trả về list (mã, số_lượt) theo số lượt giảm dần, cùng lượt thì mã tăng dần
    return []

def main():
    data = sys.stdin.read().split()
    n, k = int(data[0]), int(data[1])
    for code, count in top_books(data[2:2 + n], k):
        print(code, count)

main()
`;
const PY_SOLUTION = PY_STARTER.replace(
  "    # TODO: trả về list (mã, số_lượt) theo số lượt giảm dần, cùng lượt thì mã tăng dần\n    return []",
  "    # BEGIN SOLUTION\n    counts = Counter(codes)\n    return sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:k]\n    # END SOLUTION",
);
const JAVA_STARTER = `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer first = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(first.nextToken()), k = Integer.parseInt(first.nextToken());
        // TODO: đếm lượt mượn và in k sách mượn nhiều nhất
    }
}
`;
const JAVA_SOLUTION = JAVA_STARTER.replace(
  "        // TODO: đếm lượt mượn và in k sách mượn nhiều nhất",
  `        // BEGIN SOLUTION
        Map<String, Integer> counts = new HashMap<>();
        for (int i = 0; i < n; i++) counts.merge(in.readLine().trim(), 1, Integer::sum);
        List<Map.Entry<String, Integer>> rows = new ArrayList<>(counts.entrySet());
        rows.sort((a, b) -> b.getValue().equals(a.getValue()) ? a.getKey().compareTo(b.getKey()) : b.getValue() - a.getValue());
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < Math.min(k, rows.size()); i++) out.append(rows.get(i).getKey()).append(' ').append(rows.get(i).getValue()).append('\\n');
        System.out.print(out);
        // END SOLUTION`,
);
const CPP_STARTER = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    // TODO: đếm lượt mượn và in k sách mượn nhiều nhất
    return 0;
}
`;
const CPP_SOLUTION = CPP_STARTER.replace(
  "    // TODO: đếm lượt mượn và in k sách mượn nhiều nhất",
  `    // BEGIN SOLUTION
    unordered_map<string, int> counts;
    for (int i = 0; i < n; i++) { string code; cin >> code; counts[code]++; }
    vector<pair<string, int>> rows(counts.begin(), counts.end());
    sort(rows.begin(), rows.end(), [](auto& a, auto& b) { return a.second != b.second ? a.second > b.second : a.first < b.first; });
    for (int i = 0; i < min<int>(k, rows.size()); i++) cout << rows[i].first << ' ' << rows[i].second << '\\n';
    // END SOLUTION`,
);
const JS_STARTER = `const lines = require("fs").readFileSync(0, "utf8").trim().split("\\n");
const [n, k] = lines[0].split(" ").map(Number);
const codes = lines.slice(1, 1 + n).map((s) => s.trim());

// TODO: đếm lượt mượn và in k sách mượn nhiều nhất
`;

const CASES: LabDraftCase[] = [
  { id: "k1", name: "Ví dụ trong đề", input: "6 2\nB2\nB1\nB2\nB3\nB1\nB2", expected: "B2 3\nB1 2", visible: true, weight: 1 },
  { id: "k2", name: "Cùng số lượt, xếp theo mã", input: "4 3\nC7\nA1\nC7\nA1", expected: "A1 2\nC7 2", visible: true, weight: 1 },
  { id: "k3", name: "k lớn hơn số sách", input: "3 5\nD4\nD4\nE9", expected: "D4 2\nE9 1", visible: true, weight: 1 },
  { id: "k4", name: "Chỉ một lượt mượn", input: "1 1\nZ99", expected: "Z99 1", visible: false, weight: 1 },
  { id: "k5", name: "Mã dài 12 ký tự", input: "3 1\nABCDEFGH1234\nABCDEFGH1234\nB1", expected: "ABCDEFGH1234 2", visible: false, weight: 1 },
  { id: "k6", name: "Mã so theo từ điển, không theo số", input: "4 2\nB10\nB9\nB10\nB9", expected: "B10 2\nB9 2", visible: false, weight: 1 },
  { id: "k7", name: "Một cuốn chiếm hết tháng", input: "5 3\nH1\nH1\nH1\nH1\nH1", expected: "H1 5", visible: false, weight: 1 },
  { id: "k8", name: "300 000 lượt, 40 000 đầu sách", input: "300000 50\n… (sinh ngẫu nhiên, 2,1 MB)", expected: "B31877 41\nB04412 40\n…", visible: false, weight: 2 },
  { id: "k9", name: "300 000 lượt cùng một mã", input: "300000 1\n… (2,1 MB)", expected: "B1 300000", visible: false, weight: 2 },
  { id: "k10", name: "Nhiều sách hoà ở vị trí thứ k", input: "6 2\nQ3\nQ1\nQ2\nQ3\nQ1\nQ2", expected: "Q1 2\nQ2 2", visible: false, weight: 1 },
];

const HINTS = [
  "Đếm trước, sắp xếp sau: một bảng băm từ mã sách sang số lượt là đủ.",
  "Khoá sắp xếp có hai phần: số lượt giảm dần, rồi mã tăng dần. Nhiều ngôn ngữ cho sắp theo một bộ (−lượt, mã).",
  "Đừng sắp cả 300 000 dòng nhật ký: chỉ sắp các đầu sách sau khi đã đếm.",
];

const COMMENT: Record<LabRuntimeId, string> = { "python-3.12": "#", "node-22-js": "//", "node-22-ts": "//", "java-21": "//", "cpp-gcc14": "//", "postgres-16": "--" };

/** The learner's starter from a solution: the region between the solution markers becomes a TODO at the same indent. */
export function starterOf(solution: string, runtimeId: LabRuntimeId): string {
  const c = COMMENT[runtimeId];
  const re = new RegExp(`^([ \\t]*)${c.replace(/\//g, "\\/")} BEGIN SOLUTION[\\s\\S]*?${c.replace(/\//g, "\\/")} END SOLUTION[^\\n]*`, "gm");
  return solution.replace(re, (_m, indent: string) => (runtimeId === "python-3.12" ? `${indent}pass  # TODO: viết phần này` : `${indent}${c} TODO: viết phần này`));
}

/** What the reference solution prints for a case: the seeded answer when the input is one we know, else computed. */
const outputOf = (input: string, mode: LabDraft["mode"]) =>
  mode === "FUNCTION" ? (F_CASES.find((c) => c.input === input)?.expected ?? topBooksOf(input)) : (CASES.find((c) => c.input === input)?.expected ?? topOf(input));

// ---------- FUNCTION mode (the default since 2026-11-15): the learner writes topBooks only ----------

export const F_SIGNATURE: LabSignature = { functionName: "topBooks", params: [{ name: "codes", type: "string[]" }, { name: "k", type: "int" }], returnType: "string[]" };

const F_STATEMENT = `Thư viện số cần một **bảng xếp hạng sách mượn nhiều nhất** cho trang chủ.

### Việc cần làm
Viết hàm \`topBooks(codes, k)\`:
- \`codes\`: nhật ký mượn trong tháng, mỗi phần tử là mã một cuốn sách được mượn (1 ≤ số lượt ≤ 300 000; mã gồm chữ in hoa và số, dài tối đa 12 ký tự).
- \`k\`: số sách cần lấy (1 ≤ k ≤ 50).
- Trả về tối đa \`k\` mã sách, theo số lượt mượn giảm dần; cùng số lượt thì mã nhỏ hơn (theo thứ tự từ điển) đứng trước.

### Ví dụ
\`codes = ["B2","B1","B2","B3","B1","B2"]\`, \`k = 2\` trả về \`["B2","B1"]\`: B2 mượn 3 lượt, B1 mượn 2 lượt.

> Cần cách làm cỡ O(n log n): tới 300 000 lượt mượn.`;

const F_PY = `from collections import Counter

class Solution:
    def topBooks(self, codes: List[str], k: int) -> List[str]:
        counts = Counter(codes)
        return [code for code, _ in sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:k]]
`;
const F_JAVA = `class Solution {
    public String[] topBooks(String[] codes, int k) {
        Map<String, Integer> counts = new HashMap<>();
        for (String code : codes) counts.merge(code, 1, Integer::sum);
        return counts.entrySet().stream()
            .sorted((a, b) -> !b.getValue().equals(a.getValue()) ? b.getValue() - a.getValue() : a.getKey().compareTo(b.getKey()))
            .limit(k).map(Map.Entry::getKey).toArray(String[]::new);
    }
}
`;
const F_CPP = `class Solution {
public:
    vector<string> topBooks(vector<string>& codes, int k) {
        unordered_map<string, int> counts;
        for (auto& code : codes) counts[code]++;
        vector<pair<string, int>> rows(counts.begin(), counts.end());
        sort(rows.begin(), rows.end(), [](auto& a, auto& b) { return a.second != b.second ? a.second > b.second : a.first < b.first; });
        vector<string> out;
        for (int i = 0; i < min<int>(k, rows.size()); i++) out.push_back(rows[i].first);
        return out;
    }
};
`;

// test cases are named by position; inputs are one literal per parameter, one per line
const F_CASES: LabDraftCase[] = [
  ["[\"B2\",\"B1\",\"B2\",\"B3\",\"B1\",\"B2\"]\n2", "[\"B2\",\"B1\"]", true, 1],
  ["[\"C7\",\"A1\",\"C7\",\"A1\"]\n3", "[\"A1\",\"C7\"]", true, 1],
  ["[\"D4\",\"D4\",\"E9\"]\n5", "[\"D4\",\"E9\"]", true, 1],
  ["[\"Z99\"]\n1", "[\"Z99\"]", false, 1],
  ["[\"ABCDEFGH1234\",\"ABCDEFGH1234\",\"B1\"]\n1", "[\"ABCDEFGH1234\"]", false, 1],
  ["[\"B10\",\"B9\",\"B10\",\"B9\"]\n2", "[\"B10\",\"B9\"]", false, 1],
  ["[\"H1\",\"H1\",\"H1\",\"H1\",\"H1\"]\n3", "[\"H1\"]", false, 1],
  ["[\"B3\",\"B1\",\"B2\",\"B3\",\"B2\",\"B3\",\"B1\",\"B4\",\"B5\",\"B3\"]\n3", "[\"B3\",\"B1\",\"B2\"]", false, 2],
  ["[\"B1\",\"B1\",\"B1\",\"B1\",\"B1\",\"B1\",\"B1\",\"B1\"]\n1", "[\"B1\"]", false, 2],
  ["[\"Q3\",\"Q1\",\"Q2\",\"Q3\",\"Q1\",\"Q2\"]\n2", "[\"Q1\",\"Q2\"]", false, 1],
].map(([input, expected, visible, weight], i) => ({ id: `k${i + 1}`, name: "", input: input as string, expected: expected as string, visible: visible as boolean, weight: weight as number }));

/** What the model solution returns for a function-mode input (codes, k): the k most borrowed codes. */
function topBooksOf(input: string): string {
  const [codesText, kText] = input.split("\n");
  try {
    const codes = JSON.parse(codesText) as string[];
    const k = Number(kText) || 1;
    const counts = new Map<string, number>();
    for (const c of codes) counts.set(c, (counts.get(c) ?? 0) + 1);
    return JSON.stringify([...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, k).map(([c]) => c));
  } catch {
    return "";
  }
}

const functionMode = () => !flag("lab-s-program");

type Content = Omit<LabDraft, "contentHash" | "updatedAt">;

const hashOf = (d: Content) => {
  let h = 0;
  const s = JSON.stringify(d);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `sha256:${(h >>> 0).toString(16).padStart(8, "0")}`;
};
const stamp = (c: Content, at: string): LabDraft => ({ ...c, contentHash: hashOf(c), updatedAt: at });

function seedContent(): Content {
  if (flag("lab-s-new")) {
    return {
      lessonId: LAB_STUDIO_LESSON, kind: "CODE", grading: "IO", mode: functionMode() ? "FUNCTION" : "PROGRAM", signature: null, statement: "", estimatedMinutes: 20, passScore: 5, timeLimitMs: 2000, memoryLimitMb: 256,
      comparator: functionMode() ? "VALUE" : "TOKENS", maxSubmissions: null, referenceRuntimeId: null,
      languages: [{ runtimeId: "python-3.12", starterCode: "", starterEdited: false, solutionCode: null }],
      cases: [], hints: [],
    };
  }
  if (functionMode()) {
    return {
      lessonId: LAB_STUDIO_LESSON, kind: "CODE", grading: "IO", mode: "FUNCTION", signature: F_SIGNATURE, statement: F_STATEMENT, estimatedMinutes: 25, passScore: 8, timeLimitMs: 2000, memoryLimitMb: 256,
      comparator: "VALUE", maxSubmissions: null, referenceRuntimeId: "python-3.12",
      languages: [
        { runtimeId: "python-3.12", starterCode: stubOf(F_SIGNATURE, "python-3.12"), starterEdited: false, solutionCode: F_PY },
        { runtimeId: "java-21", starterCode: stubOf(F_SIGNATURE, "java-21"), starterEdited: false, solutionCode: F_JAVA },
        { runtimeId: "cpp-gcc14", starterCode: stubOf(F_SIGNATURE, "cpp-gcc14"), starterEdited: false, solutionCode: F_CPP },
        { runtimeId: "node-22-js", starterCode: stubOf(F_SIGNATURE, "node-22-js"), starterEdited: false, solutionCode: null },
      ],
      cases: F_CASES.map((c) => ({ ...c, expectedLocked: false })), hints: HINTS,
    };
  }
  const withStarter = (runtimeId: LabRuntimeId, solutionCode: string | null, fallback: string) => ({ runtimeId, starterCode: solutionCode ? starterOf(solutionCode, runtimeId) : fallback, starterEdited: false, solutionCode });
  return {
    lessonId: LAB_STUDIO_LESSON, kind: "CODE", grading: "IO", mode: "PROGRAM", signature: null, statement: STATEMENT, estimatedMinutes: 25, passScore: 8, timeLimitMs: 2000, memoryLimitMb: 256,
    comparator: "TOKENS", maxSubmissions: null, referenceRuntimeId: "python-3.12",
    languages: [withStarter("python-3.12", PY_SOLUTION, PY_STARTER), withStarter("java-21", JAVA_SOLUTION, JAVA_STARTER), withStarter("cpp-gcc14", CPP_SOLUTION, CPP_STARTER), withStarter("node-22-js", null, JS_STARTER)],
    cases: CASES.map((c) => ({ ...c, expectedLocked: false })), hints: HINTS,
  };
}

// ---------- the check ----------

type Outcome = "pass" | "fail" | "compile";
const outcomeNow = (): Outcome => (flag("lab-s-compile") ? "compile" : flag("lab-s-failed") ? "fail" : "pass");

const result = (passed: number, total: number, ok: boolean, slowestMs: number, failures: LabCheckResult["failures"] = [], compileOutput: string | null = null): LabCheckResult => ({ passed, total, ok, slowestMs, compileOutput, failures });
const hasSolutionIn = (l: { solutionCode: string | null }) => Boolean(l.solutionCode?.trim());

/** The check of `d`: queued (nothing run yet), running (some results), or finished as `outcome` says. */
function validationFor(d: LabDraft, outcome: Outcome, at: string, step: "QUEUED" | "RUNNING" | "DONE", id = `v-${Math.random().toString(36).slice(2, 8)}`): LabValidation {
  const total = d.cases.length;
  const finished = step === "DONE";
  const languages: LabValidationLanguage[] = d.languages.map((l) => {
    const has = hasSolutionIn(l);
    if (!finished) return { runtimeId: l.runtimeId, hasSolution: has, starter: null, solution: null };
    const starterPasses = outcome === "fail" && l.runtimeId === "cpp-gcc14" ? total : l.runtimeId === "python-3.12" ? Math.min(1, total - 1) : 0;
    const starter = result(starterPasses, total, starterPasses < total, 80);
    if (!has) return { runtimeId: l.runtimeId, hasSolution: false, starter, solution: null };
    if (outcome === "compile" && l.runtimeId === "java-21") return { runtimeId: l.runtimeId, hasSolution: true, starter, solution: result(0, total, false, 0, [], "Main.java:12: error: ';' expected\n        counts.merge(in.readLine().trim(), 1, Integer::sum)\n                                                          ^\n1 error") };
    if (outcome === "fail" && l.runtimeId === "java-21") {
      return { runtimeId: l.runtimeId, hasSolution: true, starter, solution: result(total - 2, total, false, 4000, [{ caseId: "k6", status: "WRONG_ANSWER", stdout: d.mode === "FUNCTION" ? "[\"B9\",\"B10\"]" : "B9 2\nB10 2" }, { caseId: "k8", status: "TIME_LIMIT", stdout: null }]) };
    }
    return { runtimeId: l.runtimeId, hasSolution: true, starter, solution: result(total, total, true, l.runtimeId === "java-21" ? 612 : l.runtimeId === "python-3.12" ? 418 : 96) };
  });
  const status = !finished ? step : languages.every((l) => l.starter?.ok && (!l.hasSolution || l.solution?.ok)) ? "PASSED" : "FAILED";
  const issues: LabValidation["issues"] = outcome === "compile" && finished ? [{ code: "REFERENCE_COMPILE_ERROR", runtimeId: "java-21", caseId: null, caseStatus: null, detail: null }] : [];
  return { id, contentHash: d.contentHash, status, issues, languages, startedAt: at, finishedAt: finished ? at : null };
}

/** A check that fails before any run, as learning does for a lab with no tests or no reference solution. */
function refused(d: LabDraft, code: "NO_TESTS" | "NO_REFERENCE_SOLUTION", at: string): LabValidation {
  return { id: `v-${Math.random().toString(36).slice(2, 8)}`, contentHash: d.contentHash, status: "FAILED", issues: [{ code, runtimeId: null, caseId: null, caseStatus: null, detail: null }], languages: [], startedAt: at, finishedAt: at };
}

// ---------- the store: one lab per page load ----------

/** A running check: its first poll finds the reference solution done (expected outputs filled, draft re-hashed), its second the result. */
interface Job { id: string; polls: number; filled: LabDraft; outcome: Outcome }

let state: LabAuthoring | null = null;
let job: Job | null = null;
let caseSeq = 0;

function authoring(): LabAuthoring {
  if (state) return state;
  const draft = stamp(seedContent(), ago(flag("lab-s-new") ? 60_000 : 2 * 60 * 60 * 1000));
  if (flag("lab-s-new")) return (state = { draft, validation: null, releases: [] });
  const v1: LabRelease = { id: "r-1", version: 1, contentHash: "sha256:0b1d9e42", status: "PUBLISHED", createdAt: ago(12 * DAY), publishedAt: ago(12 * DAY), learners: 38 };
  if (flag("lab-s-checking")) return (state = { draft, validation: validationFor(draft, "pass", ago(30_000), "RUNNING"), releases: [v1] });
  if (flag("lab-s-failed") || flag("lab-s-compile")) return (state = { draft, validation: validationFor(draft, outcomeNow(), ago(20 * 60_000), "DONE"), releases: [v1] });
  if (flag("lab-s-released")) return (state = { draft, validation: validationFor(draft, "pass", ago(12 * DAY), "DONE"), releases: [{ ...v1, contentHash: draft.contentHash }] });
  return (state = { draft, validation: validationFor(draft, "pass", ago(2 * 60 * 60 * 1000), "DONE"), releases: [v1] });
}

/** The server's null name and expected output for a test the author left blank. */
const wire = (a: LabAuthoring) => ({ ...a, draft: { ...a.draft, cases: a.draft.cases.map((c) => ({ ...c, name: c.name || null, expected: c.expected || null })) } });

interface Sent extends Omit<Content, "cases" | "lessonId" | "kind" | "grading"> { cases: { id: string; name: string | null; input: string; expected: string | null; visible: boolean; weight: number; expectedLocked: boolean }[] }

/** What a save does: unknown test ids get new ones, starters are derived, the check starts. */
function save(sent: Sent, check: boolean) {
  const cur = authoring();
  const known = new Map(cur.draft.cases.map((c) => [c.id, c]));
  const at = new Date().toISOString();
  const cases: DraftCase[] = sent.cases.map((c) => {
    const id = known.has(c.id) ? c.id : `sv${++caseSeq}`;
    // an unlocked expected output survives only while its input is unchanged
    const kept = known.get(c.id);
    const expected = c.expectedLocked ? (c.expected ?? "") : kept && kept.input === c.input ? kept.expected : "";
    return { id, name: c.name ?? "", input: c.input, expected, visible: c.visible, weight: c.weight, expectedLocked: c.expectedLocked };
  });
  const languages = sent.languages.map((l) => (l.starterEdited ? l
    : sent.mode === "FUNCTION" ? (sent.signature ? { ...l, starterCode: stubOf(sent.signature, l.runtimeId) } : l)
    : l.solutionCode ? { ...l, starterCode: starterOf(l.solutionCode, l.runtimeId) } : l));
  const comparator = sent.mode === "FUNCTION" ? "VALUE" as const : sent.comparator === "VALUE" ? "TOKENS" as const : sent.comparator;
  const content: Content = { ...sent, lessonId: LAB_STUDIO_LESSON, kind: "CODE", grading: "IO", comparator, languages, cases, hints: sent.hints.filter((h) => h.trim()) };
  const draft = stamp(content, at);
  if (!check) {
    state = { ...cur, draft };
    return state;
  }
  const solved = languages.some(hasSolutionIn);
  if (!cases.length || (!solved && cases.some((c) => !c.expectedLocked))) {
    state = { ...cur, draft, validation: refused(draft, cases.length ? "NO_REFERENCE_SOLUTION" : "NO_TESTS", at) };
    job = null;
    return state;
  }
  const filled = stamp({ ...content, cases: cases.map((c) => (c.expectedLocked || !c.input.trim() ? c : { ...c, expected: outputOf(c.input, sent.mode) })) }, at);
  const v = validationFor(draft, outcomeNow(), at, "QUEUED");
  job = { id: v.id, polls: 0, filled, outcome: outcomeNow() };
  state = { ...cur, draft, validation: v };
  return state;
}

type DraftCase = LabDraftCase;

const PATH = `/courses/c-db/lessons/${LAB_STUDIO_LESSON}/lab`;
const aiDrafts = new Map<string, LabAiDraft>();
const aiPolls = new Map<string, number>();

/** The lab authoring endpoints of lesson `l-6-2` while the Studio lab design preview is shown. */
export function labStudioRoutes(_ctx: FixtureContext): FixtureRoute[] {
  if (!flag("lab-studio")) return [];
  return [
    { method: "GET", path: "/courses/lab-runtimes", reply: () => ok(RUNTIMES) },
    { method: "GET", path: PATH, reply: () => ok(wire(authoring())) },
    {
      method: "POST",
      path: PATH,
      reply: () => {
        if (state) return problem(409, "The lab already exists", "RESOURCE_ALREADY_EXISTS");
        state = { draft: stamp({ ...seedContent(), statement: "", languages: [], cases: [], hints: [], signature: null }, new Date().toISOString()), validation: null, releases: [] };
        return { status: 201, body: { success: true, data: wire(state) } };
      },
    },
    {
      method: "PUT",
      path: PATH,
      reply: (req) => ok(wire(save(req.body as Sent, req.query.get("check") !== "false"))),
    },
    {
      method: "GET",
      path: `${PATH}/validation`,
      reply: () => {
        const cur = authoring();
        const v = cur.validation;
        if (!v || !job || job.id !== v.id) return ok(v);
        job.polls += 1;
        if (job.polls === 1) {
          // the reference solution has filled the expected outputs: the draft has a new hash and so has the check
          state = { ...cur, draft: job.filled, validation: { ...validationFor(job.filled, job.outcome, v.startedAt, "RUNNING", v.id) } };
        } else {
          state = { ...cur, validation: validationFor(job.filled, job.outcome, v.startedAt, "DONE", v.id) };
          job = null;
        }
        return ok(state.validation);
      },
    },
    { method: "GET", path: `${PATH}/releases`, reply: () => ok(authoring().releases) },
    {
      method: "POST",
      path: `${PATH}/releases`,
      reply: (req) => {
        const cur = authoring();
        const { contentHash } = req.body as { contentHash: string };
        if (contentHash !== cur.draft.contentHash) return problem(409, "The draft changed since this check", "EDIT_CONFLICT");
        if (cur.validation?.status !== "PASSED" || cur.validation.contentHash !== contentHash) return problem(409, "The check of this content has not passed", "LAB_CHECK_NOT_PASSED");
        const at = new Date().toISOString();
        const release: LabRelease = { id: `r-${cur.releases.length + 1}`, version: cur.releases.length + 1, contentHash, status: "PUBLISHED", createdAt: at, publishedAt: at, learners: 0 };
        state = { ...cur, releases: [release, ...cur.releases.map((r) => ({ ...r, status: "RETIRED" as const }))] };
        return { status: 201, body: { success: true, data: release } };
      },
    },
    // CozX (assistant): bare JSON, 202 on start, then polled
    {
      method: "POST",
      path: "/assistant/lab-drafts",
      reply: (req) => {
        const body = req.body as { courseId: string; lessonId: string; prompt: string; runtimeId: LabRuntimeId; mode?: "FUNCTION" | "PROGRAM" };
        const fn = body.mode ? body.mode === "FUNCTION" : functionMode();
        const draft: LabAiDraft = {
          id: `ai-${Math.random().toString(36).slice(2, 8)}`,
          status: "QUEUED",
          statement: fn ? F_STATEMENT : STATEMENT,
          runtimeId: body.runtimeId,
          ...(fn
            ? { mode: "FUNCTION" as const, signature: F_SIGNATURE, solutionCode: body.runtimeId === "java-21" ? F_JAVA : body.runtimeId === "cpp-gcc14" ? F_CPP : F_PY, cases: F_CASES.map((c) => ({ name: "", input: c.input, visible: c.visible })) }
            : { mode: "PROGRAM" as const, signature: null, solutionCode: body.runtimeId === "java-21" ? JAVA_SOLUTION : body.runtimeId === "cpp-gcc14" ? CPP_SOLUTION : PY_SOLUTION, cases: CASES.map((c) => ({ name: c.name, input: c.input, visible: c.visible })) }),
          hints: HINTS,
          courseId: body.courseId,
          lessonId: body.lessonId,
          error: null,
          reason: null,
          createdAt: new Date().toISOString(),
        };
        aiDrafts.set(draft.id, draft);
        aiPolls.set(draft.id, 0);
        return { status: 202, body: { ...draft, statement: "", solutionCode: "", signature: null, cases: [], hints: [] } };
      },
    },
    {
      method: "GET",
      path: /^\/assistant\/lab-drafts\/([^/]+)$/,
      reply: (_req, m) => {
        const d = aiDrafts.get(m![1]);
        if (!d) return problem(404, "Draft not found");
        const n = (aiPolls.get(d.id) ?? 0) + 1;
        aiPolls.set(d.id, n);
        const empty = { ...d, statement: "", solutionCode: "", signature: null, cases: [], hints: [] };
        // CozX takes a few seconds: running for three polls, then the proposal
        if (n < 4) return { body: { ...empty, status: "RUNNING" } };
        return { body: { ...d, status: "PASSED" } };
      },
    },
  ];
}

/** What the model solution prints for an input the author typed: the counts, most first. */
function topOf(input: string): string {
  const [head, ...rest] = input.trim().split("\n");
  const k = Number(head?.split(/\s+/)[1] ?? 1) || 1;
  const counts = new Map<string, number>();
  for (const code of rest.map((s) => s.trim()).filter(Boolean)) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, k).map(([c, n]) => `${c} ${n}`).join("\n");
}
