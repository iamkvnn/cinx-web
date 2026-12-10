import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Loader } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Glyph, TaskDot } from "./Chip";
import { PHASES, resultOf, seconds, shownCheck, type PhaseKey, type Target } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

type Mark = "done" | "now" | "wait" | "bad";

/** Where each phase of the check is: done, being run, waiting, or the one that found a fault. */
function marksOf(s: LabEnvSession): Record<PhaseKey, Mark> {
  const v = shownCheck(s);
  const out: Record<PhaseKey, Mark> = { SETUP: "wait", BEFORE: "wait", SOLVE: "wait", AFTER: "wait" };
  if (!v) return out;
  const finished = v.status === "PASSED" || v.status === "FAILED";
  const at = v.phase ? PHASES.indexOf(v.phase) : -1;
  const faulty: Record<PhaseKey, boolean> = {
    SETUP: v.setup?.ok === false,
    BEFORE: v.issues.some((i) => i.code === "CHECK_PASSES_BEFORE"),
    SOLVE: v.issues.some((i) => i.code === "SOLVE_FAILED"),
    AFTER: v.issues.some((i) => i.code === "CHECK_FAILS_AFTER"),
  };
  PHASES.forEach((p, i) => {
    out[p] = faulty[p] ? "bad" : finished || i < at ? "done" : i === at || (at < 0 && i === 0) ? "now" : "wait";
  });
  return out;
}

/** Chuẩn bị → Trước → Giải → Sau, a mark each: the check as a short pipeline. */
export function PhaseSteps({ s, className }: { s: LabEnvSession; className?: string }) {
  const { t } = useTranslation("studio");
  const marks = marksOf(s);
  const idle = !shownCheck(s);
  return (
    <ol aria-label={t("editor.labEnv.matrix.phases")} className={cn("m-0 flex list-none flex-wrap items-center gap-x-1.5 gap-y-1 p-0 text-xs font-semibold", className)}>
      {PHASES.map((p, i) => {
        const m = marks[p];
        return (
          <Fragment key={p}>
            {i ? <li aria-hidden className={cn("h-px w-4", m === "wait" || idle ? "bg-line-strong" : "bg-ok/60")} /> : null}
            <li className={cn("inline-flex items-center gap-1.5", idle || m === "wait" ? "text-fg-subtle" : m === "bad" ? "text-bad-strong" : "text-fg")}>
              {m === "now" ? <Loader aria-hidden className="size-3.5 animate-spin text-brand motion-reduce:animate-none" /> : <TaskDot state={idle || m === "wait" ? "none" : m === "bad" ? "bad" : "ok"} label={t(`editor.labEnv.matrix.mark.${m}`)} />}
              {t(`editor.labEnv.phase.${p}`)}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}

/** The check result for a popover: the pipeline, then a line per task with its three glyphs; a fault says why. */
export function CheckSummary({ s, onJump }: { s: LabEnvSession; onJump: (t: Target) => void }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const v = shownCheck(s);
  const secs = v?.durationMs && (v.status === "PASSED" || v.status === "FAILED") ? seconds(v.durationMs) : null;
  return (
    <div className="grid gap-2 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PhaseSteps s={s} />
        {secs ? <span className="text-xs text-fg-subtle">{t("editor.labEnv.matrix.took", { count: Number(secs) })}</span> : null}
      </div>
      {!v ? <p className="m-0 text-sm text-fg-muted">{t(s.checkState === "stale" ? "editor.labEnv.matrix.stale" : "editor.labEnv.matrix.never")}</p> : (
        <ul className="m-0 grid list-none gap-0.5 p-0">
          {c.steps.map((x, i) => {
            const r = resultOf(s, x.id);
            const faults = v.issues.filter((f) => f.stepId === x.id);
            return (
              <li key={x.id}>
                <button type="button" onClick={() => onJump({ kind: "task", id: x.id, script: faults[0]?.code === "SOLVE_FAILED" ? "solve" : faults.length ? "check" : undefined })} className="group grid w-full grid-cols-[minmax(0,1fr)] gap-1 rounded-sm px-2 py-1.5 text-left transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                  <span className="flex items-center gap-2">
                    <TaskDot state={r?.state ?? "none"} label={t(`editor.labEnv.state.${r?.state ?? "none"}`)} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{i + 1}. {x.title}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-fg-subtle">
                      {t("editor.labEnv.matrix.before")}<Glyph actual={r?.before ?? null} required={false} label={t("editor.labEnv.matrix.cell.before", { context: String(r?.before) })} />
                      {t("editor.labEnv.matrix.after")}<Glyph actual={r?.after ?? null} required label={t("editor.labEnv.matrix.cell.after", { context: String(r?.after) })} />
                    </span>
                  </span>
                  {faults.map((f) => <span key={f.code} className="pl-6 text-xs leading-snug text-bad-strong">{f.detail}</span>)}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
