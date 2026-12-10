import { Link } from "react-router";
import { Heart, ShoppingCart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatVnd } from "@/shared/i18n";
import { priceOf, titleOf, type WishLine } from "../lib/cart-data";

interface WishlistStripProps {
  /** wished courses that are not in the cart */
  items: WishLine[];
  onAdd: (courseId: string) => void;
  onUnwish: (item: WishLine) => void;
  busy?: string | null;
}

/** Under the cart: up to three wished courses not in the cart, each one tap from the cart; a phone swipes through them. */
export function WishlistStrip({ items, onAdd, onUnwish, busy }: WishlistStripProps) {
  const { t } = useTranslation("cart");
  if (items.length === 0) return null;
  return (
    <section className="mt-[30px]" aria-labelledby="wish-strip">
      <div className="mb-3 flex items-baseline gap-2.5">
        <h2 id="wish-strip" className="m-0 text-xl font-extrabold text-fg">{t("wishlist.title")}</h2>
        <span className="text-[13px] font-semibold text-fg-subtle max-sm:hidden">{t("wishlist.meta", { n: items.length })}</span>
        <Link to="/user-profile?tab=wishlist" className="ml-auto inline-flex min-h-6 items-center text-[13.5px] font-extrabold text-brand hover:underline">{t("wishlist.all")}</Link>
      </div>
      <div className="grid grid-cols-3 gap-3.5 [scrollbar-width:none] max-lg:grid-cols-2 max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-2">
        {items.slice(0, 3).map((item) => {
          const title = titleOf(item, t("line.untitled"));
          const { price, was } = priceOf(item);
          const image = item.course?.images?.[0]?.imageUrl;
          return (
            <div key={item.courseId} className="grid grid-cols-[112px_minmax(0,1fr)] gap-3 rounded-2xl bg-surface p-3 shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] max-sm:shrink-0 max-sm:basis-4/5 max-sm:snap-start max-sm:grid-cols-[88px_minmax(0,1fr)]">
              <span className="block aspect-video overflow-hidden rounded-[10px] bg-soft">{image ? <img src={image} alt="" className="size-full object-cover" /> : null}</span>
              <span className="min-w-0">
                <Link to={`/courses/${item.courseId}`} className="line-clamp-2 min-h-6 text-sm font-extrabold leading-snug text-fg hover:underline">{title}</Link>
                <span className="mt-1 block text-sm font-extrabold text-fg">
                  {formatVnd(price)}{was ? <s className="ml-1.5 text-xs font-semibold text-fg-subtle">{formatVnd(was)}</s> : null}
                </span>
              </span>
              <span className="col-span-2 flex gap-2">
                <button type="button" disabled={busy === item.courseId} onClick={() => onAdd(item.courseId)} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-brand-subtle text-[12.5px] font-extrabold text-brand hover:bg-[#dcdaf8] disabled:opacity-60">
                  <ShoppingCart aria-hidden className="size-3.5" />{t("wishlist.add")}
                </button>
                <button type="button" aria-label={`${t("wishlist.unwish")}: ${title}`} disabled={busy === `wish:${item.courseId}`} onClick={() => onUnwish(item)} className="grid size-9 place-items-center rounded-[11px] text-[#be185d] shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] disabled:opacity-60">
                  <Heart aria-hidden className="size-3.5 fill-[#be185d]" />
                </button>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
