import { useState } from "react";
import { ChevronRight, Eye, FileText, PencilLine, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { LabMarkdown } from "@/features/player/components/lab/a/LabMarkdown";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/ui/Accordion";
import type { LabComparator } from "@/shared/types/lab";
import { inputClass } from "../../../ui/field-classes";
import { Field, UnitInput } from "../../../ui/fields";
import { InlineSwitch, Select } from "../../../ui/settings";
import { IconButton, InfoTip } from "../../../ui/Tip";
import type { LabStudioSession } from "../use-lab-studio";
import { kb, RUNTIME_SHORT, runtimeOf, seconds } from "./model";
import { Card, Segmented } from "./SolutionCard";

const COMPARATORS: LabComparator[] = ["TOKENS", "EXACT", "FLOAT"];

/** A fold inside a card: a quiet row that opens what most authors leave alone. */
export function Fold({ title, note, info, children, defaultOpen = false }: { title: string; note?: string; info?: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t border-line">
      <div className="flex min-h-11 items-center gap-1 px-4">
        <CollapsibleTrigger asChild>
          <button type="button" className="-ml-1 flex min-h-9 items-center gap-1.5 rounded-sm px-1 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            <ChevronRight aria-hidden className={cn("size-4 text-fg-subtle transition-transform duration-base ease-standard", open && "rotate-90")} />
            {title}
            {note ? <span className="text-xs font-normal text-fg-subtle">{note}</span> : null}
          </button>
        </CollapsibleTrigger>
        {info ? <InfoTip text={info} label={title} /> : null}
      </div>
      <CollapsibleContent>
        <div className="px-4 pb-4">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** The statement in Markdown with the learner's view a toggle away; hints, pass score and the rest below it. */
export function StatementCard({ s, className, style }: { s: LabStudioSession; className?: string; style?: React.CSSProperties }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const [mode, setMode] = useState<"write" | "preview">("write");
  const set = <K extends keyof typeof c>(k: K, v: (typeof c)[K]) => s.edit((d) => ({ ...d, [k]: v }));
  const factors = c.languages.map((l) => runtimeOf(s.runtimes, l.runtimeId));
  const comparators = COMPARATORS.map((value) => ({ value, label: t(`editor.lab.statement.comparator.${value}`) }));

  return (
    <Card
      id="s3-statement"
      icon={FileText}
      title={t("editor.lab.statement.title")}
      note={c.statement ? t("editor.lab.statement.note", { size: kb(c.statement) }) : t("editor.lab.statement.noteEmpty")}
      className={className}
      style={style}
      actions={<Segmented label={t("editor.lab.statement.viewLabel")} value={mode} onChange={setMode} options={[{ value: "write", label: t("editor.lab.statement.write"), icon: PencilLine }, { value: "preview", label: t("editor.lab.statement.preview"), icon: Eye }]} />}
    >
      <div className="flex min-h-80 flex-1 flex-col px-4 pb-4">
        {mode === "write" ? (
          <textarea
            id="s3-statement-text"
            aria-label={t("editor.lab.statement.textLabel")}
            value={c.statement}
            readOnly={s.locked}
            onChange={(e) => set("statement", e.target.value)}
            placeholder={t("editor.lab.statement.placeholder")}
            className={inputClass(false, "block min-h-80 w-full flex-1 resize-none py-2.5 leading-relaxed scrollbar-thin")}
          />
        ) : (
          <div className="min-h-80 flex-1 basis-0 overflow-y-auto rounded-ctl px-4 py-3 ring-1 ring-inset ring-line scrollbar-thin">
            {c.statement.trim() ? <LabMarkdown text={c.statement} /> : <p className="m-0 text-sm text-fg-subtle">{t("editor.lab.statement.empty")}</p>}
          </div>
        )}
      </div>

      <Fold title={t("editor.lab.statement.hints")} note={c.hints.length ? `${c.hints.length}` : t("editor.lab.statement.hintsNone")} info={t("editor.lab.statement.hintsInfo")}>
        <ol className="m-0 grid list-none gap-2 p-0">
          {c.hints.map((h, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="w-5 shrink-0 pt-2 text-right text-xs font-semibold tabular-nums text-fg-subtle">{i + 1}</span>
              <textarea rows={1} aria-label={t("editor.lab.statement.hintLabel", { n: i + 1 })} value={h} readOnly={s.locked} onChange={(e) => s.edit((d) => ({ ...d, hints: d.hints.map((x, j) => (j === i ? e.target.value : x)) }))} className={inputClass(false, "block flex-1 resize-none field-sizing-content")} />
              {s.locked ? null : <IconButton label={t("editor.lab.statement.hintRemove", { n: i + 1 })} icon={X} tone="bad" className="mt-0.5" onClick={() => s.edit((d) => ({ ...d, hints: d.hints.filter((_, j) => j !== i) }))} />}
            </li>
          ))}
        </ol>
        {s.locked ? null : (
          <button type="button" onClick={() => s.edit((d) => ({ ...d, hints: [...d.hints, ""] }))} className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-sm font-semibold text-brand transition-colors duration-fast hover:bg-brand-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5"><Plus aria-hidden />{t("editor.lab.statement.hintAdd")}</button>
        )}
      </Fold>

      <div className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 border-t border-line px-4 py-1.5">
        <label htmlFor="s3-pass" className="text-sm font-semibold">{t("editor.lab.statement.passScore")}</label>
        <InfoTip label={t("editor.lab.statement.passScore")} text={t("editor.lab.statement.passInfo")} />
        <UnitInput id="s3-pass" value={c.passScore} min={1} max={10} step={0.5} unit="/10" disabled={s.locked} onChange={(v) => set("passScore", v)} className="ml-1 w-28" />
      </div>

      <Fold title={t("editor.lab.statement.advanced")} note={`${seconds(c.timeLimitMs)} · ${c.memoryLimitMb} MB · ${t(`editor.lab.statement.comparator.${c.comparator}`).toLowerCase()}`}>
        <fieldset disabled={s.locked} className="@container m-0 grid min-w-0 gap-4 border-0 p-0 pb-3">
          {/* three numbers of one kind on one row, units inside the fields; the per-language times on one line under them */}
          <div className="grid gap-x-3 gap-y-1">
            <div className="grid grid-cols-1 items-end gap-3 @2xs:grid-cols-3">
              <Field id="s3-time" className="mb-0" label={t("editor.lab.statement.time")} info={t("editor.lab.statement.timeInfo")}>
                <UnitInput id="s3-time" value={c.timeLimitMs / 1000} min={0.5} max={10} step={0.5} unit={t("editor.lab.statement.secondsUnit")} onChange={(v) => set("timeLimitMs", Math.round(v * 1000))} />
              </Field>
              <Field id="s3-mem" className="mb-0" label={t("editor.lab.statement.memory")} info={t("editor.lab.statement.memoryInfo")}>
                <UnitInput id="s3-mem" value={c.memoryLimitMb} min={32} max={1024} step={32} unit="MB" onChange={(v) => set("memoryLimitMb", v)} />
              </Field>
              <Field id="s3-min" className="mb-0" label={t("editor.lab.statement.estimate")} info={t("editor.lab.statement.estimateInfo")}>
                <UnitInput id="s3-min" value={c.estimatedMinutes} min={5} max={240} step={5} unit={t("editor.lab.statement.minutesUnit")} onChange={(v) => set("estimatedMinutes", v)} />
              </Field>
            </div>
            {factors.length ? <p className="m-0 truncate text-xs text-fg-subtle">{t("editor.lab.statement.perLanguage", { list: factors.map((r) => `${RUNTIME_SHORT[r.id]} ${seconds(c.timeLimitMs * r.timeFactor)}`).join(" · ") })}</p> : null}
          </div>
          {/* a FUNCTION lab always compares returned values; only a PROGRAM lab picks how stdout is compared */}
          {c.mode === "PROGRAM" ? (
            <Field id="s3-cmp" className="mb-0" label={t("editor.lab.statement.compare")} info={t("editor.lab.statement.compareInfo")}>
              <Select id="s3-cmp" value={c.comparator} onChange={(v) => set("comparator", v as LabComparator)} options={comparators} />
            </Field>
          ) : null}
          {/* each rule is one line: label, switch, then its number once it is on */}
          <div className="grid gap-1">
            <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1">
              <InlineSwitch id="s3-max-on" label={t("editor.lab.statement.maxOn")} info={t("editor.lab.statement.maxInfo")} checked={c.maxSubmissions !== null} onChange={(on) => set("maxSubmissions", on ? 10 : null)} disabled={s.locked} />
              {c.maxSubmissions !== null ? (
                <UnitInput aria-label={t("editor.lab.statement.maxLabel")} value={c.maxSubmissions} min={1} max={100} unit={t("editor.lab.statement.maxUnit")} onChange={(v) => set("maxSubmissions", v)} className="w-28" />
              ) : null}
            </div>
          </div>
        </fieldset>
      </Fold>
    </Card>
  );
}

