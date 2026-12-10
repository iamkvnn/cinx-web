import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Eye, Lock, PencilLine, Plus, Server, ShieldCheck, Terminal, X } from "lucide-react";
import { LabMarkdown } from "@/features/player/components/lab/a/LabMarkdown";
import { CodeEditor, type CodeEditorHandle } from "@/shared/ui/CodeEditor";
import { cn } from "@/shared/lib/utils";
import { inputClass } from "../../../ui/field-classes";
import { IconButton, InfoTip } from "../../../ui/Tip";
import { Segmented } from "../s3/SolutionCard";
import { keepInView } from "../s3/model";
import { lineCount, type ScriptKind } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

/** One bash script in a code frame. Uncontrolled like `CodeEditor`: `id` remounts it for another script. */
export function ScriptEditor({ id, value, onChange, readOnly, label, className }: { id: string; value: string; onChange: (text: string) => void; readOnly: boolean; label: string; className?: string }) {
  const editor = useRef<CodeEditorHandle>(null);
  return (
    // data-audit-skip: a long line makes the text area wider than its frame, and the focus check aims at its far-off centre
    <div data-audit-skip onFocus={(e) => keepInView(e.currentTarget)} className={cn("se-code overflow-hidden rounded-md ring-1 ring-line transition-shadow duration-fast", readOnly && "bg-canvas", className)}>
      <CodeEditor key={id} ref={editor} defaultValue={value} language="shell" readOnly={readOnly} onChange={onChange} minHeight="0" label={label} />
    </div>
  );
}

/** "bash · 14 dòng · chạy bằng root" under a script; `who` is the user it runs as (a STANDARD machine has no root). */
export function ScriptFacts({ text, who = "root", children }: { text: string; who?: "root" | "checker" | "learner"; children?: ReactNode }) {
  const { t } = useTranslation("studio");
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
      <span className="inline-flex items-center gap-1.5 [&_svg]:size-3.5"><Terminal aria-hidden />{t(`editor.labEnv.script.facts${who === "root" ? "Root" : who === "checker" ? "Checker" : "Learner"}`, { count: lineCount(text) })}</span>
      {children}
    </p>
  );
}

function Hints({ s, hints, onChange }: { s: LabEnvSession; hints: string[]; onChange: (h: string[]) => void }) {
  const { t } = useTranslation("studio");
  return (
    <>
      {hints.length ? (
        <ol className="m-0 grid list-none gap-2 p-0">
          {hints.map((h, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="w-5 shrink-0 pt-2 text-right text-xs font-semibold tabular-nums text-fg-subtle">{i + 1}</span>
              <textarea rows={1} aria-label={t("editor.lab.statement.hintLabel", { n: i + 1 })} value={h} readOnly={s.locked} onChange={(e) => onChange(hints.map((x, j) => (j === i ? e.target.value : x)))} className={inputClass(false, "block flex-1 resize-none field-sizing-content")} />
              {s.locked ? null : <IconButton label={t("editor.lab.statement.hintRemove", { n: i + 1 })} icon={X} tone="bad" className="mt-0.5" onClick={() => onChange(hints.filter((_, j) => j !== i))} />}
            </li>
          ))}
        </ol>
      ) : <p className="m-0 text-sm text-fg-subtle">{t("editor.labEnv.task.hintsNone")}</p>}
      {s.locked ? null : (
        <button type="button" onClick={() => onChange([...hints, ""])} className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-sm font-semibold text-brand transition-colors duration-fast hover:bg-brand-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5"><Plus aria-hidden />{t("editor.lab.statement.hintAdd")}</button>
      )}
    </>
  );
}

const SCRIPT_TAB = "inline-flex h-7 items-center gap-1.5 rounded-sm px-3 text-sm font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

/**
 * The selected task: title, the body in Markdown (Soạn / Xem như học viên), the two scripts in tabs, and the hints.
 * `strip` is the concept's line under the title (a check result, a run chip).
 */
export function TaskEditor({ s, id, index, script, onScript, onTitle, onPatch, strip, actions }: { s: LabEnvSession; id: string; index: number; script: ScriptKind; onScript: (k: ScriptKind) => void; onTitle: (v: string) => void; onPatch: (p: Partial<NonNullable<LabEnvSession["content"]>["steps"][number]>) => void; strip?: ReactNode; actions?: ReactNode }) {
  const { t } = useTranslation("studio");
  const step = s.content!.steps.find((x) => x.id === id)!;
  const [mode, setMode] = useState<"write" | "preview">("write");
  const code = script === "check" ? step.checkScript : step.solveScript;
  const std = s.content?.profile === "STANDARD";
  return (
    <div className="flex min-w-0 flex-col gap-5 p-4">
      <header className="grid min-w-0 gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-ctl bg-brand-subtle text-sm font-bold tabular-nums text-brand">{index + 1}</span>
          <input
            id={`se-title-${id}`}
            aria-label={t("editor.labEnv.task.titleLabel")}
            aria-invalid={!step.title.trim() || undefined}
            value={step.title}
            readOnly={s.locked}
            maxLength={120}
            onChange={(e) => onTitle(e.target.value)}
            placeholder={t("editor.labEnv.task.titlePlaceholder")}
            className={inputClass(!step.title.trim(), "min-w-0 flex-1 text-base font-semibold")}
          />
          {actions}
        </div>
        {strip}
      </header>

      <section aria-label={t("editor.labEnv.task.body")} className="grid gap-2">
        <div className="flex min-h-8 items-center gap-1">
          <h4 className="m-0 text-sm font-semibold">{t("editor.labEnv.task.body")}</h4>
          <InfoTip label={t("editor.labEnv.task.body")} text={t("editor.labEnv.task.bodyInfo")} />
          <span className="flex-1" />
          <Segmented label={t("editor.lab.statement.viewLabel")} value={mode} onChange={setMode} options={[{ value: "write", label: t("editor.labEnv.statement.write"), icon: PencilLine }, { value: "preview", label: t("editor.labEnv.statement.preview"), icon: Eye }]} />
        </div>
        {mode === "write" ? (
          <textarea aria-label={t("editor.labEnv.task.body")} value={step.body} readOnly={s.locked} onChange={(e) => onPatch({ body: e.target.value })} placeholder={t("editor.labEnv.task.bodyPlaceholder")} className={inputClass(false, "block min-h-28 max-h-72 w-full resize-y py-2.5 leading-relaxed scrollbar-thin field-sizing-content")} />
        ) : (
          <div className="min-h-28 rounded-ctl px-4 py-3 ring-1 ring-inset ring-line">{step.body.trim() ? <LabMarkdown text={step.body} /> : <p className="m-0 text-sm text-fg-subtle">{t("editor.lab.statement.empty")}</p>}</div>
        )}
      </section>

      <section aria-label={t("editor.labEnv.script.title")} className="grid gap-2">
        <div className="flex min-h-8 items-center gap-1">
          <div role="tablist" aria-label={t("editor.labEnv.script.title")} className="inline-flex gap-0.5 rounded-ctl bg-soft p-0.5">
            {(["check", "solve"] as const).map((k) => (
              <button key={k} id={`se-script-tab-${k}`} type="button" role="tab" aria-selected={script === k} aria-controls="se-script-panel" onClick={() => onScript(k)} className={cn(SCRIPT_TAB, script === k ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}>
                {k === "check" ? <ShieldCheck aria-hidden className="size-3.5" /> : <Server aria-hidden className="size-3.5" />}
                {t(`editor.labEnv.script.${k}`)}
                {!(k === "check" ? step.checkScript : step.solveScript).trim() ? <span aria-label={t("editor.labEnv.script.blank")} className="size-1.5 rounded-full bg-warn" /> : null}
              </button>
            ))}
          </div>
          <InfoTip label={t(`editor.labEnv.script.${script}`)} text={t(`editor.labEnv.script.${script}Info${std ? "Std" : ""}`)} />
          <span className="flex-1" />
          {s.locked ? <span className="inline-flex items-center gap-1 text-xs text-fg-subtle"><Lock aria-hidden className="size-3.5" />{t("editor.labEnv.script.locked")}</span> : null}
        </div>
        <div id="se-script-panel" role="tabpanel" aria-labelledby={`se-script-tab-${script}`} className="grid gap-2">
          <ScriptEditor key={`${id}-${script}`} id={`${id}-${script}`} value={code} readOnly={s.locked} onChange={(text) => onPatch(script === "check" ? { checkScript: text } : { solveScript: text })} label={t(`editor.labEnv.script.${script}Label`, { n: index + 1 })} className="h-72" />
          <ScriptFacts text={code} who={!std ? "root" : script === "check" ? "checker" : "learner"}><span>{t(`editor.labEnv.script.${script}Note`)}</span></ScriptFacts>
        </div>
      </section>

      <section aria-label={t("editor.lab.statement.hints")} className="grid gap-1 pb-2">
        <h4 className="m-0 flex h-8 items-center gap-1 text-sm font-semibold">{t("editor.lab.statement.hints")}<InfoTip label={t("editor.lab.statement.hints")} text={t("editor.labEnv.task.hintsInfo")} /></h4>
        <Hints s={s} hints={step.hints} onChange={(hints) => onPatch({ hints })} />
      </section>
    </div>
  );
}
