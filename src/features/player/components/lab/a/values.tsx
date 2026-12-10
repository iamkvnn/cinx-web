import { Fragment, type ReactNode } from "react";
import { TextCursorInput } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LabSignature, LabView } from "@/shared/types/lab";
import { argsOf, describeArgs, type LabParam } from "@/shared/lib/lab-values";
import type { Piece } from "./format";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";

/** `merge(slots: int[][]) → int[][]`, the name and the parameters a shade stronger than the types. */
export function Signature({ sig, className }: { sig: LabSignature; className?: string }) {
  return (
    <code className={cn("font-code text-sm text-fg-subtle", className)}>
      <span className="font-semibold text-fg">{sig.functionName}</span>(
      {sig.params.map((p, i) => (
        <Fragment key={p.name}>{i > 0 ? ", " : null}<span className="text-fg">{p.name}</span>: {p.type}</Fragment>
      ))}
      ) → {sig.returnType}
    </code>
  );
}

/**
 * A literal in mono that wraps inside its box: between rows (`],`) when it has them, else after any comma. A row too
 * long for the box still breaks anywhere rather than overflow.
 */
export function Value({ text, className }: { text: string; className?: string }) {
  const sep = text.includes("],") ? "]," : ",";
  const parts = text.split(sep);
  return (
    <span className={cn("whitespace-pre-wrap break-words", className)}>
      {parts.map((p, i) => <Fragment key={i}>{p}{i < parts.length - 1 ? <>{sep}<wbr /></> : null}</Fragment>)}
    </span>
  );
}

/** The input by parameter, one `name = value` line each. */
export function Args({ input, params, className }: { input: string; params: LabParam[]; className?: string }) {
  const lines = argsOf(input);
  return (
    <dl aria-label={describeArgs(input, params)} className={cn("m-0 flex min-w-0 flex-col gap-1 font-code text-sm leading-relaxed", className)}>
      {params.map((p, i) => (
        <div key={p.name} className="flex min-w-0 gap-2">
          <dt className="shrink-0 text-fg-subtle">{p.name} =</dt>
          <dd className="m-0 min-w-0 text-fg"><Value text={lines[i] ?? "?"} /></dd>
        </div>
      ))}
    </dl>
  );
}

/** The test mẫu of a FUNCTION-mode lab as compact rows: position, input by parameter, the expected value. */
export function CaseTable({ view, onUse }: { view: LabView; onUse?: (input: string) => void }) {
  const { t } = useTranslation("player");
  const params = view.signature?.params ?? [];
  const cols = "grid min-w-0 flex-1 gap-x-4 gap-y-1.5 @lg:grid-cols-5";
  return (
    <div className="@container flex flex-col gap-1 rounded-lg bg-canvas p-1">
      <div aria-hidden className="flex items-center gap-3 px-3 pt-1.5 text-xs font-semibold text-fg-subtle @max-lg:hidden">
        <span className="w-14 shrink-0">{t("lab.io.testHead")}</span>
        <span className={cols}><span className="@lg:col-span-3">{t("lab.io.input")}</span><span className="@lg:col-span-2">{t("lab.io.expected")}</span></span>
        {onUse ? <span className="w-8 shrink-0" /> : null}
      </div>
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {view.visibleCases.map((c, i) => (
          <li key={c.id} aria-label={c.name ? t("lab.io.testNamed", { n: i + 1, name: c.name }) : t("lab.io.test", { n: i + 1 })} className="flex items-start gap-3 rounded-md bg-surface px-3 py-2.5 shadow-xs">
            <span className="flex w-14 shrink-0 flex-col pt-px">
              <span className="text-sm font-bold text-fg">{t("lab.io.test", { n: i + 1 })}</span>
              {c.name ? <span className="truncate text-xs text-fg-subtle">{c.name}</span> : null}
            </span>
            <span className={cols}>
              <Args input={c.input} params={params} className="@lg:col-span-3" />
              <Labelled label={t("lab.io.expected")} className="@lg:col-span-2"><Value text={c.expected} /></Labelled>
            </span>
            {onUse ? (
              <Tooltip content={t("lab.io.useTip")}>
                <Button variant="ghost" size="iconSm" aria-label={t("lab.io.useAsCustom", { n: i + 1 })} onClick={() => onUse(c.input)} className="-my-1"><TextCursorInput aria-hidden /></Button>
              </Tooltip>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A value with its label inline while the table head is hidden (narrow container), bare under the head. */
function Labelled({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <span className={cn("flex min-w-0 items-baseline gap-2 font-code text-sm leading-relaxed text-fg", className)}>
      <span className="shrink-0 font-sans text-xs font-semibold text-fg-subtle @lg:hidden">{label}</span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** An array drawn element by element, the differing ones tinted (`want` green, `got` red). */
export function Pieces({ pieces, side }: { pieces: Piece[]; side: "want" | "got" }) {
  return (
    <span className="whitespace-pre-wrap break-words">
      [
      {pieces.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? <>,<wbr /></> : null}
          <span className={cn(p.differs && "rounded-xs px-0.5 font-semibold", p.differs && (side === "want" ? "bg-ok-subtle text-ok-strong" : "bg-bad/15 text-bad-strong"))}>
            <Value text={p.text} />
          </span>
        </Fragment>
      ))}
      ]
    </span>
  );
}
