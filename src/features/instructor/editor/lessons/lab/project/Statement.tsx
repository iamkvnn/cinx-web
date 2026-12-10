import { useState } from "react";
import { Eye, FileText, PencilLine, Plus, Sliders, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LabMarkdown } from "@/features/player/components/lab/a/LabMarkdown";
import { inputClass } from "../../../ui/field-classes";
import { Field, UnitInput } from "../../../ui/fields";
import { InlineSwitch } from "../../../ui/settings";
import { IconButton, InfoTip } from "../../../ui/Tip";
import { Card, Segmented } from "../s3/SolutionCard";
import { Fold } from "../s3/StatementCard";
import { kb } from "./model";
import type { LabProjectSession } from "./use-lab-project-studio";

type Content = NonNullable<LabProjectSession["content"]>;

function useSetter(s: LabProjectSession) {
  return <K extends keyof Content>(k: K, v: Content[K]) => s.edit((d) => ({ ...d, [k]: v }));
}

/** The statement in Markdown, with the learner's view a toggle away; side by side where there is room. */
export function StatementBody({ s, split }: { s: LabProjectSession; split?: boolean }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const [mode, setMode] = useState<"write" | "preview">("write");
  const set = useSetter(s);
  const write = (
    <textarea
      id="sp-statement-text"
      aria-label={t("editor.lab.statement.textLabel")}
      value={c.statement}
      readOnly={s.locked}
      onChange={(e) => set("statement", e.target.value)}
      placeholder={t("editor.labProject.statement.placeholder")}
      className={inputClass(false, "block min-h-80 w-full flex-1 resize-none py-2.5 leading-relaxed scrollbar-thin")}
    />
  );
  const preview = (
    <div className="min-h-80 flex-1 basis-0 overflow-y-auto rounded-ctl px-4 py-3 ring-1 ring-inset ring-line scrollbar-thin">
      {c.statement.trim() ? <LabMarkdown text={c.statement} /> : <p className="m-0 text-sm text-fg-subtle">{t("editor.lab.statement.empty")}</p>}
    </div>
  );
  if (split) return <div className="grid min-h-80 flex-1 grid-cols-2 gap-3 px-4 pb-4 max-lg:grid-cols-1">{write}{preview}</div>;
  return (
    <div className="flex min-h-80 flex-1 flex-col px-4 pb-4">
      <div className="mb-2 flex justify-end">
        <Segmented label={t("editor.lab.statement.viewLabel")} value={mode} onChange={setMode} options={[{ value: "write", label: t("editor.lab.statement.write"), icon: PencilLine }, { value: "preview", label: t("editor.lab.statement.preview"), icon: Eye }]} />
      </div>
      {mode === "write" ? write : preview}
    </div>
  );
}

export function HintsEditor({ s }: { s: LabProjectSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  return (
    <>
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
    </>
  );
}

export function PassScore({ s }: { s: LabProjectSession }) {
  const { t } = useTranslation("studio");
  const set = useSetter(s);
  return (
    <div className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1 py-1.5">
      <label htmlFor="sp-pass" className="text-sm font-semibold">{t("editor.lab.statement.passScore")}</label>
      <InfoTip label={t("editor.lab.statement.passScore")} text={t("editor.labProject.statement.passInfo")} />
      <UnitInput id="sp-pass" value={s.content!.passScore} min={1} max={10} step={0.5} unit="/10" disabled={s.locked} onChange={(v) => set("passScore", v)} className="ml-1 w-28" />
    </div>
  );
}

/** Run limits in seconds and MB for the whole project, the estimate, and the two optional rules. */
export function LimitsFields({ s }: { s: LabProjectSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const set = useSetter(s);
  return (
    <fieldset disabled={s.locked} className="@container m-0 grid min-w-0 gap-4 border-0 p-0 pb-3">
      <div className="grid grid-cols-1 items-end gap-3 @2xs:grid-cols-3">
        <Field id="sp-time" className="mb-0" label={t("editor.labProject.statement.time")} info={t("editor.labProject.statement.timeInfo")}>
          <UnitInput id="sp-time" value={c.timeLimitSec} min={30} max={300} step={10} unit={t("editor.lab.statement.secondsUnit")} onChange={(v) => set("timeLimitSec", v)} />
        </Field>
        <Field id="sp-mem" className="mb-0" label={t("editor.lab.statement.memory")} info={t("editor.labProject.statement.memoryInfo")}>
          <UnitInput id="sp-mem" value={c.memoryLimitMb} min={256} max={2048} step={128} unit="MB" onChange={(v) => set("memoryLimitMb", v)} />
        </Field>
        <Field id="sp-min" className="mb-0" label={t("editor.lab.statement.estimate")} info={t("editor.lab.statement.estimateInfo")}>
          <UnitInput id="sp-min" value={c.estimatedMinutes} min={5} max={240} step={5} unit={t("editor.lab.statement.minutesUnit")} onChange={(v) => set("estimatedMinutes", v)} />
        </Field>
      </div>
      <div className="grid gap-1">
        <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1">
          <InlineSwitch id="sp-max-on" label={t("editor.lab.statement.maxOn")} info={t("editor.lab.statement.maxInfo")} checked={c.maxSubmissions !== null} onChange={(on) => set("maxSubmissions", on ? 10 : null)} disabled={s.locked} />
          {c.maxSubmissions !== null ? <UnitInput aria-label={t("editor.lab.statement.maxLabel")} value={c.maxSubmissions} min={1} max={100} unit={t("editor.lab.statement.maxUnit")} onChange={(v) => set("maxSubmissions", v)} className="w-28" /> : null}
        </div>
      </div>
    </fieldset>
  );
}

const limitsNote = (c: Content) => `${c.timeLimitSec} s · ${c.memoryLimitMb} MB`;

/** SP1: the statement card of the S3 layout, hints, pass score and advanced folded under it. */
export function StatementCard({ s, className, style }: { s: LabProjectSession; className?: string; style?: React.CSSProperties }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  return (
    <Card id="sp-statement" icon={FileText} title={t("editor.lab.statement.title")} note={c.statement ? t("editor.lab.statement.note", { size: kb(c.statement) }) : t("editor.lab.statement.noteEmpty")} className={className} style={style}>
      <StatementBody s={s} />
      <Fold title={t("editor.lab.statement.hints")} note={c.hints.length ? `${c.hints.length}` : t("editor.lab.statement.hintsNone")} info={t("editor.lab.statement.hintsInfo")}><HintsEditor s={s} /></Fold>
      <div className="border-t border-line px-4"><PassScore s={s} /></div>
      <Fold title={t("editor.lab.statement.advanced")} note={limitsNote(c)}><LimitsFields s={s} /></Fold>
    </Card>
  );
}

/** SP2: the settings beside the statement, nothing folded. */
export function SettingsCard({ s, className, style }: { s: LabProjectSession; className?: string; style?: React.CSSProperties }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  return (
    <Card id="sp-settings" icon={Sliders} title={t("editor.labProject.statement.settings")} note={limitsNote(c)} className={className} style={style}>
      <div className="grid gap-1 px-4 pb-3">
        <h4 className="m-0 flex h-9 items-center gap-1 text-sm font-semibold">{t("editor.lab.statement.hints")}<InfoTip label={t("editor.lab.statement.hints")} text={t("editor.lab.statement.hintsInfo")} /></h4>
        <HintsEditor s={s} />
      </div>
      <div className="border-t border-line px-4"><PassScore s={s} /></div>
      <div className="border-t border-line px-4 pt-3"><LimitsFields s={s} /></div>
    </Card>
  );
}

/** SP2: the statement alone (Soạn / Xem as in S3), its settings in their own card beside it. */
export function StatementOnlyCard({ s, className, style }: { s: LabProjectSession; className?: string; style?: React.CSSProperties }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  return (
    <Card id="sp-statement" icon={FileText} title={t("editor.lab.statement.title")} note={c.statement ? t("editor.lab.statement.note", { size: kb(c.statement) }) : t("editor.lab.statement.noteEmpty")} className={className} style={style}>
      <StatementBody s={s} />
    </Card>
  );
}
