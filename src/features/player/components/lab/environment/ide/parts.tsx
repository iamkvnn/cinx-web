import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, CircleCheck, Cpu, ExternalLink, Eye, Hourglass, Keyboard, Radio, Target } from "lucide-react";
import type { JourneyLesson } from "@/features/catalog/components/course/course-model";
import type { LabEnvironmentView, LabPreviewPort } from "@/shared/types/lab-environment";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { Eyebrow } from "../../a/shared";
import { score1 } from "../../a/format";
import { clock, leftMs, toneOf, TONE_TEXT, useNow } from "../model";
import { EndSessionButton, SubmitButton } from "../Session";
import type { Machine } from "../use-lab-environment";
import { localeOf } from "@/shared/i18n";

const R = 8;
const C = 2 * Math.PI * R;
const STROKE = { ok: "stroke-brand", warn: "stroke-warn", bad: "stroke-bad" } as const;
const gb = (mb: number) => `${mb / 1024} GB`;

/** The session clock as a chip: a small ring that empties with the time and the time left beside it. */
export function ClockChip({ machine, pill }: { machine: Machine; pill?: boolean }) {
  const { t } = useTranslation("player");
  const now = useNow(machine.phase === "READY");
  if (machine.phase !== "READY" || !machine.session) return null;
  const ms = leftMs(machine.session, now);
  const tone = toneOf(ms);
  const frac = Math.max(0, Math.min(1, ms / (machine.session.minutesHeld * 60_000)));
  return (
    <Tooltip content={t("lab.env.ide.clockTip", { n: machine.session.minutesHeld })}>
      <span role="timer" aria-label={t("lab.env.clock.label", { time: clock(ms) })} className={cn("inline-flex h-8 items-center gap-2 rounded-full pl-1.5 pr-3 font-code text-sm font-bold tabular-nums", pill ? "bg-ink text-white" : "bg-soft", !pill && TONE_TEXT[tone], pill && tone !== "ok" && (tone === "bad" ? "bg-bad text-on-brand" : "bg-warn text-ink"))}>
        <svg aria-hidden viewBox="0 0 20 20" className="size-5">
          <circle cx="10" cy="10" r={R} fill="none" strokeWidth="3" className={pill ? "stroke-white/20" : "stroke-line"} />
          <circle cx="10" cy="10" r={R} fill="none" strokeWidth="3" strokeLinecap="round" transform="rotate(-90 10 10)" className={pill && tone === "ok" ? "stroke-pop" : STROKE[tone]} style={{ strokeDasharray: C, strokeDashoffset: C * (1 - frac) }} />
        </svg>
        {clock(ms)}
      </span>
    </Tooltip>
  );
}

interface TitleProps {
  lesson: JourneyLesson;
  chapterSize: number;
  view: LabEnvironmentView;
  machine: Machine;
  onPrev?: () => void;
  onNext?: () => void;
  nextTitle?: string;
  /** Before the title: the IDE's side-panel toggle. */
  lead?: ReactNode;
  /** The clock as a dark pill (the console) or a quiet chip (the IDE). */
  pill?: boolean;
  /** The player's outline is folded: its toggle sits over this bar's start. */
  slim?: boolean;
  /** Small tools before the clock (full screen). */
  tools?: ReactNode;
}

/** One compact bar for the whole lab: where you are, the goal, the clock, Kết thúc phiên, Nộp bài, previous and next. */
export function TitleBar({ lesson, chapterSize, view, machine, onPrev, onNext, nextTitle, lead, pill, slim, tools }: TitleProps) {
  const { t } = useTranslation("player");
  const ready = machine.phase === "READY";
  return (
    <header className={cn("flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-3 transition-[padding] duration-slow ease-standard motion-reduce:transition-none", slim && "pl-12")}>
      {lead}
      <div className="min-w-0 flex-1">
        <Eyebrow lesson={lesson} chapterSize={chapterSize} />
        <h1 className="m-0 truncate text-base font-extrabold leading-tight text-fg">{lesson.title}</h1>
      </div>
      {view.passed ? (
        <Badge tone="ok" className="h-7 shrink-0 px-2.5 text-sm max-lg:hidden"><CircleCheck aria-hidden />{t("lab.workspace.passedScore", { score: score1(view.bestScore ?? 10) })}</Badge>
      ) : (
        <span className="inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-fg-muted max-xl:hidden"><Target aria-hidden className="size-4 text-brand" />{t("lab.workspace.goal", { score: view.passScore })}</span>
      )}
      {tools}
      <ClockChip machine={machine} pill={pill} />
      {ready ? <EndSessionButton machine={machine} ghost compact /> : null}
      <SubmitButton machine={machine} view={view} />
      <span aria-hidden className="h-6 w-px bg-line" />
      <div className="flex shrink-0 items-center gap-1">
        <Tooltip content={t("lab.nav.prev")}><Button variant="ghost" size="iconSm" aria-label={t("lab.nav.prev")} onClick={onPrev} disabled={!onPrev}><ChevronLeft aria-hidden /></Button></Tooltip>
        <Tooltip content={nextTitle ? t("lab.nav.nextTitled", { title: nextTitle }) : t("lab.nav.next")}><Button variant="ghost" size="iconSm" aria-label={t("lab.nav.next")} onClick={onNext} disabled={!onNext}><ChevronRight aria-hidden /></Button></Tooltip>
      </div>
    </header>
  );
}

/** The IDE's foot: the machine's state and spec, its ports, the minutes left this month. */
export function StatusBar({ view, machine, ports, onPorts, onKeys }: { view: LabEnvironmentView; machine: Machine; ports: LabPreviewPort[]; onPorts: () => void; onKeys: () => void }) {
  const { t } = useTranslation("player");
  const ready = machine.phase === "READY";
  const left = view.minutesLeftThisMonth;
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 bg-brand px-3 text-xs font-medium text-on-brand">
      <span className="inline-flex items-center gap-1.5"><span aria-hidden className={cn("size-2 rounded-full", ready ? "bg-pop" : "bg-white/50")} />{ready ? t("lab.env.e2.running") : t("lab.env.e2.none")}</span>
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-code max-md:hidden"><Cpu aria-hidden className="size-3.5 shrink-0" />{t("lab.env.e2.spec", { image: view.image.label, cpus: view.image.cpus, ram: gb(view.image.memoryMb) })}</span>
      <span className="flex-1" />
      {ports.length ? (
        <button type="button" onClick={onPorts} className="inline-flex h-6 items-center gap-1.5 rounded-xs px-1.5 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/70"><Radio aria-hidden className="size-3.5" />{t("lab.env.ide.ports", { count: ports.length })}</button>
      ) : null}
      {left !== null ? <span className="inline-flex items-center gap-1.5"><Hourglass aria-hidden className="size-3.5" />{t("lab.env.ide.minutes", { n: left.toLocaleString(localeOf()) })}</span> : null}
      <Tooltip content={t("lab.env.ide.keys.title")}>
        <button type="button" aria-label={t("lab.env.ide.keys.title")} onClick={onKeys} className="inline-flex h-6 items-center gap-1 rounded-xs px-1.5 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/70"><Keyboard aria-hidden className="size-3.5" /><span className="font-code">?</span></button>
      </Tooltip>
    </footer>
  );
}

/** The machine's labelled ports as an IDE's Ports view: what runs where, a preview inside the lab or a tab of its own. */
export function PortsView({ ports, machine, onPreview }: { ports: LabPreviewPort[]; machine: Machine; onPreview: (port: number) => void }) {
  const { t } = useTranslation("player");
  return (
    <div className="min-h-0 flex-1 overflow-auto px-2 py-1.5 scrollbar-thin">
      <table className="w-full border-collapse text-left text-xs text-white/85">
        <thead>
          <tr className="text-white/50">
            <th className="px-2 py-1.5 font-semibold">{t("lab.env.ide.portLabel")}</th>
            <th className="px-2 py-1.5 font-semibold">{t("lab.env.ide.portNumber")}</th>
            <th className="px-2 py-1.5 font-semibold">{t("lab.env.ide.portAddress")}</th>
            <th className="px-2 py-1.5"><span className="sr-only">{t("lab.env.ide.portActions")}</span></th>
          </tr>
        </thead>
        <tbody>
          {ports.map((p) => (
            <tr key={p.port} className="group border-t border-white/8 hover:bg-white/5">
              <td className="px-2 py-1.5"><span className="inline-flex items-center gap-2 font-semibold text-white"><span aria-hidden className="size-2 rounded-full bg-pop" />{p.label}</span></td>
              <td className="px-2 py-1.5 font-code">{p.port}</td>
              <td className="px-2 py-1.5 font-code text-white/60">localhost:{p.port}</td>
              <td className="px-2 py-1">
                <span className="flex justify-end gap-1">
                  <Button variant="ghost" size="sm" onClick={() => onPreview(p.port)} className="h-7 gap-1.5 px-2 text-xs text-white/85 hover:bg-white/10 hover:text-white"><Eye aria-hidden className="size-3.5" />{t("lab.env.ide.openPreview")}</Button>
                  <Tooltip content={t("lab.project.preview.newTab")}>
                    <span className="inline-flex"><Button variant="ghost" size="iconSm" aria-label={t("lab.env.ide.newTabNamed", { label: p.label })} disabled={!machine.previewUrlOf(p.port)} onClick={() => { const url = machine.previewUrlOf(p.port); if (url) window.open(url, "_blank", "noopener"); }} className="text-white/70 hover:bg-white/10 hover:text-white"><ExternalLink aria-hidden /></Button></span>
                  </Tooltip>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
