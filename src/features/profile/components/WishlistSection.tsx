import { type Ref } from "react";
import { Link, useNavigate } from "react-router";
import { Heart, Play, RefreshCw, Search, ShoppingCart, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { priceOf, titleOf, useCartActions, useCartLines, useWishlistLines } from "@/features/cart/lib/cart-data";
import { useMyCourses } from "@/features/my-learning/lib/my-learning-data";
import { formatVnd } from "@/shared/i18n";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { Tooltip } from "@/shared/ui/Tooltip";
import { SectionHead } from "./SettingsParts";

/** Yêu thích: saved courses as rows with their price and the next step (learn, in cart, add or buy). */
export function WishlistSection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation(["profile", "common"]);
  const navigate = useNavigate();
  const wishlist = useWishlistLines();
  const cart = useCartLines();
  const myCourses = useMyCourses();
  const actions = useCartActions();
  const items = wishlist.data ?? [];
  const owned = new Set((myCourses.data ?? []).map((c) => c.courseId));
  const cartIds = new Set((cart.data ?? []).map((l) => l.courseId));
  const inCart = items.filter((w) => cartIds.has(w.courseId)).length;

  async function buy(courseId: string) {
    if (cartIds.has(courseId) || (await actions.add(courseId))) void navigate("/checkout");
  }

  let body;
  if (wishlist.isPending) body = <div className="flex flex-col gap-2 p-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-md" />)}</div>;
  else if (wishlist.isError) body = <StateCard tone="error" icon={<WifiOff aria-hidden />} title={t("wishlist.error")} actions={<Button onClick={() => void wishlist.refetch()}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>} className="py-10" />;
  else if (!items.length) body = <StateCard icon={<Heart aria-hidden />} title={t("wishlist.empty")} text={t("wishlist.emptyText")} actions={<Button variant="tactile" asChild><Link to="/courses"><Search aria-hidden />{t("wishlist.explore")}</Link></Button>} className="py-10" />;
  else body = (
    <ul className="m-0 flex list-none flex-col p-0 divide-inset-31 [--divide-end:1.25rem] sm:divide-inset-37">
      {items.map((item) => {
        const title = titleOf(item, "—");
        const { price, was } = priceOf(item);
        const image = item.course?.images?.[0]?.imageUrl;
        return (
          <li key={item.courseId} className="grid items-center gap-4 px-5 py-4 sm:grid-cols-[112px_minmax(0,1fr)_auto] max-sm:grid-cols-[88px_minmax(0,1fr)]">
            <span aria-hidden className="block aspect-video overflow-hidden rounded-md bg-soft">{image ? <img src={image} alt="" className="size-full object-cover" /> : null}</span>
            <div className="min-w-0">
              <Link to={`/courses/${item.courseId}`} className="line-clamp-2 min-h-6 py-0.5 text-base font-bold leading-snug text-fg hover:underline">{title}</Link>
              <p className="m-0 mt-0.5 truncate text-sm text-fg-muted">{[item.course?.category?.name, item.course?.instructor?.name].filter(Boolean).join(" · ")}</p>
              <p className="m-0 mt-1 text-base font-extrabold tabular-nums text-fg">{formatVnd(price)}{was ? <s className="ml-2 text-sm font-semibold text-fg-subtle">{formatVnd(was)}</s> : null}</p>
            </div>
            <div className="flex items-center gap-2 max-sm:col-span-2 max-sm:justify-end">
              {owned.has(item.courseId) ? (
                <Button variant="secondary" asChild><Link to={`/learning/${item.courseId}`}><Play aria-hidden />{t("wishlist.learn")}</Link></Button>
              ) : cartIds.has(item.courseId) ? (
                <Button variant="ghost" asChild><Link to="/cart"><ShoppingCart aria-hidden />{t("wishlist.inCart")}</Link></Button>
              ) : (
                <>
                  <Button variant="soft" disabled={actions.busy === item.courseId} onClick={() => void actions.add(item.courseId)}><ShoppingCart aria-hidden />{t("wishlist.add")}</Button>
                  <Button disabled={actions.busy === item.courseId} onClick={() => void buy(item.courseId)}>{t("wishlist.buy")}</Button>
                </>
              )}
              <Tooltip content={t("wishlist.unwish")}>
                <Button variant="ghost" size="icon" aria-label={`${t("wishlist.unwish")}: ${title}`} disabled={actions.busy === `wish:${item.courseId}`} onClick={() => void actions.unwishUndoable(item)} className="text-bad-strong">
                  <Heart aria-hidden className="fill-current" />
                </Button>
              </Tooltip>
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <SectionHead title={t("wishlist.title")} meta={items.length ? (inCart ? t("wishlist.meta", { n: items.length, m: inCart }) : t("wishlist.metaNone", { n: items.length })) : undefined} headingRef={headingRef} />
      <div className="rounded-lg bg-surface">{body}</div>
    </>
  );
}
