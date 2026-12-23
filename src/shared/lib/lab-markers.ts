/**
 * `BEGIN SOLUTION` / `END SOLUTION` markers of a project lab's editable file (flow 2026-11-15-lab-c-project): the part
 * between them is what the learner writes, so the starter is the solution with that part replaced by a TODO.
 */

/** Comment syntax by extension; everything else (js, ts, java, css…) comments with `//`. */
const HASH = ["py", "sh", "yml", "yaml", "toml", "properties", "rb", "txt"];

export function markerOf(path: string): { begin: string; end: string; todo: string } {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "sql") return { begin: "-- BEGIN SOLUTION", end: "-- END SOLUTION", todo: "-- TODO: viết phần này" };
  if (ext === "html" || ext === "xml") return { begin: "<!-- BEGIN SOLUTION -->", end: "<!-- END SOLUTION -->", todo: "<!-- TODO: viết phần này -->" };
  if (HASH.includes(ext)) return { begin: "# BEGIN SOLUTION", end: "# END SOLUTION", todo: "# TODO: viết phần này" };
  return { begin: "// BEGIN SOLUTION", end: "// END SOLUTION", todo: "// TODO: viết phần này" };
}

/** How many lines sit between the markers; null without a complete pair. */
export function markedLines(code: string, path: string): number | null {
  const { begin, end } = markerOf(path);
  const lines = code.split("\n");
  const a = lines.findIndex((l) => l.trim() === begin);
  const b = lines.findIndex((l, i) => i > a && l.trim() === end);
  return a < 0 || b < 0 ? null : b - a - 1;
}

/** The learner's starter from a solution: every marked part becomes one TODO line at the same indent. */
export function deriveStarter(solution: string, path: string): string {
  if (markedLines(solution, path) === null) return solution;
  const { begin, end, todo } = markerOf(path);
  const out: string[] = [];
  let skipping = false;
  for (const line of solution.split("\n")) {
    const trimmed = line.trim();
    if (!skipping && trimmed === begin) {
      skipping = true;
      out.push(`${line.slice(0, line.length - line.trimStart().length)}${todo}`);
    } else if (skipping) {
      if (trimmed === end) skipping = false;
    } else out.push(line);
  }
  return out.join("\n");
}

/** Where the author is in the editor: 0-based lines of the selection, or of the cursor when nothing is selected. */
export interface LineRange { from: number; to: number; selected: boolean }

/**
 * The text with a marker pair added: around the selected lines, else under the cursor's line (in its place when it is
 * blank), else at the end when the author has not put the cursor anywhere yet.
 */
export function insertMarkers(code: string, { begin, end }: { begin: string; end: string }, at: LineRange | null): string {
  if (!at) return `${code.trimEnd()}\n${begin}\n${end}\n`;
  const lines = code.split("\n");
  const indentOf = (line: string) => line.slice(0, line.length - line.trimStart().length);
  const blank = !at.selected && !lines[at.from]?.trim();
  const near = at.selected ? lines.slice(at.from, at.to + 1).find((l) => l.trim()) : blank ? lines.slice(0, at.from).reverse().find((l) => l.trim()) : lines[at.from];
  const indent = indentOf(near ?? "");
  const start = at.selected || blank ? at.from : at.from + 1;
  const length = at.selected ? at.to - at.from + 1 : blank ? 1 : 0;
  const body = at.selected ? lines.slice(at.from, at.to + 1) : [];
  lines.splice(start, length, indent + begin, ...body, indent + end);
  return lines.join("\n");
}

/** Per line of a text: the CSS class that tints the marker lines and, fainter, the part between them. */
export function markerClasses(lines: string[], path: string): (string | undefined)[] {
  const { begin, end } = markerOf(path);
  let inside = false;
  return lines.map((line) => {
    const trimmed = line.trim();
    if (trimmed === begin) { inside = true; return "cm-marker-line"; }
    if (inside && trimmed === end) { inside = false; return "cm-marker-line"; }
    return inside ? "cm-marker-body" : undefined;
  });
}
