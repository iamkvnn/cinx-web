/**
 * Values of a function-mode LAB test case, written the LeetCode way: one JSON-like literal per parameter, one
 * parameter per line. Trees are level order with `null` for a missing child; a linked list is written as an array.
 */

import i18n from "@/shared/i18n";

const tv = (key: string, options?: Record<string, unknown>) => i18n.t(`lab.values.${key}`, { ns: "player", ...options });

export type LabScalarType = "int" | "long" | "double" | "bool" | "string" | "char";
export type LabValueType =
  | LabScalarType
  | `${LabScalarType}[]`
  | "int[][]" | "string[][]" | "char[][]"
  | "ListNode" | "TreeNode";

export const LAB_VALUE_TYPES: { type: LabValueType; example: string }[] = [
  { type: "int", example: "9" },
  { type: "long", example: "3000000000" },
  { type: "double", example: "2.5" },
  { type: "bool", example: "true" },
  { type: "string", example: "\"abc\"" },
  { type: "char", example: "\"a\"" },
  { type: "int[]", example: "[2,7,11,15]" },
  { type: "long[]", example: "[1,3000000000]" },
  { type: "double[]", example: "[1.5,2]" },
  { type: "bool[]", example: "[true,false]" },
  { type: "string[]", example: "[\"B2\",\"B1\"]" },
  { type: "char[]", example: "[\"a\",\"b\"]" },
  { type: "int[][]", example: "[[480,540],[600,660]]" },
  { type: "string[][]", example: "[[\"a\",\"b\"],[\"c\"]]" },
  { type: "char[][]", example: "[[\"1\",\"0\"],[\"0\",\"1\"]]" },
  { type: "ListNode", example: "[1,2,3]" },
  { type: "TreeNode", example: "[3,9,20,null,null,15,7]" },
];

export const exampleOf = (type: LabValueType) => LAB_VALUE_TYPES.find((t) => t.type === type)?.example ?? "";

export interface LabParam {
  name: string;
  type: LabValueType;
}

export type LabCheck = { ok: true; value: unknown } | { ok: false; error: string };

const INT32 = 2 ** 31;

function checkScalar(v: unknown, type: LabScalarType): string | null {
  switch (type) {
    case "int": return Number.isInteger(v) && Math.abs(v as number) <= INT32 ? null : tv("needInt");
    case "long": return Number.isInteger(v) ? null : tv("needLong");
    case "double": return typeof v === "number" ? null : tv("needDouble");
    case "bool": return typeof v === "boolean" ? null : tv("needBool");
    case "string": return typeof v === "string" ? null : tv("needString");
    case "char": return typeof v === "string" && [...v].length === 1 ? null : tv("needChar");
  }
}

function checkValue(v: unknown, type: LabValueType): string | null {
  if (type === "ListNode") return Array.isArray(v) && v.every((x) => Number.isInteger(x)) ? null : tv("needList");
  if (type === "TreeNode") return Array.isArray(v) && v.every((x) => x === null || Number.isInteger(x)) && (v.length === 0 || v[0] !== null) ? null : tv("needTree");
  if (type.endsWith("[][]")) {
    const inner = type.slice(0, -4) as LabScalarType;
    if (!Array.isArray(v)) return tv("needMatrix", { type });
    for (const row of v) {
      if (!Array.isArray(row)) return tv("needMatrix", { type });
      for (const x of row) if (checkScalar(x, inner)) return tv("elementMustBe", { type: inner });
    }
    return null;
  }
  if (type.endsWith("[]")) {
    const inner = type.slice(0, -2) as LabScalarType;
    if (!Array.isArray(v)) return tv("needArray", { type });
    for (const x of v) if (checkScalar(x, inner)) return tv("elementMustBe", { type: inner });
    return null;
  }
  return checkScalar(v, type as LabScalarType);
}

/** Reads one literal and checks it against its declared type. */
export function parseValue(text: string, type: LabValueType): LabCheck {
  const t = text.trim();
  if (!t) return { ok: false, error: tv("empty") };
  let v: unknown;
  try {
    v = JSON.parse(t);
  } catch {
    return { ok: false, error: tv("unreadable", { example: exampleOf(type) }) };
  }
  const error = checkValue(v, type);
  return error ? { ok: false, error } : { ok: true, value: v };
}

/** One problem in a test case's input text, by line (1-based). */
export interface LabInputIssue {
  line: number;
  param: string | null;
  message: string;
  /** The line for this parameter is not there at all. */
  missing?: boolean;
}

/** Splits a test case's input into one literal per parameter (blank lines ignored). */
export const argsOf = (input: string) => input.split("\n").map((l) => l.trim()).filter(Boolean);

/** Checks a whole input against the signature: one line per parameter, each of its type. */
export function checkInput(input: string, params: LabParam[]): LabInputIssue[] {
  const lines = argsOf(input);
  const issues: LabInputIssue[] = [];
  params.forEach((p, i) => {
    const line = lines[i];
    if (line === undefined) issues.push({ line: i + 1, param: p.name, message: tv("missingLine", { name: p.name, type: p.type }), missing: true });
    else {
      const r = parseValue(line, p.type);
      if (!r.ok) issues.push({ line: i + 1, param: p.name, message: `${p.name}: ${r.error}` });
    }
  });
  if (lines.length > params.length) issues.push({ line: params.length + 1, param: null, message: tv("extraLines", { extra: lines.length - params.length, count: params.length }) });
  return issues;
}

/** A pasted block of many test cases: separated by a line `---`; inside one, an optional `===` line splits input from expected. */
export function splitPasted(text: string): { input: string; expected: string }[] {
  return splitOnLine(text, "---")
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const [input, expected = ""] = splitOnLine(block, "===");
      return { input: input.trim(), expected: expected.trim() };
    });
}

/** Splits text at every line that is only `marker` (blanks around allowed); linear, unlike a multiline regex. */
function splitOnLine(text: string, marker: string): string[] {
  const parts: string[][] = [[]];
  for (const line of text.split(/\r?\n|\r/)) {
    if (line.trim() === marker) parts.push([]);
    else parts[parts.length - 1].push(line);
  }
  return parts.map((lines) => lines.join("\n"));
}

/** "slots = [[480,540],[600,660]]" — the input shown on one line, by parameter. */
export function describeArgs(input: string, params: LabParam[]): string {
  const lines = argsOf(input);
  return params.map((p, i) => `${p.name} = ${lines[i] ?? "?"}`).join(", ");
}
