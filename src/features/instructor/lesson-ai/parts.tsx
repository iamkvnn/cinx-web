import { BookOpen, ChevronDown, Clapperboard, Code, Columns2, FileText, Heading, List, Lock, Pause, Play, Presentation, Quote, Volume2, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/Badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Tooltip } from "@/shared/ui/Tooltip";
import { btn } from "../ui/classes";
import { Tip } from "../editor/ui/Tip";
import { clock, shortDay, type PlanAllowance, type Scene, type SceneKind, type SceneSource } from "./model";

export const PLANS_PATH = "/plans?tab=creator";

export const KIND_ICON: Record<SceneKind, LucideIcon> = { title: Heading, bullets: List, code: Code, compare: Columns2, takeaway: Quote };

/** A source as a chip: file and page; the quoted passage on hover. */
export function SourceChip({ source }: { source: SceneSource }) {
  const chip = (
    <button type="button" className="inline-flex h-6 min-w-0 max-w-full items-center gap-1.5 rounded-sm bg-soft px-2 text-xs font-medium text-fg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5 [&_svg]:shrink-0">
      <BookOpen aria-hidden />
      <span className="truncate">{source.file}</span>
      <span className="shrink-0 tabular-nums text-fg-subtle">{source.locator}</span>
    </button>
  );
  return source.quote ? <Tooltip content={<span className="block max-w-72 font-normal leading-snug">“{source.quote}”</span>}>{chip}</Tooltip> : chip;
}

/** Where a scene's words come from: its sources, the instructor, or nothing yet. */
export function Provenance({ scene }: { scene: Scene }) {
  const { t } = useTranslation("studio");
  if (scene.origin === "instructor") return <Badge tone="neutral" size="sm">{t("lessonAi.mine")}</Badge>;
  return (
    <>
      {scene.aiContribution && (
        <small className="text-xs font-medium text-amber-800">{t("lessonAi.aiContribution", { detail: scene.aiContribution })}</small>
      )}
      {scene.sources.length ? scene.sources.map((source) => (
        <SourceChip key={source.materialId + "-" + source.locator} source={source} />
      )) : (
        <Tooltip content={<span className="block max-w-64 font-normal leading-snug">{t("lessonAi.noSourceHint")}</span>}>
          <Badge tone="warn" size="sm" tabIndex={0}>{t("lessonAi.unsourced")}</Badge>
        </Tooltip>
      )}
    </>
  );
}

/** Play, the position in the lesson, and the voice. */
export function Transport({ playing, onToggle, at, total, voice }: { playing: boolean; onToggle: () => void; at: number; total: number; voice: string }) {
  const { t } = useTranslation("studio");
  const Icon = playing ? Pause : Play;
  return (
    <div className="flex items-center gap-3">
      <Tip label={playing ? t("lessonAi.pause") : t("lessonAi.play")} keys="Space">
        <button type="button" aria-label={playing ? t("lessonAi.pause") : t("lessonAi.play")} onClick={onToggle} className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-on-brand transition-colors duration-fast hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-4">
          <Icon aria-hidden />
        </button>
      </Tip>
      <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label={t("lessonAi.play")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={at}>
        <span className="block h-full rounded-full bg-brand" style={{ width: `${total ? (at / total) * 100 : 0}%` }} />
      </div>
      <span className="shrink-0 text-xs font-medium tabular-nums text-fg-muted">{clock(at)} / {clock(total)}</span>
      <Tip label={t("lessonAi.voice.label")}>
        <button type="button" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-ctl px-2 text-xs font-semibold text-fg-muted ring-1 ring-inset ring-line max-sm:hidden [&_svg]:size-3.5">
          <Volume2 aria-hidden />
          {voice}
        </button>
      </Tip>
    </div>
  );
}

/** The plan's AI video minutes, as a meter that names when they come back. */
export function MinutesMeter({ plan }: { plan: PlanAllowance }) {
  const { t, i18n } = useTranslation("studio");
  if (!plan.known || !plan.video) return null;
  return (
    <Tooltip content={t("lessonAi.minutesTip", { date: shortDay(plan.resetsAt, i18n.language), cap: plan.maxVideoMinutes })}>
      <button type="button" className="inline-flex items-center gap-2 rounded-ctl px-2 py-1 text-xs font-medium text-fg-muted max-md:hidden">
        {t("lessonAi.minutes")}
        <span aria-hidden className="h-1 w-16 overflow-hidden rounded-full bg-soft"><span className="block h-full rounded-full bg-pop" style={{ width: `${plan.minutesTotal ? (plan.minutesLeft / plan.minutesTotal) * 100 : 0}%` }} /></span>
        <b className="font-semibold tabular-nums text-fg">{t("lessonAi.minutesLeft", { left: plan.minutesLeft, total: plan.minutesTotal })}</b>
      </button>
    </Tooltip>
  );
}

/** One export control: the three formats, the plan-gated ones locked in place. A reading lesson has no video to make. */
export type ExportFormat = "pdf" | "slides" | "video";

export function ExportMenu({ plan, seconds, lessonType, open, onPick, allowanceError = false, retryAllowance }: { allowanceError?: boolean; retryAllowance?: () => void; plan: PlanAllowance; seconds: number; lessonType: "VIDEO" | "ARTICLE"; open?: boolean; onPick: (format: ExportFormat) => void }) {
  const { t } = useTranslation("studio");
  const minutes = String(Math.ceil(seconds / 60));
  const pending = !plan.known || allowanceError;
  const unavailable = allowanceError ? t("lessonAi.planFailed") : t("lessonAi.planLoading");
  const rows = [
    { format: "pdf" as const, icon: FileText, label: t("lessonAi.exportPdf"), note: t("lessonAi.exportPdfNote"), locked: false },
    { format: "slides" as const, icon: Presentation, label: t("lessonAi.exportSlides"), note: t("lessonAi.exportSlidesNote"), locked: pending || !plan.slides },
    ...(lessonType === "VIDEO" ? [{ format: "video" as const, icon: Clapperboard, label: t("lessonAi.exportVideo"), note: t("lessonAi.exportVideoNote", { minutes }), locked: pending || !plan.video }] : []),
  ];
  const anyLocked = rows.some((row) => row.locked);
  return (
    <DropdownMenu open={open}>
      <DropdownMenuTrigger asChild>
        <button type="button" className={btn("primary", "md")}>{t("lessonAi.export")}<ChevronDown aria-hidden /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-float w-80">
        {rows.map(({ format, icon: Icon, label, note, locked }) => (
          <DropdownMenuItem key={format} disabled={locked} onSelect={() => onPick(format)} className="items-start gap-3 py-2.5">
            <span aria-hidden className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-ctl [&_svg]:size-4", locked ? "bg-soft text-fg-subtle" : "bg-brand-subtle text-brand")}><Icon /></span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="text-sm font-semibold">{label}</span>
              <span className="text-xs text-fg-subtle">{locked ? (pending ? unavailable : t("lessonAi.studioOnly")) : note}</span>
            </span>
            {locked ? <Lock aria-hidden className="mt-1 text-fg-subtle" /> : null}
          </DropdownMenuItem>
        ))}
        {allowanceError && retryAllowance ? (
          <DropdownMenuItem onSelect={(event) => { event.preventDefault(); retryAllowance(); }}>
            {t("lessonAi.retryPlan")}
          </DropdownMenuItem>
        ) : null}
        {anyLocked && !pending ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link to={PLANS_PATH} className="font-semibold text-brand">{t("lessonAi.seePlans")}</Link></DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
