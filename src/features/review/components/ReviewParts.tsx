import { ArrowDown, ArrowUp, Check, GraduationCap, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { ReviewAnswer } from "@/shared/types/review";
import { INTERVALS, whenLabel } from "../lib/schedule";

/** Five pips, filled up to the box; the box in words for a screen reader. */
export function BoxPips({ box, className }: { box: number; className?: string }) {
  const { t } = useTranslation("review");
  return (
    <span role="img" aria-label={t("v2.boxOf", { n: box })} className={cn("inline-flex items-center gap-0.5", className)}>
      {INTERVALS.map((_, i) => <i key={i} className={cn("block h-2 w-1.5 rounded-xs", i < box ? "bg-brand" : "bg-line")} />)}
    </span>
  );
}

/** Where a checked question went: verdict, move and when it comes back, in one line. */
export function VerdictLine({ answer, from, className }: { answer: ReviewAnswer; from: number; className?: string }) {
  const { t } = useTranslation("review");
  const tone = answer.graduated ? "text-ok-strong" : answer.correct ? "text-ok-strong" : "text-bad-strong";
  const Icon = answer.graduated ? GraduationCap : answer.correct ? Check : X;
  const move = answer.graduated ? t("v2.move.graduate") : answer.correct ? t("v2.move.up", { to: answer.box }) : t("v2.move.reset");
  const MoveIcon = answer.correct ? ArrowUp : ArrowDown;
  return (
    <p role="status" className={cn("m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-base", className)}>
      <b className={cn("inline-flex items-center gap-1.5 font-bold", tone)}><Icon aria-hidden className="size-4" />{answer.graduated ? t("v2.verdict.graduated") : answer.correct ? t("v2.verdict.right") : t("v2.verdict.wrong")}</b>
      <span aria-hidden className="text-fg-subtle">·</span>
      <span className="inline-flex items-center gap-1 font-semibold text-fg">
        {answer.box !== from || answer.graduated ? <MoveIcon aria-hidden className={cn("size-3.5", tone)} /> : null}{move}
      </span>
      <span aria-hidden className="text-fg-subtle">·</span>
      <span className="text-fg-muted">{whenLabel(answer, t)}</span>
    </p>
  );
}
