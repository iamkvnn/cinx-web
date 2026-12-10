import { useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router";
import { Trans, useTranslation } from "react-i18next";
import { Check, Clock, Cpu, Globe, Hourglass, Loader, Moon, Play, RotateCcw, Server, TriangleAlert, Trophy, Users, Wrench } from "lucide-react";
import type { LabEnvironmentView } from "@/shared/types/lab-environment";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { nextMonth, score1 } from "../a/format";
import { bootIndex } from "./model";
import type { Machine } from "./use-lab-environment";
import { localeOf } from "@/shared/i18n";

/** Class names of the card on the machine window's dark ground. */
const K = { title: "text-white", muted: "text-white/75", subtle: "text-white/60", tile: "bg-white/10 text-pop", chip: "bg-white/10 text-white/85", icon: "text-white/60", ok: "text-pop", line: "bg-white/20", done: "bg-pop text-on-pop", warn: "bg-warn/15 text-warn", strong: "text-white" };

const gb = (mb: number) => `${mb / 1024} GB`;

/** Xếp hàng → Dựng máy → Chạy chuẩn bị → Sẵn sàng: each line appears in its turn, the live one spins. */
export function BootStages({ machine }: { machine: Machine }) {
  const { t } = useTranslation("player");
  const at = bootIndex(machine.session);
  const stage = machine.session?.stage;
  const now = at === 0 ? 0 : at <= 2 ? 1 : at === 3 ? 2 : 3;
  const rows = [
    { label: t("lab.env.boot.queue"), detail: t("lab.env.boot.queueDetail") },
    { label: t("lab.env.boot.build"), detail: stage === "PULLING" ? t("lab.env.boot.pulling") : t("lab.env.boot.booting") },
    { label: t("lab.env.boot.setup"), detail: t("lab.env.boot.setupDetail") },
    { label: t("lab.env.boot.ready"), detail: t("lab.env.boot.readyDetail") },
  ];
  return (
    <ol aria-label={t("lab.env.boot.label")} className={cn("m-0 flex list-none flex-col gap-0 p-0", "font-code")}>
      {rows.map((r, i) => {
        const state = i < now || at === 4 ? "past" : i === now ? "now" : "next";
        return (
          <li key={i} className="env-boot-line flex gap-3" style={{ "--d": `${i * 90}ms` } as CSSProperties}>
            <span className="flex flex-col items-center">
              <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full", state === "past" ? K.done : state === "now" ? "bg-white/10 text-white" : cn("border border-dashed", "border-white/30 text-white/40"))}>
                {state === "past" ? <Check strokeWidth={3} className="size-3.5" /> : state === "now" ? <Loader className="size-3.5 animate-spin motion-reduce:animate-none" /> : null}
              </span>
              {i < rows.length - 1 ? <span aria-hidden className={cn("my-1 w-px flex-1 min-h-4", state === "past" ? "bg-pop/60" : K.line)} /> : null}
            </span>
            <span aria-current={state === "now" ? "step" : undefined} className={cn("min-w-0 pb-3", state === "next" && "opacity-60")}>
              <span className={cn("block text-base font-semibold leading-6", state === "now" ? K.title : K.muted)}>{r.label}</span>
              {state !== "next" ? <span className={cn("block text-sm", K.subtle)}>{r.detail}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Facts({ view }: { view: LabEnvironmentView }) {
  const { t } = useTranslation("player");
  const li = "inline-flex items-center gap-1.5";
  return (
    <div className="flex flex-col gap-3">
      <ul className={cn("m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-sm", K.muted)}>
        <li className={li}><Server aria-hidden className={cn("size-4", K.icon)} /><strong className={cn("font-semibold", K.strong)}>{view.image.label}</strong></li>
        <li className={li}><Cpu aria-hidden className={cn("size-4", K.icon)} />{t("lab.env.meta.size", { cpus: view.image.cpus, ram: gb(view.image.memoryMb), disk: gb(view.image.diskMb) })}</li>
        <li className={li}><Clock aria-hidden className={cn("size-4", K.icon)} /><Trans t={t} i18nKey="lab.env.meta.session" values={{ n: view.sessionMinutes }} components={{ b: <strong className={cn("font-semibold", K.strong)} /> }} /></li>
        <li className={li}><Moon aria-hidden className={cn("size-4", K.icon)} />{t("lab.env.meta.idle", { n: view.idleMinutes })}</li>
        <li>
          <Tooltip content={<span className="flex max-w-64 flex-col gap-0.5"><span>{t("lab.env.meta.egressTip")}</span><span className="font-code text-white/80">{view.image.egress.join(", ")}</span></span>}>
            <button type="button" className={cn(li, "rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-brand/40")}><Globe aria-hidden className={cn("size-4", K.icon)} />{t("lab.env.meta.egress", { count: view.image.egress.length })}</button>
          </Tooltip>
        </li>
      </ul>
      <p className={cn("m-0 flex flex-wrap items-center gap-1.5 text-xs", K.subtle)}>
        <Wrench aria-hidden className="mr-0.5 size-3.5" />
        {view.image.tools.map((tool) => <span key={tool} className={cn("rounded-xs px-1.5 py-0.5 font-code font-medium", K.chip)}>{tool}</span>)}
      </p>
    </div>
  );
}

function Tile({ icon }: { icon: ReactNode }) {
  return <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-lg [&_svg]:size-6", K.tile)}>{icon}</span>;
}

interface GateProps {
  view: LabEnvironmentView;
  machine: Machine;
  className?: string;
}

/**
 * What the machine window says before a machine is READY: the start card, the queue with its position, the boot stages,
 * the ended card and the failed one.
 */
export function Gate({ view, machine, className }: GateProps) {
  const { t } = useTranslation("player");
  const [now] = useState(() => Date.now());
  const { phase, session } = machine;
  const left = view.minutesLeftThisMonth;
  const out = machine.outOfMinutes;
  const start = (label: string, icon: ReactNode) => (
    <Button variant="tactile" size="md" onClick={machine.start} loading={machine.starting} disabled={out}>{machine.starting ? null : icon}{label}</Button>
  );
  const quota = out ? (
    <p className={cn("m-0 flex items-start gap-2.5 rounded-md px-3.5 py-3 text-sm", K.warn)}>
      <Hourglass aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 flex-1"><Trans t={t} i18nKey="lab.env.gate.quota" values={{ date: nextMonth(now) }} components={{ b: <strong className="font-semibold" /> }} /> <Link to="/plans" className="font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warn/50">{t("lab.notice.plans")}</Link></span>
    </p>
  ) : null;

  let body: ReactNode;
  if (phase === "QUEUED") {
    const pos = session?.queuePosition ?? 1;
    const shown = Math.min(pos, 8);
    body = (
      <>
        <Tile icon={<Users />} />
        <div className="flex flex-col gap-1">
          <h2 className={cn("m-0 text-2xl font-extrabold tracking-tight", K.title)}>{t("lab.env.queue.title", { n: pos })}</h2>
          <p className={cn("m-0 text-base", K.muted)}>{pos > 1 ? t("lab.env.queue.ahead", { count: pos - 1 }) : t("lab.env.queue.next")}</p>
        </div>
        <div role="img" aria-label={t("lab.env.queue.dots", { n: pos })} className="flex items-center gap-2">
          {Array.from({ length: shown }, (_, i) => (
            i === shown - 1
              ? <span key={i} className={cn("env-tick grid size-6 place-items-center rounded-full", "bg-pop text-on-pop")}><Users aria-hidden className="size-3.5" /></span>
              : <span key={i} className={cn("size-3 rounded-full", "bg-white/30")} />
          ))}
          {pos > shown ? <span className={cn("text-xs font-semibold", K.subtle)}>+{pos - shown}</span> : null}
        </div>
        <p className={cn("m-0 max-w-md text-sm", K.subtle)}>{t("lab.env.queue.note")}</p>
        <Button variant="secondary" size="sm" onClick={machine.end} loading={machine.ending}>{t("lab.env.queue.leave")}</Button>
      </>
    );
  } else if (phase === "STARTING") {
    body = (
      <>
        <Tile icon={<Server />} />
        <div className="flex flex-col gap-1">
          <h2 className={cn("m-0 text-2xl font-extrabold tracking-tight", K.title)}>{t("lab.env.starting.title")}</h2>
          <p className={cn("m-0 text-base", K.muted)}>{t("lab.env.starting.text", { image: view.image.label })}</p>
        </div>
        <BootStages machine={machine} />
      </>
    );
  } else if (phase === "ENDED") {
    const reason = session?.endReason ?? "STOPPED";
    body = (
      <>
        <Tile icon={<Moon />} />
        <div className="flex flex-col gap-1">
          <h2 className={cn("m-0 text-2xl font-extrabold tracking-tight", K.title)}>{t(`lab.env.ended.${reason}.title`)}</h2>
          <p className={cn("m-0 text-base", K.muted)}>{t(`lab.env.ended.${reason}.text`)}</p>
        </div>
        <ul className={cn("m-0 flex list-none flex-col gap-2 p-0 text-sm", K.muted)}>
          <li className="inline-flex items-center gap-2"><Trophy aria-hidden className={cn("size-4", view.bestScore === null ? K.icon : K.ok)} />{view.bestScore === null ? t("lab.env.ended.noScore") : <Trans t={t} i18nKey="lab.env.ended.score" values={{ score: score1(view.bestScore) }} components={{ b: <strong className={cn("font-semibold", K.strong)} /> }} />}</li>
          {session?.minutesUsed != null ? <li className="inline-flex items-center gap-2"><Clock aria-hidden className={cn("size-4", K.icon)} />{t("lab.env.ended.used", { count: session.minutesUsed })}</li> : null}
          <li className="inline-flex items-center gap-2"><RotateCcw aria-hidden className={cn("size-4", K.icon)} />{t("lab.env.ended.fresh")}</li>
        </ul>
        {quota}
        {start(t("lab.env.session.startAgain"), <Play aria-hidden />)}
      </>
    );
  } else if (phase === "FAILED") {
    body = (
      <>
        <Tile icon={<TriangleAlert />} />
        <div className="flex flex-col gap-1">
          <h2 className={cn("m-0 text-2xl font-extrabold tracking-tight", K.title)}>{t("lab.env.failed.title")}</h2>
          <p className={cn("m-0 text-base", K.muted)}>{t("lab.env.failed.text")}</p>
        </div>
        {start(t("lab.retry"), <RotateCcw aria-hidden />)}
      </>
    );
  } else {
    body = (
      <>
        <Tile icon={<Server />} />
        <div className="flex flex-col gap-1">
          <h2 className={cn("m-0 text-2xl font-extrabold tracking-tight", K.title)}>{t("lab.env.gate.title")}</h2>
          <p className={cn("m-0 max-w-lg text-base", K.muted)}>{t("lab.env.gate.text", { n: view.sessionMinutes })}</p>
        </div>
        <Facts view={view} />
        {left !== null && !out ? (
          <p className={cn("m-0 flex items-center gap-2 text-sm", K.muted)}><Hourglass aria-hidden className={cn("size-4", K.icon)} /><Trans t={t} i18nKey="lab.env.gate.minutes" values={{ n: left.toLocaleString(localeOf()) }} components={{ b: <strong className={cn("font-semibold", K.strong)} /> }} /></p>
        ) : null}
        {quota}
        {machine.problem === "FAILED" ? <p role="alert" className="m-0 text-sm font-semibold text-bad-strong">{t("lab.env.notice.failed")}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          {start(t("lab.env.session.start"), <Play aria-hidden />)}
          <span className={cn("text-sm", K.subtle)}>{t("lab.env.gate.fresh")}</span>
        </div>
      </>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-6 py-8 scrollbar-thin", "bg-ink", className)}>
      <section aria-live="polite" aria-label={t("lab.env.gate.label")} className="env-rise flex w-full max-w-xl flex-col items-start gap-5">{body}</section>
    </div>
  );
}
