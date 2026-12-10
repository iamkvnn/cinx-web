import { Link } from "react-router";
import { Play, ShoppingCart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatVnd } from "@/shared/i18n";

interface PathPurchaseBarProps {
  name: string;
  courseCount: number;
  hours: number;
  /** What is left to buy; `original` is struck through when larger. */
  total: number;
  original: number;
  ownedCount: number;
  toBuyCount: number;
  /** Every course owned: "Học tiếp" opens this one. */
  continueCourseId?: string;
  busy?: boolean;
  onAddAll: () => void;
}

/** The path page's purchase, pinned to the bottom of the window. */
export function PathPurchaseBar(props: PathPurchaseBarProps) {
  const { t } = useTranslation("path");
  const { name, courseCount, hours, total, original, ownedCount, toBuyCount, continueCourseId, busy, onAddAll } = props;
  const allOwned = ownedCount >= courseCount;

  return (
    <section
      aria-label={t("bar.label")}
      data-pinned-bar=""
      className="fixed inset-x-0 bottom-(--bottom-offset) z-sticky border-t border-line bg-surface/95 font-learn backdrop-blur-md"
    >
      <div className="mx-auto flex min-h-20 max-w-[1600px] flex-wrap items-center gap-x-[18px] gap-y-2 px-8 py-3">
        <span className="text-base font-extrabold leading-snug text-fg">
          {allOwned ? t("bar.allOwned", { name }) : t("title", { name })}
          <small className="block text-[13px] font-semibold text-fg-subtle">{t("bar.subtitle", { n: courseCount, h: hours })}</small>
        </span>
        <span className="flex-1" />
        {allOwned ? (
          continueCourseId ? (
            <Link to={`/learning/${continueCourseId}`} className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover">
              <Play aria-hidden className="size-4" />{t("bar.continue")}
            </Link>
          ) : null
        ) : (
          <>
            <span aria-live="polite" className="flex flex-col items-end gap-[5px]">
              <span className="flex items-baseline gap-2.5">
                <b className="text-[26px] font-extrabold leading-none text-fg">{formatVnd(total)}</b>
                {original > total ? <s className="text-sm font-semibold text-fg-subtle">{formatVnd(original)}</s> : null}
              </span>
              {ownedCount > 0 ? <small className="text-xs font-semibold text-ok-strong">{t("bar.ownedNote", { x: ownedCount })}</small> : null}
            </span>
            <button
              type="button"
              disabled={busy || toBuyCount === 0}
              onClick={onAddAll}
              className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60"
            >
              <ShoppingCart aria-hidden className="size-4" />
              {ownedCount > 0 ? t("bar.addRest", { y: toBuyCount }) : t("bar.addAll")}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
