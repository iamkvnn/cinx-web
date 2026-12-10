import { Link } from "react-router";
import { Check, Heart, Play, ShoppingCart, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { CourseResponse } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { durationLabel } from "./course-model";
import { coursePricing } from "@/shared/lib/course-pricing";

export type PurchaseMode = "loading" | "buy" | "incart" | "owned";

interface CoursePurchaseBarProps {
  course?: CourseResponse;
  mode: PurchaseMode;
  minutes: number;
  lessonCount: number;
  previewCount: number;
  progress?: { done: number; total: number } | null;
  wishlisted?: boolean;
  busy?: boolean;
  resumeHref?: string;
  onAdd?: () => void;
  onBuyNow?: () => void;
  onRemove?: () => void;
  onToggleWishlist?: () => void;
  className?: string;
  /** The viewer's plan opens this course: learn now instead of buying. */
  planHeld?: boolean;
  /** Slid out of sight while the page shows its own purchase (the ticket) on screen. */
  away?: boolean;
}

const primary =
  "tactile inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60 " +
  "max-md:h-11 max-md:px-4 max-md:text-sm";
const ghost =
  "inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] bg-surface px-5 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft disabled:opacity-60 " +
  "max-md:h-11 max-md:px-3";
// phones: the button keeps only its icon, the label stays for screen readers
const iconOnSmall = "max-sm:w-11 max-sm:px-0";

/**
 * The course page's purchase, pinned to the bottom of the window (frame of PathPurchaseBar, actions of this page).
 * Below lg it is one row without the title (about 64px below md); on phones secondary actions shrink to icons.
 */
export function CoursePurchaseBar(props: CoursePurchaseBarProps) {
  const { t } = useTranslation("course");
  const { course, mode, minutes, lessonCount, previewCount, progress, wishlisted, busy, resumeHref, onAdd, onBuyNow, onRemove, onToggleWishlist, className, planHeld, away } = props;
  const duration = durationLabel(t, minutes);
  const { effective, list: price, off } = coursePricing(course);
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section
      aria-label={t("bar.label")}
      data-pinned-bar=""
      aria-hidden={away || undefined}
      inert={away}
      className={cn(
        "fixed inset-x-0 bottom-(--bottom-offset) z-sticky border-t border-line bg-surface/95 font-learn backdrop-blur-md transition-[opacity,translate] duration-base ease-standard motion-reduce:transition-none",
        away && "pointer-events-none translate-y-4 opacity-0",
        className,
      )}
    >
      <div className="mx-auto flex min-h-20 max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-8 py-3 max-lg:flex-nowrap max-md:min-h-0 max-md:gap-x-2.5 max-md:px-4 max-md:py-2.5">
        {mode === "loading" || !course ? (
          <>
            <Skeleton className="h-[34px] w-[260px] max-lg:hidden" />
            <span className="flex-1" />
            <Skeleton className="h-7 w-[180px] max-md:w-[110px]" />
            <Skeleton className="h-12 w-[220px] rounded-[14px] max-md:h-11 max-md:w-[150px]" />
          </>
        ) : (
          <>
            <span className="max-w-[420px] text-[15px] font-extrabold leading-snug text-fg max-lg:hidden">
              {course.title}
              <small className="block text-[12.5px] font-semibold text-fg-subtle">
                {duration ? `${duration} · ` : ""}{t("bar.lessons", { l: lessonCount })}
                {previewCount > 0 && mode !== "owned" ? t("bar.subtitlePreviews", { p: previewCount }) : ""}
                {course.hasCertificate ? t("bar.subtitleCert") : ""}
              </small>
            </span>
            <span className="flex-1 max-lg:hidden" />
            {planHeld && mode !== "owned" ? (
              <>
                <b className="text-sm font-extrabold text-ok-strong max-lg:min-w-0 max-lg:flex-1">{t("card.inPlan")}</b>
                <Link to={`/learning/${course.id}`} className={primary}><Play aria-hidden className="size-4" />{t("card.learnNow")}</Link>
              </>
            ) : mode === "owned" ? (
              <>
                <span className="flex items-center gap-3.5 max-lg:min-w-0 max-lg:flex-1">
                  <span className="min-w-0">
                    <b className="block text-sm font-extrabold leading-tight text-fg max-md:truncate">{t("bar.owned")}</b>
                    {progress ? <small className="block text-xs font-semibold text-fg-subtle max-md:truncate">{t("bar.progress", { x: percent, a: progress.done, b: progress.total })}</small> : null}
                  </span>
                  {progress ? (
                    <span className="h-2.5 w-[220px] overflow-hidden rounded-[10px] bg-soft max-md:hidden" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                      <i className="block h-full rounded-[10px] bg-pop" style={{ width: `${percent}%` }} />
                    </span>
                  ) : null}
                </span>
                <Link to={resumeHref ?? `/learning/${course.id}`} className={primary}>
                  <Play aria-hidden className="size-4" />{t("bar.continue")}
                </Link>
              </>
            ) : (
              <>
                <span aria-live="polite" className="flex items-baseline gap-2.5 max-lg:min-w-0 max-lg:flex-1 max-md:flex-wrap max-md:gap-x-2 max-md:gap-y-0.5">
                  <b className="text-[26px] font-extrabold leading-none text-fg max-md:text-xl">{formatVnd(effective)}</b>
                  {off > 0 ? <s className="text-sm font-semibold text-fg-subtle max-md:text-xs">{formatVnd(price)}</s> : null}
                  {off > 0 ? <em className="h-6 rounded-lg bg-pop px-2 text-xs font-extrabold not-italic leading-6 text-on-pop max-sm:hidden">−{off}%</em> : null}
                </span>
                {mode === "incart" ? (
                  <>
                    <span className="inline-flex h-8 items-center gap-2 rounded-full bg-ok-subtle px-3 text-[13px] font-extrabold text-ok-strong max-md:hidden">
                      <Check aria-hidden className="size-[15px]" />{t("bar.inCart")}
                    </span>
                    <button type="button" disabled={busy} onClick={onRemove} className={cn(ghost, iconOnSmall)}>
                      <Trash2 aria-hidden className="size-4 sm:hidden" />
                      <span className="max-sm:sr-only">{t("bar.remove")}</span>
                    </button>
                    <Link to="/cart" className={primary}><ShoppingCart aria-hidden className="size-4" />{t("bar.viewCart")}</Link>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onToggleWishlist}
                      aria-pressed={Boolean(wishlisted)}
                      aria-label={wishlisted ? t("bar.unwishlist") : t("bar.wishlist")}
                      className={cn("grid size-12 shrink-0 place-items-center rounded-[14px] shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft max-md:size-11", wishlisted ? "text-bad" : "text-fg-muted")}
                    >
                      <Heart aria-hidden className={cn("size-5", wishlisted && "fill-current")} />
                    </button>
                    <button type="button" disabled={busy} onClick={onBuyNow} className={ghost}>{t("bar.buyNow")}</button>
                    <button type="button" disabled={busy} onClick={onAdd} className={cn(primary, iconOnSmall)}>
                      <ShoppingCart aria-hidden className="size-4" />
                      <span className="max-sm:sr-only">{t("bar.add")}</span>
                    </button>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
