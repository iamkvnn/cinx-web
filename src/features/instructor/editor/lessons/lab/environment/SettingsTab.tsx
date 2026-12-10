import { useTranslation } from "react-i18next";
import { Eye, FileText, Timer, Trophy } from "lucide-react";
import { LabMarkdown } from "@/features/player/components/lab/a/LabMarkdown";
import { inputClass } from "../../../ui/field-classes";
import { Field, UnitInput } from "../../../ui/fields";
import { InlineSwitch } from "../../../ui/settings";
import { Card } from "../s3/SolutionCard";
import { TutorCard } from "./PhaseE";
import { kb } from "../s3/model";
import type { Content } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";
import { localeOf } from "@/shared/i18n";

function useSetter(s: LabEnvSession) {
  return <K extends keyof Content>(k: K, v: Content[K]) => s.edit((d) => ({ ...d, [k]: v }));
}

/** Phase E tab "Đề bài": the statement alone, written on the left and read as the learner sees it on the right. */
export function StatementOnly({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const set = useSetter(s);
  return (
    <div className="grid gap-4 p-5">
      <div className="grid gap-4 lg:h-[36rem] lg:grid-cols-2">
      <Card id="se-statement" icon={FileText} title={t("editor.labEnv.statement.title")} info={t("editor.labEnv.statement.info")} note={c.statement ? t("editor.lab.statement.note", { size: kb(c.statement) }) : t("editor.lab.statement.noteEmpty")} className="flex min-h-0 flex-col">
        <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
          <textarea data-audit-skip id="se-statement-text" aria-label={t("editor.lab.statement.textLabel")} value={c.statement} readOnly={s.locked} onChange={(e) => set("statement", e.target.value)} placeholder={t("editor.labEnv.statement.placeholder")} className={inputClass(false, "block min-h-96 w-full flex-1 resize-none py-2.5 font-code text-sm leading-relaxed scrollbar-thin")} />
        </div>
      </Card>
      <Card id="se-statement-preview" icon={Eye} title={t("editor.labEnv.statement.preview")} className="flex min-h-0 flex-col">
        <div className="min-h-96 flex-1 basis-0 overflow-y-auto px-5 pb-5 scrollbar-thin">
          {c.statement.trim() ? <LabMarkdown text={c.statement} /> : <p className="m-0 text-sm text-fg-subtle">{t("editor.lab.statement.empty")}</p>}
        </div>
      </Card>
      </div>
      {/* the lab's basic settings sit under its introduction: how long a session is, how it is graded, whether CozX helps */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="grid content-start gap-4"><SessionCard s={s} /></div>
        <div className="grid content-start gap-4"><GradingCard s={s} /><TutorCard s={s} /></div>
      </div>
    </div>
  );
}

/** Phase E: the session card on its own, for the Môi trường tab. */
export function SessionCard({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const set = useSetter(s);
  const dirOk = c.workDir.startsWith("/") && !c.workDir.includes("..") && !/\s/.test(c.workDir);
  return (
<Card id="se-session" icon={Timer} title={t("editor.labEnv.session.title")} note={t("editor.labEnv.session.note", { minutes: c.sessionMinutes })}>
          <fieldset disabled={s.locked} className="@container m-0 grid min-w-0 gap-4 border-0 p-0 px-4 pb-4">
            <div className="grid grid-cols-1 items-start gap-3 @2xs:grid-cols-2">
              <Field id="se-minutes" className="mb-0" label={t("editor.labEnv.session.minutes")} info={t("editor.labEnv.session.minutesInfo")}>
                <UnitInput id="se-minutes" value={c.sessionMinutes} min={10} max={120} step={5} unit={t("editor.lab.statement.minutesUnit")} onChange={(v) => set("sessionMinutes", v)} />
              </Field>
              <Field id="se-dir" className="mb-0" label={t("editor.labEnv.session.workDir")} info={t("editor.labEnv.session.workDirInfo")} error={dirOk ? undefined : t("editor.labEnv.session.workDirError")}>
                <input id="se-dir" value={c.workDir} readOnly={s.locked} aria-invalid={!dirOk || undefined} aria-describedby={dirOk ? undefined : "se-dir-d"} onChange={(e) => set("workDir", e.target.value)} spellCheck={false} className={inputClass(!dirOk, "w-full font-code text-xs")} />
              </Field>
            </div>
          </fieldset>
        </Card>
  );
}

/** Phase E: the grading card on its own, for the Nhiệm vụ tab. */
export function GradingCard({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const set = useSetter(s);
  return (
<Card id="se-grading" icon={Trophy} title={t("editor.labEnv.grading.title")} note={`${c.passScore.toLocaleString(localeOf())}/10`}>
          <fieldset disabled={s.locked} className="@container m-0 grid min-w-0 gap-3 border-0 p-0 px-4 pb-4">
            <div className="grid grid-cols-1 items-start gap-3 @2xs:grid-cols-2">
              <Field id="se-pass" className="mb-0" label={t("editor.lab.statement.passScore")} info={t("editor.labProject.statement.passInfo")}>
                <UnitInput id="se-pass" value={c.passScore} min={1} max={10} step={0.5} unit="/10" onChange={(v) => set("passScore", v)} />
              </Field>
              <Field id="se-est" className="mb-0" label={t("editor.lab.statement.estimate")} info={t("editor.lab.statement.estimateInfo")}>
                <UnitInput id="se-est" value={c.estimatedMinutes} min={5} max={240} step={5} unit={t("editor.lab.statement.minutesUnit")} onChange={(v) => set("estimatedMinutes", v)} />
              </Field>
            </div>
            <div className="grid gap-1">
              <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1">
                <InlineSwitch id="se-max-on" label={t("editor.lab.statement.maxOn")} info={t("editor.lab.statement.maxInfo")} checked={c.maxSubmissions !== null} onChange={(on) => set("maxSubmissions", on ? 10 : null)} disabled={s.locked} />
                {c.maxSubmissions !== null ? <UnitInput aria-label={t("editor.lab.statement.maxLabel")} value={c.maxSubmissions} min={1} max={100} unit={t("editor.lab.statement.maxUnit")} onChange={(v) => set("maxSubmissions", v)} className="w-28" /> : null}
              </div>
            </div>
          </fieldset>
        </Card>
  );
}
