import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Award, Check, Clock, ExternalLink, Heart, Share2, ShoppingCart, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseResponse } from "@/shared/types";
import { formatNumber, formatRating, formatVnd } from "@/shared/i18n";
import { courseLinkState } from "@/shared/lib/course-link";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { Button } from "@/shared/ui/Button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/shared/ui/ContextMenu";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/Popover";
import { coursePricing } from "@/shared/lib/course-pricing";

/**
 * Fields shown are only those CourseResponse carries (spec § Components): image, category, title,
 * instructor, rating (+count), learners, hours, price / sale price / discount, certificate.
 */
function hours(course: CourseResponse) {
  return course.duration ? Math.max(1, Math.round(course.duration / 60)) : null;
}

export function Meta({ course }: { course: CourseResponse }) {
  const { t } = useTranslation();
  const h = hours(course);
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-semibold text-fg-subtle">
      {typeof course.rating === "number" && course.rating > 0 ? (
        <span className="inline-flex items-center gap-1 font-extrabold text-warn-strong">
          <Star aria-hidden className="size-3.5 fill-star text-star" />
          {formatRating(course.rating)}
          {course.ratingCount ? <span className="font-semibold text-fg-subtle">({formatNumber(course.ratingCount)})</span> : null}
        </span>
      ) : null}
      {course.enrollmentCount ? <span>{t("card.learners", { n: formatNumber(course.enrollmentCount) })}</span> : null}
      {h ? <span>{t("card.hours", { n: h })}</span> : null}
    </span>
  );
}

export function Price({ course, large }: { course: CourseResponse; large?: boolean }) {
  const p = coursePricing(course);
  return (
    <>
      <b className={cn("font-extrabold text-fg", large ? "text-xl" : "text-[17px]")}>{formatVnd(p.effective)}</b>
      {p.original ? <s className="text-[13px] font-semibold text-fg-subtle">{formatVnd(p.original)}</s> : null}
    </>
  );
}

/** `hideCertificate` leaves the award mark to the caller (the instructor page puts it beside the price). */
// a course counts as new for 45 days after publishing, and as a bestseller from 10,000 learners
const NEW_DAYS = 45;
const BESTSELLER = 10_000;

/** The one badge a rich card shows under its discount: in a plan, bestseller or new, in that order. */
function badgeOf(course: CourseResponse): "inPlan" | "bestseller" | "new" | null {
  if (course.isInSubscription) return "inPlan";
  if ((course.enrollmentCount ?? 0) >= BESTSELLER) return "bestseller";
  const published = course.publishedAt ? Date.parse(course.publishedAt) : Number.NaN;
  return Number.isFinite(published) && Date.now() - published < NEW_DAYS * 86_400_000 ? "new" : null;
}

/** `row`: the phone shape of a rich card, a small picture at the left (defaults to `rich`). */
export function Thumb({ course, compact, hideCertificate, rich, row = rich }: { course: CourseResponse; compact?: boolean; hideCertificate?: boolean; rich?: boolean; row?: boolean }) {
  const { t } = useTranslation();
  const image = course.images?.[0]?.imageUrl;
  const badge = rich ? badgeOf(course) : null;
  return (
    // rich on a phone: a small 4:3 picture at the left of a row card
    <span data-cover className={cn("relative block aspect-video overflow-hidden bg-soft", compact && "rounded-xl", row && "max-sm:aspect-4/3 max-sm:w-34 max-sm:shrink-0 max-sm:self-start max-sm:rounded-xl")}>
      {image ? <img src={image} alt="" loading="lazy" className={cn("size-full object-cover", rich && "transition-transform duration-slow ease-standard group-hover:scale-105 motion-reduce:transition-none")} /> : null}
      {rich ? <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink/40 to-transparent" /> : null}
      {badge ? (
        <span className={cn("absolute bottom-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold shadow-sm", row && "max-sm:bottom-1.5 max-sm:left-1.5 max-sm:px-2", badge === "inPlan" ? "bg-ai text-white" : badge === "bestseller" ? "bg-star text-ink" : "bg-surface text-brand")}>
          {t(`card.${badge}`)}
        </span>
      ) : null}
      {course.discountRate ? (
        <span className={cn("absolute left-2.5 top-2.5 h-6 rounded-lg bg-pop px-2 text-xs font-extrabold leading-6 text-on-pop", row && "max-sm:left-1.5 max-sm:top-1.5 max-sm:h-5 max-sm:px-1.5 max-sm:leading-5")}>
          −{course.discountRate}%
        </span>
      ) : null}
      {course.hasCertificate && !compact && !hideCertificate ? (
        <span title={t("card.certificate")} className={cn("absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-lg bg-white/90 text-brand", row && "max-sm:hidden")}>
          <Award aria-hidden className="size-4" />
          <span className="sr-only">{t("card.certificate")}</span>
        </span>
      ) : null}
    </span>
  );
}

/** What a card's right-click menu and hover preview can do with a course; a feature provides it (cart and wishlist live there). */
export interface CourseCardActions {
  /** Not owned and not in the cart yet. */
  canAdd: (course: CourseResponse) => boolean;
  wished: (course: CourseResponse) => boolean;
  addToCart: (course: CourseResponse) => void;
  toggleWish: (course: CourseResponse) => void;
}

const ActionsContext = createContext<CourseCardActions | null>(null);
export const CourseCardActionsProvider = ActionsContext.Provider;

// desktop only: a mouse on a screen wide enough for the preview to sit beside its card
const FINE = "(hover: hover) and (pointer: fine) and (min-width: 1024px)";
const subscribeFine = (notify: () => void) => {
  const query = window.matchMedia(FINE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const useFinePointer = () => useSyncExternalStore(subscribeFine, () => window.matchMedia(FINE).matches, () => false);

const PREVIEW_DELAY = 400;

/**
 * A mouse's extras on a card: the right-click menu and, after a short hover, a raised preview. Mouse only: opened on
 * keyboard focus the preview covered the next card in the tab order. Not mounted on touch, where the card stays a plain link.
 */
function CardExtras({ course, children }: { course: CourseResponse; children: ReactNode }) {
  const { t } = useTranslation("catalog");
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.addToast);
  const actions = useContext(ActionsContext);
  const [preview, setPreview] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const wished = actions?.wished(course) ?? false;
  const canAdd = actions?.canAdd(course) ?? false;
  const href = course.id ? `/courses/${course.id}` : "/courses";

  useEffect(() => () => window.clearTimeout(timer.current), []);
  const later = (open: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPreview(open), delay);
  };
  const hold = () => window.clearTimeout(timer.current);

  async function share() {
    const url = `${window.location.origin}${href}`;
    try {
      if (navigator.share) await navigator.share({ title: course.title, url });
      else {
        await navigator.clipboard.writeText(url);
        addToast(t("cardMenu.copied"), "success");
      }
    } catch {
      // a dismissed share sheet is not an error
    }
  }

  return (
    <ContextMenu onOpenChange={(open) => { if (open) { hold(); setPreview(false); } }}>
      <Popover open={preview} onOpenChange={setPreview}>
        <ContextMenuTrigger asChild>
          <PopoverAnchor
            asChild
            onPointerEnter={(event: React.PointerEvent) => { if (event.pointerType === "mouse") later(true, PREVIEW_DELAY); }}
            onPointerLeave={() => later(false, 120)}
            onKeyDown={(event: React.KeyboardEvent) => { if (event.key === "Escape") { hold(); setPreview(false); } }}
          >
            {children}
          </PopoverAnchor>
        </ContextMenuTrigger>
        <PopoverContent
          side="right"
          align="start"
          sideOffset={12}
          collisionPadding={16}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onPointerEnter={hold}
          onPointerLeave={() => later(false, 120)}
          className="w-80 overflow-hidden p-0 font-learn"
        >
          <CoursePreview course={course} wished={wished} canAdd={canAdd} onAdd={actions ? () => actions.addToCart(course) : undefined} onWish={actions ? () => actions.toggleWish(course) : undefined} />
        </PopoverContent>
      </Popover>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => navigate(href, { viewTransition: true, state: courseLinkState(course) })}><ExternalLink aria-hidden />{t("cardMenu.open")}</ContextMenuItem>
        {actions ? <ContextMenuItem onSelect={() => actions.toggleWish(course)}><Heart aria-hidden className={cn(wished && "fill-current")} />{wished ? t("cardMenu.unwish") : t("cardMenu.wish")}</ContextMenuItem> : null}
        {canAdd ? <ContextMenuItem onSelect={() => actions?.addToCart(course)}><ShoppingCart aria-hidden />{t("cardMenu.add")}</ContextMenuItem> : null}
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => void share()}><Share2 aria-hidden />{t("cardMenu.share")}</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

/** The raised preview: a larger cover, the description, a few facts and the two quick actions. */
function CoursePreview({ course, wished, canAdd, onAdd, onWish }: { course: CourseResponse; wished: boolean; canAdd: boolean; onAdd?: () => void; onWish?: () => void }) {
  const { t } = useTranslation("catalog");
  const { t: tc } = useTranslation();
  const image = course.images?.[0]?.imageUrl;
  const h = hours(course);
  const outcomes = (course.outcomes ?? []).slice(0, 3);
  return (
    <div>
      <span className="relative block aspect-video bg-soft">{image ? <img src={image} alt="" className="size-full object-cover" /> : null}</span>
      <div className="flex flex-col gap-3 p-4">
        <div>
          {course.category?.name ? <span className="text-xs font-bold text-brand">{course.category.name}</span> : null}
          <p className="m-0 mt-0.5 line-clamp-2 text-base font-extrabold leading-snug text-fg">{course.title}</p>
        </div>
        {course.description ? <p className="m-0 line-clamp-3 text-sm leading-relaxed text-fg-muted">{course.description}</p> : null}
        {outcomes.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-fg">
            {outcomes.map((line) => <li key={line} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-ok-strong" /><span className="line-clamp-2">{line}</span></li>)}
          </ul>
        ) : null}
        <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-fg-muted">
          {h ? <span className="inline-flex items-center gap-1"><Clock aria-hidden className="size-3.5" />{tc("card.hours", { n: h })}</span> : null}
          {typeof course.rating === "number" && course.rating > 0 ? <span className="inline-flex items-center gap-1"><Star aria-hidden className="size-3.5 fill-star text-star" />{formatRating(course.rating)}</span> : null}
          {course.hasCertificate ? <span className="inline-flex items-center gap-1"><Award aria-hidden className="size-3.5" />{tc("card.certificate")}</span> : null}
        </p>
        <div className="flex items-center gap-2">
          {canAdd && onAdd ? (
            <Button size="sm" className="flex-1" onClick={onAdd}><ShoppingCart aria-hidden />{tc("card.addToCart")}</Button>
          ) : (
            <Button size="sm" variant="soft" className="flex-1" asChild><Link to={course.id ? `/courses/${course.id}` : "/courses"}>{t("cardMenu.open")}</Link></Button>
          )}
          {onWish ? (
            <Button size="iconSm" variant="secondary" aria-pressed={wished} aria-label={wished ? t("cardMenu.unwish") : t("cardMenu.wish")} onClick={onWish} className={cn(wished && "text-bad")}>
              <Heart aria-hidden className={cn(wished && "fill-current")} />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Names the clicked card's cover for the view transition, so the course page's hero grows out of it. */
function nameCover(event: MouseEvent<HTMLElement>, courseId?: string) {
  if (!courseId || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  const cover = event.currentTarget.closest("article")?.querySelector<HTMLElement>("[data-cover]");
  if (!cover) return;
  cover.style.viewTransitionName = `course-cover-${courseId}`;
  // a navigation that never happens must not leave the name behind
  window.setTimeout(() => { cover.style.viewTransitionName = ""; }, 4000);
}

interface CourseCardProps {
  course: CourseResponse;
  /** A line above the category, e.g. why the course is recommended. */
  note?: ReactNode;
  /** Controls beside the price, raised above the stretched link so they do not open the course. */
  action?: ReactNode;
  /** Called when the card's link is followed; navigation is not delayed. */
  onOpen?: () => void;
  /** Image first; three lines of text (title, instructor and rating, price), one badge (the catalog and course rail). */
  rich?: boolean;
  /** With `rich`: keeps the image-on-top shape on a phone too, e.g. a slide in a carousel. */
  stacked?: boolean;
}

/**
 * The whole card opens the course (a stretched link on the title); the instructor line is its own link above it,
 * so no anchor sits inside another.
 */
export function CourseCard({ course, note, action, onOpen, rich, stacked }: CourseCardProps) {
  const { t } = useTranslation();
  const fine = useFinePointer();
  const row = rich && !stacked;
  const instructor = course.instructor;
  const byline = (
    <>
      {instructor?.avatarUrl ? <img src={instructor.avatarUrl} alt="" className="size-5 rounded-full object-cover" /> : null}
      <span className="truncate">{instructor?.name}</span>
    </>
  );
  const card = (
    <article className={cn("group relative isolate flex flex-col overflow-hidden rounded-2xl bg-surface font-learn shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(20,19,43,.08),0_0_0_1px_var(--color-line)]", row && "max-sm:flex-row max-sm:gap-3 max-sm:p-2.5")}>
      <Thumb course={course} rich={rich} row={row} />
      <span className={cn("flex flex-1 flex-col gap-1.5 px-3.5 pb-3.5 pt-3", row && "max-sm:min-w-0 max-sm:gap-1 max-sm:p-0 max-sm:py-0.5")}>
        {note}
        {course.category?.name && !rich ? <span className="line-clamp-1 text-xs font-bold text-brand">{course.category.name}</span> : null}
        {/* a block 24px tall, so the link itself is a target; the scroll margin keeps it clear of sticky bars when focused */}
        <Link
          viewTransition
          to={course.id ? `/courses/${course.id}` : "/courses"}
          state={courseLinkState(course)}
          onClick={(event) => { nameCover(event, course.id); onOpen?.(); }}
          aria-label={course.title || t("card.untitled")}
          className="block min-h-6 scroll-mt-40 after:absolute after:inset-0 after:content-['']"
        >
          <b className={cn("line-clamp-2 min-h-[2.7em] text-[15.5px] font-extrabold leading-[1.35] text-fg", row && "max-sm:line-clamp-3 max-sm:min-h-0")}>{course.title}</b>
        </Link>
        {rich ? (
          <span className="flex min-w-0 items-center gap-1.5 text-sm text-fg-muted">
            <span className="truncate">{instructor?.name}</span>
            {typeof course.rating === "number" && course.rating > 0 ? (
              <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-fg"><Star aria-hidden className="size-3.5 fill-star text-star" />{formatRating(course.rating)}</span>
            ) : null}
          </span>
        ) : instructor?.id ? (
          <Link to={`/instructors/${instructor.id}`} aria-label={instructor.name || t("card.instructor")} className="relative z-10 flex min-h-6 w-fit max-w-full items-center gap-2 text-[13px] font-semibold text-fg-muted hover:text-brand hover:underline">
            {byline}
          </Link>
        ) : (
          <span className="flex items-center gap-2 text-[13px] font-semibold text-fg-muted">{byline}</span>
        )}
        {rich ? null : <Meta course={course} />}
        <span className={cn("mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-1.5", row && "max-sm:pt-1")}>
          <Price course={course} />
          {action ? <span className="relative z-10 ml-auto self-center">{action}</span> : null}
        </span>
      </span>
    </article>
  );
  return fine && course.id ? <CardExtras course={course}>{card}</CardExtras> : card;
}

interface CourseListRowProps {
  course: CourseResponse;
  onAddToCart?: (courseId: string) => void;
  onToggleWishlist?: (courseId: string) => void;
  adding?: boolean;
  /** The viewer already owns it: "Vào học" replaces the cart button. */
  enrolled?: boolean;
}

/** List-view row: the card's data plus the description and a direct add-to-cart. */
export function CourseListRow({ course, onAddToCart, onToggleWishlist, adding, enrolled }: CourseListRowProps) {
  const { t } = useTranslation();
  const href = course.id ? `/courses/${course.id}` : "/courses";
  return (
    // Container queries: the row sits in columns of any width (page grid, gallery), so the viewport is the wrong ruler.
    <div className="@container">
    <article className="grid grid-cols-[112px_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-2xl bg-surface p-3.5 font-learn shadow-[0_0_0_1px_var(--color-line)] transition hover:shadow-[0_10px_24px_rgba(20,19,43,.08),0_0_0_1px_var(--color-line)] @md:grid-cols-[160px_minmax(0,1fr)] @2xl:grid-cols-[240px_minmax(0,1fr)_160px] @2xl:gap-x-5">
      <Link to={href} state={courseLinkState(course)} tabIndex={-1} aria-hidden aria-label={course.title || t("card.untitled")}>
        <Thumb course={course} compact />
      </Link>
      <div className="min-w-0">
        {course.category?.name ? <span className="text-xs font-bold text-brand">{course.category.name}</span> : null}
        <Link viewTransition to={href} state={courseLinkState(course)} aria-label={course.title || t("card.untitled")} className="my-1.5 block break-words text-lg font-extrabold leading-snug text-fg hover:text-brand">{course.title}</Link>
        {course.description ? <p className="m-0 mb-2.5 line-clamp-2 text-[13.5px] leading-relaxed text-fg-muted">{course.description}</p> : null}
        <span className="flex items-center gap-2 text-[13px] font-semibold text-fg-muted">
          {course.instructor?.avatarUrl ? <img src={course.instructor.avatarUrl} alt="" className="size-[22px] rounded-full object-cover" /> : null}
          {course.instructor?.name}
        </span>
        <span className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
          <Meta course={course} />
          {course.hasCertificate ? (
            <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand"><Award aria-hidden className="size-3.5" />{t("card.certificate")}</span>
          ) : null}
        </span>
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-2 @2xl:col-span-1 @2xl:flex-col @2xl:items-end @2xl:gap-1.5">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 @2xl:flex-col @2xl:items-end @2xl:gap-1"><Price course={course} large /></span>
        {onToggleWishlist && course.id ? (
          <button type="button" onClick={() => onToggleWishlist(course.id!)} className="inline-flex min-h-6 items-center gap-1.5 text-[13px] font-bold text-fg-muted hover:text-brand">
            <Heart aria-hidden className="size-4" />{t("card.wishlist")}
          </button>
        ) : null}
        {course.id && enrolled ? (
          <Link to={`/learning/${course.id}`} className="tactile ml-auto inline-flex h-[42px] shrink-0 items-center rounded-[14px] bg-pop @2xl:ml-0 @2xl:mt-auto px-4 text-sm font-extrabold text-on-pop [--depth:var(--color-pop-depth)]">
            {t("card.goToCourse")}
          </Link>
        ) : course.id ? (
          !onAddToCart ? (
            <Link to={href} className="tactile ml-auto inline-flex h-[42px] shrink-0 items-center rounded-[14px] @2xl:ml-0 @2xl:mt-auto bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">
              {t("card.addToCart")}
            </Link>
          ) : (
            <button
              type="button"
              disabled={adding}
              onClick={() => onAddToCart(course.id!)}
              className="tactile ml-auto inline-flex h-[42px] shrink-0 items-center rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60 @2xl:ml-0 @2xl:mt-auto"
            >
              {t("card.addToCart")}
            </button>
          )
        ) : null}
      </div>
    </article>
    </div>
  );
}
