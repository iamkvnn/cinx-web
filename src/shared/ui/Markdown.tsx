import React from "react";
import { Link } from "react-router";
import { cn } from "@/shared/lib/utils";

type InlineRule = (text: string) => React.ReactNode[];

/** `[title](url)` to a page of this app becomes a link; any other address stays as written, since answers are model output. */
function withLinks(text: string, prefix: string): (string | React.ReactElement)[] {
  return text.split(/(\[[^\]\n]+\]\([^)\s]+\))/g).map((sub, n) => {
    const match = sub.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    const url = match && URL.parse(match[2], window.location.origin);
    if (!match || !url || url.origin !== window.location.origin) return sub;
    return (
      <Link key={`${prefix}-${n}`} to={url.pathname + url.search + url.hash} className="font-bold text-brand underline underline-offset-2">
        {match[1]}
      </Link>
    );
  });
}

function parseInline(text: string, extra?: InlineRule): React.ReactNode[] {
  let parts: (string | React.ReactElement)[] = [text];
  // one counter for the whole line: an index per split repeats once a rule splits more than one part
  let key = 0;

  // Bold **text**
  parts = parts.flatMap((part) => {
    if (typeof part !== "string") return [part];
    const subParts = part.split(/(\*\*.*?\*\*)/g);
    return subParts.map((sub) => {
      if (sub.startsWith("**") && sub.endsWith("**")) {
        return <strong key={`b-${key++}`} className="font-bold text-fg">{withLinks(sub.slice(2, -2), `bl-${key++}`)}</strong>;
      }
      return sub;
    });
  });
  parts = parts.flatMap((part) => (typeof part === "string" ? withLinks(part, `l-${key++}`) : [part]));

  // Italics *text* or _text_
  parts = parts.flatMap((part) => {
    if (typeof part !== "string") return [part];
    const subParts = part.split(/(\*.*?\*)/g);
    return subParts.map((sub) => {
      if (sub.startsWith("*") && sub.endsWith("*")) {
        return <em key={`i-${key++}`} className="italic">{sub.slice(1, -1)}</em>;
      }
      return sub;
    });
  });

  // Inline code `code`
  parts = parts.flatMap((part) => {
    if (typeof part !== "string") return [part];
    const subParts = part.split(/(`.*?`)/g);
    return subParts.map((sub) => {
      if (sub.startsWith("`") && sub.endsWith("`")) {
        return <code key={`c-${key++}`} className={cn("rounded bg-soft px-1.5 py-0.5 text-xs text-bad-strong font-code", sub.length <= 26 && "whitespace-nowrap")}>{sub.slice(1, -1)}</code>;
      }
      return sub;
    });
  });

  if (!extra) return parts;
  return parts.flatMap((part, idx) =>
    typeof part === "string" ? extra(part).map((node, n) => <React.Fragment key={`x-${idx}-${n}`}>{node}</React.Fragment>) : [part],
  );
}

function parseMarkdown(text: string, extra?: InlineRule): React.ReactNode[] {
  if (!text) return [];
  const inline = (line: string) => parseInline(line, extra);

  const parts = text.split(/(```[\s\S]*?```)/g);

  return parts.map((part, idx) => {
    if (part.startsWith("```")) {
      const match = part.match(/```(\w*)\n([\s\S]*?)```/);
      const language = match ? match[1] : "";
      const code = match ? match[2] : part.slice(3, -3);
      return (
        <pre key={`cb-${idx}`} className="my-3 overflow-x-auto rounded-xl bg-ink p-4 text-xs text-soft font-code leading-relaxed shadow-inner">
          {language && (
            <span className="block text-[10px] font-bold text-white/50 uppercase mb-2 tracking-wider">
              {language}
            </span>
          )}
          <code className="font-[inherit]">{code}</code>
        </pre>
      );
    }

    const lines = part.split("\n");
    return (
      <div key={`block-${idx}`} className="space-y-2">
        {lines.map((line, lIdx) => {
          const trimmed = line.trim();

          // Headings
          if (trimmed.startsWith("### ")) {
            return (
              <h5 key={`h3-${lIdx}`} className="text-sm font-bold text-fg mt-4 mb-1">
                {inline(trimmed.slice(4))}
              </h5>
            );
          }
          if (trimmed.startsWith("## ")) {
            return (
              <h4 key={`h2-${lIdx}`} className="text-base font-bold text-fg mt-5 mb-2">
                {inline(trimmed.slice(3))}
              </h4>
            );
          }
          if (trimmed.startsWith("# ")) {
            return (
              <h3 key={`h1-${lIdx}`} className="text-lg font-bold text-fg mt-6 mb-3">
                {inline(trimmed.slice(2))}
              </h3>
            );
          }

          // Bullet lists
          if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
            return (
              <ul key={`ul-${lIdx}`} className="list-disc pl-5 text-sm text-fg space-y-1 my-1">
                <li>{inline(trimmed.slice(2))}</li>
              </ul>
            );
          }

          // Numbered lists
          const numMatch = trimmed.match(/^(\d+)\.\s(.*)/);
          if (numMatch) {
            return (
              <ol key={`ol-${lIdx}`} className="list-decimal pl-5 text-sm text-fg space-y-1 my-1" start={Number.parseInt(numMatch[1], 10)}>
                <li>{inline(numMatch[2])}</li>
              </ol>
            );
          }

          if (trimmed === "") {
            return <div key={`empty-${lIdx}`} className="h-1" />;
          }

          return (
            <p key={`p-${lIdx}`} className="text-sm text-fg leading-relaxed">
              {inline(line)}
            </p>
          );
        })}
      </div>
    );
  });
}

interface MarkdownProps {
  text: string;
  /** Splits plain text runs further, e.g. the tutor's `[mm:ss]` into seek chips. */
  inline?: InlineRule;
}

/** Memoised: a chat re-renders on every streamed token, and only the turn being written has new text to parse. */
export const Markdown = React.memo(function Markdown({ text, inline }: MarkdownProps) {
  const nodes = React.useMemo(() => parseMarkdown(text, inline), [text, inline]);
  if (!text) return null;
  return <div className="space-y-3">{nodes}</div>;
});
