import { useTranslation } from "react-i18next";
import { Check, EyeOff, Globe, Plus, Sparkles, X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { inputClass } from "../../../ui/field-classes";
import { InlineSwitch } from "../../../ui/settings";
import { IconButton } from "../../../ui/Tip";
import { Card } from "../s3/SolutionCard";
import type { LabPreviewPort } from "@/shared/types/lab-environment";
import type { LabEnvSession } from "./use-lab-env-studio";

const MAX_PORTS = 3;

/**
 * "Cổng xem trước": the ports the lab's machine serves, each with the name learners see on its tab ("Trang web",
 * "API sách"), at most three. Replaces the single preview-port switch.
 */
export function PortsCard({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const ports = s.content!.previewPorts;
  const setPorts = (next: LabPreviewPort[]) => s.edit((d) => ({ ...d, previewPorts: next }));
  const dup = (p: number) => ports.filter((x) => x.port === p).length > 1;
  const bad = (p: number) => !Number.isInteger(p) || p < 1 || p > 65535 || p === 22;
  return (
    <Card id="se-ports" icon={Globe} title={t("editor.labEnv.ports.title")} info={t("editor.labEnv.ports.info")} note={t("editor.labEnv.ports.note", { count: ports.length, max: MAX_PORTS })}>
      <fieldset disabled={s.locked} className="m-0 grid min-w-0 gap-2 border-0 p-0 px-4 pb-4">
        {ports.length ? (
          <ul className="m-0 grid list-none gap-1.5 p-0">
            <li aria-hidden className="grid grid-cols-[1fr_6rem_2rem] gap-2 px-0.5 text-xs font-semibold text-fg-subtle"><span>{t("editor.labEnv.ports.label")}</span><span>{t("editor.labEnv.ports.port")}</span><span /></li>
            {ports.map((p, i) => {
              const err = bad(p.port) ? t("editor.labEnv.ports.badPort") : dup(p.port) ? t("editor.labEnv.ports.dupPort") : null;
              return (
                <li key={i} className="grid gap-1">
                  <div className="grid grid-cols-[1fr_6rem_2rem] items-center gap-2">
                    <input aria-label={t("editor.labEnv.ports.labelOf", { n: i + 1 })} value={p.label} maxLength={24} onChange={(e) => setPorts(ports.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder={t("editor.labEnv.ports.labelHint")} className={inputClass(!p.label.trim(), "w-full")} />
                    <input aria-label={t("editor.labEnv.ports.portOf", { n: i + 1 })} inputMode="numeric" value={p.port || ""} onChange={(e) => setPorts(ports.map((x, j) => (j === i ? { ...x, port: Number(e.target.value.replace(/\D/g, "")) } : x)))} aria-invalid={Boolean(err) || undefined} className={inputClass(Boolean(err), "w-full font-code tabular-nums")} />
                    <IconButton label={t("editor.labEnv.ports.remove", { label: p.label || p.port })} icon={X} tone="bad" onClick={() => setPorts(ports.filter((_, j) => j !== i))} />
                  </div>
                  {err ? <p role="alert" className="m-0 text-xs font-medium text-bad-strong">{err}</p> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 text-sm text-fg-muted">{t("editor.labEnv.ports.none")}</p>
        )}
        <div className="flex items-center gap-3">
          <button type="button" disabled={ports.length >= MAX_PORTS} onClick={() => setPorts([...ports, { port: 8080, label: "" }])} className="inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-sm font-semibold text-brand outline-none hover:bg-brand-subtle focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-40 [&_svg]:size-4"><Plus aria-hidden />{t("editor.labEnv.ports.add")}</button>
        </div>
      </fieldset>
    </Card>
  );
}

/** "CozX trong bài lab": the instructor's switch, and plainly what the tutor reads and never reads. */
export function TutorCard({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const on = s.content!.tutorEnabled;
  const setOn = (v: boolean) => s.edit((d) => ({ ...d, tutorEnabled: v }));
  const sees = ["statement", "course", "checks", "excerpt"] as const;
  const never = ["checkScripts", "solve", "hidden"] as const;
  return (
    <Card id="se-tutor" icon={Sparkles} title={t("editor.labEnv.tutor.title")} info={t("editor.labEnv.tutor.info")} note={on ? t("editor.labEnv.tutor.on") : t("editor.labEnv.tutor.off")}>
      <div className="grid gap-3 px-4 pb-4">
        <InlineSwitch id="se-tutor-on" label={t("editor.labEnv.tutor.switch")} checked={on} onChange={setOn} disabled={s.locked} />
        <div className={cn("grid gap-3 rounded-md bg-canvas p-3 text-xs ring-1 ring-inset ring-line @container sm:grid-cols-2", !on && "opacity-55")}>
          <div className="grid content-start gap-1.5">
            <p className="m-0 font-semibold text-fg">{t("editor.labEnv.tutor.seesTitle")}</p>
            <ul className="m-0 grid list-none gap-1 p-0 text-fg-muted">
              {sees.map((k) => <li key={k} className="flex items-start gap-1.5"><Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ok-strong" />{t(`editor.labEnv.tutor.sees.${k}`)}</li>)}
            </ul>
          </div>
          <div className="grid content-start gap-1.5">
            <p className="m-0 font-semibold text-fg">{t("editor.labEnv.tutor.neverTitle")}</p>
            <ul className="m-0 grid list-none gap-1 p-0 text-fg-muted">
              {never.map((k) => <li key={k} className="flex items-start gap-1.5"><EyeOff aria-hidden className="mt-0.5 size-3.5 shrink-0 text-bad-strong" />{t(`editor.labEnv.tutor.never.${k}`)}</li>)}
            </ul>
          </div>
        </div>
      </div>
    </Card>
  );
}
