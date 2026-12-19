import { useSyncExternalStore } from "react";
import { Link } from "react-router";
import { Award, Ban, CircleCheck, Clock, Heart, Play, Trash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { CartLine as CartLineData } from "@/shared/types";
import { SwipeRow } from "@/shared/ui/SwipeRow";
import { priceOf, titleOf } from "../lib/cart-data";

const COARSE = "(pointer: coarse)";
const subscribeCoarse = (notify: () => void) => {
  const query = window.matchMedia(COARSE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

interface CartLineProps {
  line: CartLineData;
  wished: boolean;
  /** Ticked to buy now; a stopped or owned line cannot be ticked. */
  selected: boolean;
  onSelect: () => void;
  onToggleWish: () => void;
  /** Swipe right: saves the course to the wishlist and takes it out of the cart. */
  onMove?: () => void;
  onRemove: () => void;
  busy?: boolean;
}

/**
 * One course in the cart: cover, topic, title, instructor, facts, the wishlist toggle and remove; stopped/owned flagged.
 * On a phone it is a row: a small picture beside title and price, the actions on their own line below.
 */
export function CartLine({ line, wished, selected, onSelect, onToggleWish, onMove, onRemove, busy = false }: CartLineProps) {
  const { t } = useTranslation("cart");
  // swipe is for touch; a mouse already has the buttons in the row
  const touch = useSyncExternalStore(subscribeCoarse, () => window.matchMedia(COARSE).matches, () => false);
  const course = line.course;
  const title = titleOf(line, t("line.untitled"));
  const { price, was } = priceOf(line);
  const flag = !line.sellable ? "stopped" : line.owned ? "owned" : null;
  const image = course?.images?.[0]?.imageUrl;
  const hours = course?.duration ? Math.max(1, Math.round(course.duration / 60)) : null;

  const tone = cn(
    flag === "stopped" && "bg-[linear-gradient(90deg,#fff5f5,var(--color-surface)_60%)] shadow-[0_0_0_1.5px_#fecaca]",
    flag === "owned" && "bg-[linear-gradient(90deg,var(--color-brand-subtle),var(--color-surface)_60%)] shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--color-brand)_35%,transparent)]",
  );
  const picture = image ? <img src={image} alt="" className={cn("size-full object-cover", flag === "stopped" && "opacity-75 grayscale-[.7]")} /> : null;
  const facts = flag === "stopped" ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#b91c1c]"><Ban aria-hidden className="size-3.5" />{t("line.stopped")}</span>
  ) : flag === "owned" ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand"><CircleCheck aria-hidden className="size-3.5" />{t("line.owned")}</span>
  ) : (
    <span className="flex flex-wrap gap-3 text-[12.5px] font-semibold text-fg-muted max-sm:hidden [&_svg]:size-[13px]">
      {hours ? <span className="inline-flex items-center gap-[5px]"><Clock aria-hidden />{t("line.hours", { n: hours })}</span> : null}
      {course?.hasCertificate ? <span className="inline-flex items-center gap-[5px]"><Award aria-hidden />{t("line.cert")}</span> : null}
    </span>
  );
  const actions = (
    <span className="flex gap-1.5 max-sm:-mx-1.5 max-sm:border-t max-sm:border-dashed max-sm:border-line max-sm:pt-1.5">
      <button
        type="button"
        aria-pressed={wished}
        aria-label={t("line.wishLabel", { title })}
        disabled={busy}
        onClick={onToggleWish}
        className={cn("inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-bold hover:bg-soft disabled:opacity-60", wished ? "text-[#be185d]" : "text-fg-muted hover:text-fg")}
      >
        <Heart aria-hidden className={cn("size-3.5", wished && "fill-[#be185d]")} />{wished ? t("line.wished") : t("line.wish")}
      </button>
      <button
        type="button"
        aria-label={t("line.removeLabel", { title })}
        disabled={busy}
        onClick={onRemove}
        className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] font-bold text-fg-muted hover:bg-soft hover:text-fg disabled:opacity-60"
      >
        <Trash aria-hidden className="size-3.5" />{t("line.remove")}
      </button>
    </span>
  );
  const priceBlock = flag === "stopped" ? (
    <button type="button" disabled={busy} onClick={onRemove} className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] bg-ink px-3 text-[12.5px] font-extrabold text-white disabled:opacity-60">
      <Trash aria-hidden className="size-3.5" />{t("line.stoppedAction")}
    </button>
  ) : flag === "owned" ? (
    <Link to={`/learning/${line.courseId}`} className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] bg-ink px-3 text-[12.5px] font-extrabold text-white">
      <Play aria-hidden className="size-3.5" />{t("line.ownedAction")}
    </Link>
  ) : (
    <>
      <b className="text-lg font-extrabold leading-none text-fg">{formatVnd(price)}</b>
      {was ? (
        <>
          <s className="text-[12.5px] font-semibold text-fg-subtle">{formatVnd(was)}</s>
          <span className="h-[22px] rounded-[7px] bg-pop-subtle px-2 text-[11px] font-extrabold leading-[22px] text-on-pop">{t("line.off", { p: Math.round((1 - price / was) * 100) })}</span>
        </>
      ) : null}
    </>
  );

  const row = (
    <article
      className={cn(
        touch && "ring-inset hover:translate-y-0",
        "grid grid-cols-[168px_minmax(0,1fr)_auto] gap-x-4.5 gap-y-1 rounded-2xl bg-surface p-4 shadow-xs ring-1 ring-line transition-[translate,box-shadow] duration-base ease-standard hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none max-sm:grid-cols-[96px_minmax(0,1fr)] max-sm:gap-x-3 max-sm:gap-y-2 max-sm:p-3",
        tone,
      )}
    >
      <span className="relative row-span-2 block aspect-video self-center overflow-hidden rounded-xl bg-soft max-sm:aspect-4/3 max-sm:self-start max-sm:rounded-lg">
        {picture}
        <label className="absolute left-2 top-2 grid size-7 cursor-pointer place-items-center rounded-lg bg-surface/95 shadow-sm">
          <input
            type="checkbox"
            checked={selected}
            disabled={Boolean(flag) || busy}
            onChange={onSelect}
            aria-label={t("line.selectLabel", { title })}
            className="size-4 cursor-pointer rounded border-line-strong text-brand focus:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </label>
      </span>
      <span className="col-start-2 row-start-1 flex min-w-0 flex-col gap-1">
        {course?.category?.name ? <small className="text-xs font-extrabold text-brand max-sm:hidden">{course.category.name}</small> : null}
        <b className="line-clamp-2 text-base font-extrabold leading-snug text-fg max-sm:text-sm">{title}</b>
        {course?.instructor?.name ? <span className="truncate text-xs font-semibold text-fg-muted">{t("line.by", { name: course.instructor.name })}</span> : null}
        {facts}
      </span>
      <span className="col-start-3 row-span-2 row-start-1 flex flex-col items-end justify-center gap-1.5 text-right max-sm:col-start-2 max-sm:row-span-1 max-sm:row-start-2 max-sm:flex-row max-sm:flex-wrap max-sm:items-baseline max-sm:justify-start max-sm:gap-x-2 max-sm:text-left">
        {priceBlock}
      </span>
      <span className="col-start-2 row-start-2 self-end max-sm:col-span-2 max-sm:col-start-1 max-sm:row-start-3">{actions}</span>
    </article>
  );
  if (!touch) return row;
  const movable = !flag && onMove;
  return (
    <SwipeRow
      className="rounded-2xl"
      leading={movable ? [{ label: t("line.wish"), icon: Heart, tone: "brand", onAction: onMove }] : []}
      trailing={[{ label: t("line.remove"), icon: Trash, tone: "danger", onAction: onRemove }]}
    >
      {row}
    </SwipeRow>
  );
}
