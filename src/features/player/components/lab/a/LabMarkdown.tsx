import { Fragment, type ReactNode } from "react";
import { Lightbulb } from "lucide-react";
import { cn } from "@/shared/lib/utils";

/** Bold, inline code and plain text inside one line. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((part, i) => {
    // a short bold phrase stays on one line, so a wrapped phrase never spans two lines' boxes
    if (part.startsWith("**")) return <strong key={i} className={cn("font-bold text-fg", part.length <= 28 && "whitespace-nowrap")}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`")) return <code key={i} className="whitespace-nowrap rounded-xs bg-soft px-1 font-code text-sm text-fg">{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

type Block = { kind: "h"; text: string } | { kind: "p"; text: string } | { kind: "ul"; items: string[] } | { kind: "quote"; text: string } | { kind: "code"; text: string } | { kind: "table"; head: string[]; rows: string[][] };

const cells = (line: string) => line.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

function blocks(source: string): Block[] {
  const out: Block[] = [];
  let fence: string[] | null = null;
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    // a fenced block keeps its lines as written until the closing fence
    if (fence) {
      if (line.startsWith("```")) { out.push({ kind: "code", text: fence.join("\n") }); fence = null; } else fence.push(raw);
      continue;
    }
    if (line.startsWith("```")) { fence = []; continue; }
    const last = out[out.length - 1];
    if (!line) continue;
    // the dashes under a line of cells make that line the head of a table
    if (last?.kind === "p" && last.text.startsWith("|") && /^\|(\s*:?-+:?\s*\|)+$/.test(line)) out[out.length - 1] = { kind: "table", head: cells(last.text), rows: [] };
    else if (last?.kind === "table" && line.startsWith("|")) last.rows.push(cells(line));
    else if (/^#{1,6} /.test(line)) out.push({ kind: "h", text: line.replace(/^#+ /, "") });
    else if (/^[-*] /.test(line)) {
      if (last?.kind === "ul") last.items.push(line.slice(2));
      else out.push({ kind: "ul", items: [line.slice(2)] });
    } else if (line.startsWith(">")) out.push({ kind: "quote", text: line.replace(/^>\s?/, "") });
    else out.push({ kind: "p", text: line });
  }
  if (fence) out.push({ kind: "code", text: fence.join("\n") });
  return out;
}

/**
 * The statement's Markdown: headings, paragraphs, bullet lists, tables, fenced code, inline code, bold and the `>` note. The shared
 * `Markdown` has no quote and draws every list item as its own list, so the lab carries this small one.
 */
export function LabMarkdown({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3 text-base leading-relaxed text-fg">
      {blocks(text).map((b, i) => {
        if (b.kind === "h") return <h3 key={i} className="m-0 mt-2 text-sm font-extrabold uppercase tracking-wide text-fg-muted">{inline(b.text)}</h3>;
        if (b.kind === "ul") {
          return (
            <ul key={i} className="m-0 flex list-none flex-col gap-1.5 p-0">
              {b.items.map((item, j) => (
                <li key={j} className="relative pl-4 before:absolute before:left-1 before:top-2.5 before:size-1.5 before:rounded-full before:bg-brand/60">{inline(item)}</li>
              ))}
            </ul>
          );
        }
        if (b.kind === "table") {
          return (
            <div key={i} className="overflow-x-auto scrollbar-thin rounded-md border border-line">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-soft">
                  <tr>{b.head.map((cell, j) => <th key={j} className="whitespace-nowrap px-3 py-1.5 font-bold">{inline(cell)}</th>)}</tr>
                </thead>
                <tbody>
                  {b.rows.map((row, r) => (
                    <tr key={r} className="border-t border-line">{b.head.map((_, j) => <td key={j} className="whitespace-nowrap px-3 py-1.5 tabular-nums">{inline(row[j] ?? "")}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.kind === "code") {
          return <pre key={i} className="m-0 overflow-x-auto scrollbar-thin rounded-md bg-ink p-3 font-code text-sm leading-relaxed text-soft"><code className="font-code">{b.text}</code></pre>;
        }
        if (b.kind === "quote") {
          return (
            <aside key={i} className="flex gap-2.5 rounded-md bg-brand-subtle px-3.5 py-3 text-sm text-fg">
              <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
              <span>{inline(b.text)}</span>
            </aside>
          );
        }
        return <p key={i} className="m-0 text-base leading-relaxed text-fg">{inline(b.text)}</p>;
      })}
    </div>
  );
}
