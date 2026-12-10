import type { LabRuntimeId, LabSignature, LabValueType } from "@/shared/types/lab";

/**
 * What the server will generate for a FUNCTION-mode lab: each language's stub (the only code the learner sees, as on
 * LeetCode). The hidden driver that reads the input and prints the result is not shown anywhere. Fixture-only copy.
 */

const PY: Record<string, string> = { int: "int", long: "int", double: "float", bool: "bool", string: "str", char: "str", ListNode: "Optional[ListNode]", TreeNode: "Optional[TreeNode]" };
const JAVA: Record<string, string> = { int: "int", long: "long", double: "double", bool: "boolean", string: "String", char: "char", ListNode: "ListNode", TreeNode: "TreeNode" };
const CPP: Record<string, string> = { int: "int", long: "long long", double: "double", bool: "bool", string: "string", char: "char", ListNode: "ListNode*", TreeNode: "TreeNode*" };
const TS: Record<string, string> = { int: "number", long: "number", double: "number", bool: "boolean", string: "string", char: "string", ListNode: "ListNode | null", TreeNode: "TreeNode | null" };

const depth = (t: LabValueType) => (t.endsWith("[][]") ? 2 : t.endsWith("[]") ? 1 : 0);
const base = (t: LabValueType) => t.replace(/\[\]/g, "");

function typeIn(runtimeId: LabRuntimeId, t: LabValueType, param: boolean): string {
  const b = base(t);
  const d = depth(t);
  switch (runtimeId) {
    case "python-3.12": return d === 0 ? PY[b] : `${"List[".repeat(d)}${PY[b]}${"]".repeat(d)}`;
    case "java-21": return `${JAVA[b]}${"[]".repeat(d)}`;
    case "cpp-gcc14": {
      const inner = d === 0 ? CPP[b] : `${"vector<".repeat(d)}${CPP[b]}${">".repeat(d)}`;
      return param && (d > 0 || b === "string") ? `${inner}&` : inner;
    }
    default: return d === 0 ? TS[b] : `${TS[b]}${"[]".repeat(d)}`;
  }
}

const usesNodes = (s: LabSignature) => [s.returnType, ...s.params.map((p) => p.type)].some((t) => t === "ListNode" || t === "TreeNode");

/** The learner's starter for one language: the function, empty, in LeetCode's shape. */
export function stubOf(s: LabSignature, runtimeId: LabRuntimeId): string {
  const f = s.functionName;
  switch (runtimeId) {
    case "python-3.12": {
      const args = s.params.map((p) => `${p.name}: ${typeIn(runtimeId, p.type, true)}`).join(", ");
      return `class Solution:\n    def ${f}(self, ${args}) -> ${typeIn(runtimeId, s.returnType, false)}:\n        \n`;
    }
    case "java-21": {
      const args = s.params.map((p) => `${typeIn(runtimeId, p.type, true)} ${p.name}`).join(", ");
      return `class Solution {\n    public ${typeIn(runtimeId, s.returnType, false)} ${f}(${args}) {\n        \n    }\n}\n`;
    }
    case "cpp-gcc14": {
      const args = s.params.map((p) => `${typeIn(runtimeId, p.type, true)} ${p.name}`).join(", ");
      return `class Solution {\npublic:\n    ${typeIn(runtimeId, s.returnType, false)} ${f}(${args}) {\n        \n    }\n};\n`;
    }
    case "node-22-js": {
      const doc = s.params.map((p) => ` * @param {${typeIn(runtimeId, p.type, true)}} ${p.name}`).join("\n");
      return `/**\n${doc}\n * @return {${typeIn(runtimeId, s.returnType, false)}}\n */\nvar ${f} = function(${s.params.map((p) => p.name).join(", ")}) {\n    \n};\n`;
    }
    case "node-22-ts": {
      const args = s.params.map((p) => `${p.name}: ${typeIn(runtimeId, p.type, true)}`).join(", ");
      return `function ${f}(${args}): ${typeIn(runtimeId, s.returnType, false)} {\n    \n};\n`;
    }
    default:
      return usesNodes(s) ? "" : `-- ${f}\n`;
  }
}
