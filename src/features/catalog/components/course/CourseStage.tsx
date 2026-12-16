import { useEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";
import { Link } from "react-router";
import { ArrowRight, Award, CirclePlay, Clock, Flag, Heart, Play, Route, ShieldCheck, ShoppingCart, Sparkles, Star, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatNumber, formatRating, formatVnd } from "@/shared/i18n";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";
import type { CourseResponse } from "@/shared/types";
import type { FeaturedPath } from "@/shared/types/featured";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/shared/ui/Accordion";
import { Button } from "@/shared/ui/Button";
import type { CoursePlanAccess } from "./course-plan";
import { LessonRow } from "./CourseJourney";
import { CoursePathRoad } from "./CoursePathRoad";
import type { PurchaseMode } from "./CoursePurchaseBar";
import { PromoVideoDialog } from "./PromoVideoDialog";
import { Reveal } from "./Reveal";
import { clock, durationLabel, sumMinutes, type JourneyChapter, type LessonKind } from "./course-model";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";
import { coursePricing } from "@/shared/lib/course-pricing";

/*
 * The course page: a hero about the course alone with a large ticket, the path in its own band
 * when the course has one, and the rest in sections under a sticky section bar.
 */

export interface BuyState {
  course: CourseResponse;
  mode: Exclude<PurchaseMode, "loading">;
  plan: CoursePlanAccess | null;
  progress: { done: number; total: number } | null;
  wishlisted: boolean;
  busy: boolean;
  resumeHref: string;
  onAdd: () => void;
  onBuyNow: () => void;
  onToggleWishlist: () => void;
}

const KINDS: LessonKind[] = ["VIDEO", "ARTICLE", "QUIZ", "ASSIGNMENT", "LAB"];

/** The price with its strike and discount; `invert` for a dark ground. */
function PriceTag({ course, size = "md", invert }: { course: CourseResponse; size?: "sm" | "md" | "xl"; invert?: boolean }) {
  const { effective, list: price, off } = coursePricing(course);
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
      <b className={cn("font-extrabold leading-none tracking-tight", size === "xl" ? "text-4xl" : size === "md" ? "text-2xl" : "text-lg", invert ? "text-white" : "text-fg")}>{formatVnd(effective)}</b>
      {off > 0 ? <s className={cn(size === "xl" ? "text-base" : "text-sm", invert ? "text-white/50" : "text-fg-subtle")}>{formatVnd(price)}</s> : null}
      {off > 0 ? <em className="rounded-sm bg-pop px-1.5 py-0.5 text-xs font-extrabold not-italic text-on-pop">−{off}%</em> : null}
    </span>
  );
}

/** The one next step for the state: continue, learn with the plan, view the cart, or add to the cart. */
function PrimaryAction({ s, size = "md", className: base }: { s: BuyState; size?: "sm" | "md" | "lg"; className?: string }) {
  const { t } = useTranslation("course");
  const [firstMode] = useState(s.mode);
  // one soft pop when the state changes (added to the cart), never on first paint
  const className = cn(base, s.mode !== firstMode && "motion-safe:animate-pop-in");
  if (s.mode === "owned") return <Button asChild variant="tactile" size={size} className={className}><Link to={s.resumeHref}><Play aria-hidden />{t("bar.continue")}</Link></Button>;
  if (s.plan?.held) return <Button asChild variant="tactile" size={size} className={className}><Link to={`/learning/${s.course.id}`}><Play aria-hidden />{t("card.learnNow")}</Link></Button>;
  if (s.mode === "incart") return <Button asChild variant="tactile" size={size} className={className}><Link to="/cart"><ShoppingCart aria-hidden />{t("bar.viewCart")}</Link></Button>;
  return <Button variant="tactile" size={size} disabled={s.busy} onClick={s.onAdd} className={className}><ShoppingCart aria-hidden />{t("bar.add")}</Button>;
}

/** What the state says above the action, in place of the price when there is nothing to pay. */
function StateLine({ s, size = "md", invert }: { s: BuyState; size?: "sm" | "md" | "xl"; invert?: boolean }) {
  const { t } = useTranslation("course");
  const percent = s.progress && s.progress.total ? Math.round((s.progress.done / s.progress.total) * 100) : 0;
  if (s.mode === "owned") return <b className={cn("font-extrabold", size === "xl" ? "text-2xl" : "text-base", invert ? "text-white" : "text-fg")}>{t("bar.owned")} · {percent}%</b>;
  if (s.plan?.held) return <span className={cn("inline-flex items-center gap-1.5 font-extrabold", size === "xl" ? "text-2xl" : "text-base", invert ? "text-pop" : "text-ok-strong")}><Sparkles aria-hidden className="size-5" />{t("card.inPlan")}</span>;
  return <PriceTag course={s.course} size={size} invert={invert} />;
}

function WishButton({ s, invert }: { s: BuyState; invert?: boolean }) {
  const { t } = useTranslation("course");
  if (s.mode !== "buy" || s.plan?.held) return null;
  return (
    <button
      type="button"
      onClick={s.onToggleWishlist}
      aria-pressed={s.wishlisted}
      aria-label={s.wishlisted ? t("bar.unwishlist") : t("bar.wishlist")}
      className={cn("grid size-12 shrink-0 place-items-center rounded-full transition-colors duration-fast", invert ? "text-white/80 ring-1 ring-white/20 hover:bg-white/10" : "text-fg-muted ring-1 ring-line hover:bg-soft", s.wishlisted && "text-bad")}
    >
      <Heart aria-hidden className={cn("size-5", s.wishlisted && "fill-current")} />
    </button>
  );
}

const RIM = "linear-gradient(140deg, rgba(255,255,255,.9) 0%, rgba(255,255,255,.2) 30%, rgba(132,204,22,.8) 62%, rgba(255,255,255,.5) 100%)";
const RING = "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)";
const TEAR = 150;

/**
 * The ticket in liquid-metal glass: a chrome rim, a near-solid ink pane (readable on any photo), a highlight along the
 * top edge, ticket fields
 * under the tear line. It never moves under the pointer (a moving target misses clicks): the rim brightens and one
 * slow sheen crosses it instead.
 */
export function PurchaseTicket({ s, path, minutes, lessonCount }: { s: BuyState; path: FeaturedPath | null; minutes: number; lessonCount: number }) {
  const { t } = useTranslation("course");
  const step = path ? path.courses.findIndex((c) => c.id === s.course.id) + 1 : 0;
  const cut = `radial-gradient(circle 12px at left ${TEAR}px, #0000 97%, #000) left / 51% 100% no-repeat, radial-gradient(circle 12px at right ${TEAR}px, #0000 97%, #000) right / 51% 100% no-repeat`;
  const fields = [
    { label: t("v4.fieldLength"), value: durationLabel(t, minutes) || "—" },
    { label: t("v4.fieldLessons"), value: String(lessonCount) },
    { label: t("v4.fieldAccess"), value: t("v4.fieldLifetime") },
  ];
  return (
    <div className="group/ticket relative w-[420px] max-w-full shadow-lg" style={{ WebkitMask: cut, mask: cut }}>
      <div className="relative overflow-hidden rounded-xl bg-[linear-gradient(160deg,rgba(52,48,110,.94),rgba(22,20,58,.96)_45%,rgba(14,12,40,.97))] text-white backdrop-blur-xl">
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl p-px opacity-70 transition-opacity duration-base group-hover/ticket:opacity-100" style={{ background: RIM, WebkitMask: RING, WebkitMaskComposite: "xor", maskComposite: "exclude" }} />
        <span aria-hidden className="absolute inset-x-8 top-0 h-px bg-white/70" />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 transition-[left,opacity] duration-slow ease-standard group-hover/ticket:left-full group-hover/ticket:opacity-100 motion-reduce:hidden" />
        <div className="flex flex-col justify-center gap-2.5 px-7 max-sm:px-5" style={{ height: TEAR }}>
          <small className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-pop">
            {path && step > 0 ? <><Route aria-hidden className="size-3.5" />{t("v4.ticketStop", { n: step, N: path.courses.length, name: path.name })}</> : t("v4.ticketCourse")}
          </small>
          <span className="[&_b]:drop-shadow-sm"><StateLine s={s} size="xl" invert /></span>
          {s.plan && !s.plan.held && s.mode === "buy" ? <Link to="/plans" className="inline-flex min-h-6 items-center gap-1 self-start text-sm font-bold text-pop hover:underline"><Sparkles aria-hidden className="size-4" />{t("card.planUpsell", { plan: s.plan.planName })}</Link> : null}
        </div>
        <div aria-hidden className="mx-7 border-t-2 border-dashed border-white/30 max-sm:mx-5" />
        <dl className="m-0 grid grid-cols-3 gap-3 px-7 pt-5 max-sm:px-5">
          {fields.map((f) => (
            <div key={f.label}>
              <dt className="text-xs font-bold uppercase tracking-wide text-white/55">{f.label}</dt>
              <dd className="m-0 mt-1 text-base font-extrabold">{f.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-3 px-7 pb-6 pt-5 max-sm:px-5">
          <div className="flex items-center gap-2.5">
            <PrimaryAction s={s} size="lg" className="flex-1" />
            <WishButton s={s} invert />
          </div>
          {s.mode === "buy" && !s.plan?.held ? (
            <button type="button" disabled={s.busy} onClick={s.onBuyNow} className="group/buy inline-flex min-h-6 items-center justify-center gap-1 text-sm font-bold text-white/80 hover:text-white">
              {t("bar.buyNow")}<span aria-hidden className="transition-transform duration-fast group-hover/buy:translate-x-0.5 motion-reduce:transition-none">→</span>
            </button>
          ) : null}
          <p className="m-0 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-white/65">
            {s.course.hasCertificate ? <span className="inline-flex items-center gap-1"><Award aria-hidden className="size-3.5" />{t("meta.cert")}</span> : null}
            <span className="inline-flex items-center gap-1"><ShieldCheck aria-hidden className="size-3.5" />{t("v4.secure")}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

interface HeroProps {
  course: CourseResponse;
  path: FeaturedPath | null;
  minutes: number;
  lessonCount: number;
  /** The ticket. */
  buy: ReactNode;
  ref?: RefObject<HTMLElement | null>;
  /** The ticket's box, watched below lg so the bottom bar shows only once it has scrolled away. */
  buyRef?: Ref<HTMLDivElement>;
}

/**
 * The course alone: the photo in its own colours on the right, fading into ink behind the text, no brand wash; the
 * title, proof and instructor on the left; the ticket over the photo on the right.
 */
export function CourseHeroMain({ course, path, minutes, lessonCount, buy, ref, buyRef }: HeroProps) {
  const { t } = useTranslation("course");
  const [promoOpen, setPromoOpen] = useState(false);
  const image = course.images?.[0]?.imageUrl;
  const promo = course.promoVideoUrl;
  const step = path ? path.courses.findIndex((c) => c.id === course.id) + 1 : 0;
  const size = [durationLabel(t, minutes), lessonCount ? t("meta.lessons", { k: lessonCount }) : ""].filter(Boolean).join(" · ");
  return (
    <section ref={ref} className="relative overflow-hidden bg-ink font-learn text-white">
      {image ? (
        // named like the catalog card's cover the learner just clicked, so the photo grows into the hero
        <div aria-hidden style={{ viewTransitionName: course.id ? `course-cover-${course.id}` : undefined }} className="absolute inset-y-0 right-0 w-[70%] [mask-image:linear-gradient(90deg,transparent,#000_55%)] max-lg:w-full max-lg:opacity-40">
          <img src={image} alt="" className="size-full object-cover" />
          <span className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-ink/30" />
        </div>
      ) : null}
      <div className="relative mx-auto grid min-h-[560px] max-w-[1200px] items-center gap-12 px-8 py-12 max-lg:min-h-0 max-lg:gap-8 max-md:px-4 max-md:pb-8 max-md:pt-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <Reveal className="max-w-2xl">
          <nav aria-label={t("breadcrumb")} className="flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-white/60">
            <Link to="/courses" className="inline-flex min-h-6 items-center text-white/80 hover:text-white">{t("breadcrumb")}</Link>
            {course.category?.name ? <><span aria-hidden>/</span><Link to={`/courses?categoryId=${course.category.id}`} className="inline-flex min-h-6 items-center text-white/80 hover:text-white">{course.category.name}</Link></> : null}
          </nav>
          {path && step > 0 ? (
            <a href="#path" className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-bold text-pop ring-1 ring-white/15 transition-colors duration-fast hover:bg-white/15">
              <Route aria-hidden className="size-4" />{t("pathChip", { n: step, N: path.courses.length, name: path.name })}
            </a>
          ) : null}
          <h1 className="m-0 mt-4 text-balance text-5xl font-extrabold leading-tight tracking-tight max-md:text-4xl">{course.title}</h1>
          {course.description ? <p className="m-0 mt-4 max-w-xl text-lg leading-relaxed text-white/80">{course.description}</p> : null}
          <p className="m-0 mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-white/80">
            {typeof course.rating === "number" && course.ratingCount ? (
              <span className="inline-flex items-center gap-1.5 font-extrabold text-star"><Star aria-hidden className="size-4 fill-star" />{formatRating(course.rating)}<span className="font-semibold text-white/60">{t("meta.ratings", { c: formatNumber(course.ratingCount) })}</span></span>
            ) : null}
            {course.enrollmentCount ? <span>{t("meta.learners", { n: formatNumber(course.enrollmentCount) })}</span> : null}
            {size ? <span className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-4" />{size}</span> : null}
            {course.hasCertificate ? <span className="inline-flex items-center gap-1.5 text-pop"><Award aria-hidden className="size-4" />{t("meta.cert")}</span> : null}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            {course.instructor?.name ? (
              <Link to={course.instructor.id ? `/instructors/${course.instructor.id}` : "#instructor"} className="inline-flex items-center gap-3 text-sm font-bold hover:opacity-90">
                {course.instructor.avatarUrl ? <img src={course.instructor.avatarUrl} alt="" className="size-10 rounded-full object-cover ring-2 ring-white/20" /> : null}
                <span>{course.instructor.name}<small className="block text-xs font-semibold text-white/60">{t("meta.instructor")}</small></span>
              </Link>
            ) : null}
            {promo ? (
              <button type="button" onClick={() => setPromoOpen(true)} className="inline-flex h-11 items-center gap-2.5 rounded-full bg-white/10 px-4 text-sm font-bold text-white ring-1 ring-white/20 backdrop-blur-md transition-colors duration-fast hover:bg-white/20">
                <CirclePlay aria-hidden className="size-5 text-pop" />{t("hero.promo")}
                {course.promoVideoDuration ? <small className="text-xs font-semibold text-white/70">{clock(course.promoVideoDuration)}</small> : null}
              </button>
            ) : null}
          </div>
        </Reveal>
        <Reveal variant="scale" delay={120} className="min-w-0 lg:justify-self-end"><div ref={buyRef}>{buy}</div></Reveal>
      </div>
      {promo && promoOpen ? <PromoVideoDialog title={course.title ?? ""} url={promo} onClose={() => setPromoOpen(false)} /> : null}
    </section>
  );
}

// a sky of small stars, tiled; each tile scatters a few dots of different sizes
const STARS = [
  "radial-gradient(1px 1px at 24px 32px, rgba(255,255,255,.8), transparent)",
  "radial-gradient(1.5px 1.5px at 96px 18px, rgba(255,255,255,.7), transparent)",
  "radial-gradient(1px 1px at 150px 72px, rgba(255,255,255,.6), transparent)",
  "radial-gradient(1px 1px at 60px 110px, rgba(255,255,255,.5), transparent)",
  "radial-gradient(2px 2px at 190px 120px, rgba(190,242,100,.6), transparent)",
].join(", ");

/**
 * Behind the path card, never over its content: two slow aurora glows, a breathing star field fading down, and a
 * perspective floor grid tilted like the road so the road reads as running on ground.
 */
function PathBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="aurora-drift absolute -left-32 -top-40 size-[30rem] rounded-full bg-brand opacity-40 blur-3xl" />
      <span className="aurora-drift-alt absolute -right-24 -top-48 size-[26rem] rounded-full bg-ai opacity-30 blur-3xl" />
      <span className="aurora-drift-alt absolute -bottom-56 left-1/3 size-[28rem] rounded-full bg-pop opacity-10 blur-3xl" />
      <span
        className="stars-breathe absolute inset-x-0 top-0 h-3/5"
        style={{ backgroundImage: STARS, backgroundSize: "220px 150px", maskImage: "linear-gradient(to bottom, #000 30%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, #000 30%, transparent)" }}
      />
      <div className="absolute inset-x-0 bottom-0 h-3/5" style={{ perspective: "700px", maskImage: "linear-gradient(to top, #000 20%, transparent)", WebkitMaskImage: "linear-gradient(to top, #000 20%, transparent)" }}>
        <div
          className="absolute -inset-x-1/4 -top-1/2 bottom-0"
          style={{
            transform: "rotateX(62deg)",
            transformOrigin: "50% 100%",
            backgroundImage: "linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
      </div>
    </div>
  );
}

/**
 * "Nằm trong lộ trình": the course's path as a framed dark card in the page's width (the road fits 1200px): what the
 * path is and where this course sits on the left, three numbers and the next stop on the right, the 3D road below,
 * drawn once the card reaches the screen so the animation is seen rather than spent above the fold.
 */
export function CoursePathSection({ course, path }: { course: CourseResponse; path: FeaturedPath }) {
  const { t } = useTranslation("course");
  const reduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  const index = path.courses.findIndex((c) => c.id === course.id);
  const next = index >= 0 ? path.courses[index + 1] : undefined;
  const stats = [
    { value: String(path.courses.length), label: t("v4.statCourses") },
    { value: t("v4.statMonthsValue", { n: path.estimatedMonths }), label: t("v4.statMonths") },
    { value: t("v4.statHoursValue", { n: path.hoursPerWeek }), label: t("v4.statHours") },
  ];

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setSeen(true); observer.disconnect(); }
    }, { rootMargin: "0px 0px -20% 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={ref} id="path" className="relative isolate mt-14 min-h-[520px] scroll-mt-36 overflow-hidden rounded-xl bg-ink font-learn text-white ring-1 ring-line">
      <PathBackdrop />
      {/* above the road but see-through to it: only its own content takes the pointer, not the padding over the road */}
      <div className="pointer-events-none relative z-sticky grid gap-8 p-8 max-md:p-6 md:max-lg:mb-72 lg:grid-cols-[minmax(0,1fr)_auto] [&>*]:pointer-events-auto">
        <Reveal>
          <small className="text-xs font-extrabold uppercase tracking-wide text-pop">{t("v4.pathEyebrow")}</small>
          <h2 className="m-0 mt-2 text-3xl font-extrabold tracking-tight">{path.name}</h2>
          <p className="m-0 mt-2 max-w-md text-base text-white/70">{t("v4.pathMeta", { n: index + 1, N: path.courses.length })}</p>
          <Link to={`/paths/${path.id}`} className="group/path mt-4 inline-flex min-h-6 items-center gap-1.5 text-sm font-bold text-white hover:text-pop">
            {t("v4.pathAll")}<ArrowRight aria-hidden className="size-4 transition-transform duration-fast group-hover/path:translate-x-0.5 motion-reduce:transition-none" />
          </Link>
        </Reveal>
        <div className="flex flex-col gap-3">
          <dl className="m-0 grid grid-cols-3 gap-2.5">
            {stats.map((st, i) => (
              <Reveal key={st.label} delay={80 + i * 60} className="rounded-lg bg-white/[.06] px-4 py-3 ring-1 ring-white/10 backdrop-blur-sm max-sm:px-3">
                <dd className="m-0 whitespace-nowrap text-2xl font-extrabold max-sm:text-base">{st.value}</dd>
                <dt className="mt-0.5 text-xs font-semibold text-white/60">{st.label}</dt>
              </Reveal>
            ))}
          </dl>
          {next ? (
            <Reveal variant="right" delay={260}>
            <Link to={`/courses/${next.id}`} className="group/next flex items-center gap-3 rounded-lg bg-white/[.06] p-2.5 pr-4 ring-1 ring-white/10 transition-colors duration-fast hover:bg-white/10">
              {next.thumbnailUrl ? <img src={next.thumbnailUrl} alt="" className="aspect-[4/3] w-14 rounded-md object-cover" /> : null}
              <span className="min-w-0 flex-1">
                <small className="block text-xs font-bold uppercase tracking-wide text-pop">{t("v4.nextStop", { n: index + 2 })}</small>
                <b className="block truncate text-sm font-bold">{next.title}</b>
              </span>
              <ArrowRight aria-hidden className="size-4 text-white/60 transition-transform duration-fast group-hover/next:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
            </Reveal>
          ) : null}
        </div>
      </div>
      {/* on a phone the road's own sky above the stops would leave an empty band under the next stop */}
      {seen ? <div className="max-md:-mt-24 md:contents"><CoursePathRoad path={path} currentCourseId={course.id ?? ""} animate={!reduced} banner={false} /></div> : null}
    </section>
  );
}

export interface SectionLink {
  id: string;
  label: string;
}

/**
 * The page's sections as a sticky bar, the one in view lit by a sliding pill; once `watch` (the hero) leaves the
 * screen the price and the action slide in at its right, so the page never needs a second bar.
 */
export function CourseSectionNav({ links, buy, watch }: { links: SectionLink[]; buy?: ReactNode; watch?: RefObject<HTMLElement | null> }) {
  const [active, setActive] = useState(links[0]?.id);
  const [showBuy, setShowBuy] = useState(false);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    const node = active ? linkRefs.current[active] : null;
    if (node) setPill({ left: node.offsetLeft, width: node.offsetWidth });
  }, [active]);

  const ids = links.map((l) => l.id).join(",");
  useEffect(() => {
    // the section in view is the last one whose top has passed under the two sticky bars
    let frame = 0;
    const pick = () => {
      frame = 0;
      const passed = ids.split(",").filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= 160);
      setActive(passed[passed.length - 1] ?? ids.split(",")[0]);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(pick); };
    pick();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [ids]);

  useEffect(() => {
    const node = watch?.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setShowBuy(!entry.isIntersecting), { rootMargin: "-120px 0px 0px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [watch]);

  return (
    <div className="sticky top-16 z-sticky border-b border-line bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-6 px-8 max-md:px-4">
        <nav className="relative flex h-10 min-w-0 flex-1 items-center gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
          {pill ? <span aria-hidden className="absolute top-1/2 h-8 -translate-y-1/2 rounded-full bg-ink transition-[left,width] duration-base ease-standard motion-reduce:transition-none" style={pill} /> : null}
          {links.map((l) => (
            <a
              key={l.id}
              ref={(n) => { linkRefs.current[l.id] = n; }}
              href={`#${l.id}`}
              aria-current={active === l.id ? "location" : undefined}
              className={cn("relative shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors duration-base", active === l.id ? "text-white" : "text-fg-muted hover:text-fg")}
            >
              {l.label}
            </a>
          ))}
        </nav>
        {buy ? (
          <div aria-hidden={!showBuy} inert={!showBuy} className={cn("flex shrink-0 items-center gap-3 transition-[opacity,translate] duration-base ease-standard motion-reduce:transition-none max-lg:hidden", showBuy ? "translate-x-0 opacity-100" : "translate-x-4 opacity-0")}>
            {buy}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The price and the action at the end of the section bar. */
export function NavBuy({ s }: { s: BuyState }) {
  return (
    <>
      <StateLine s={s} size="sm" />
      <PrimaryAction s={s} size="sm" />
    </>
  );
}

/**
 * "Tổng quan" as one framed block worth reading: the promise and the course's facts on the left, the outcomes as
 * numbered statements on the right (each nudges a little under the pointer).
 */
export function OverviewSection({ course, chapters }: { course: CourseResponse; chapters: JourneyChapter[] }) {
  const { t } = useTranslation("course");
  const outcomes = course.outcomes ?? [];
  const lessons = chapters.flatMap((c) => c.lessons);
  const minutes = sumMinutes(lessons);
  const facts: { icon: LucideIcon; label: string }[] = [
    ...KINDS.map((kind) => ({ kind, n: lessons.filter((l) => l.kind === kind).length })).filter((k) => k.n > 0)
      .map(({ kind, n }) => ({ icon: LESSON_KIND_ICON[kind], label: t(`journey.mix.${kind}`, { n }) })),
    ...(minutes ? [{ icon: Clock, label: durationLabel(t, minutes) }] : []),
    ...(course.hasCertificate ? [{ icon: Award, label: t("meta.cert") }] : []),
  ];
  return (
    <section id="overview" className="scroll-mt-36 pt-12">
      <Reveal className="grid gap-10 rounded-xl bg-[linear-gradient(135deg,var(--color-brand-subtle),var(--color-surface)_55%,var(--color-pop-subtle))] p-8 ring-1 ring-line max-md:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <small className="text-xs font-extrabold uppercase tracking-wide text-brand">{t("v4.afterCourse")}</small>
          {course.description ? <p className="m-0 mt-3 text-2xl font-bold leading-snug tracking-tight text-fg">{course.description}</p> : null}
          <ul className="m-0 mt-6 flex list-none flex-wrap gap-2 p-0">
            {facts.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-surface/80 px-3 py-1.5 text-sm font-semibold text-fg ring-1 ring-line"><Icon aria-hidden className="size-4 text-brand" />{label}</li>
            ))}
          </ul>
        </div>
        {outcomes.length > 0 ? (
          <div>
            <h2 className="m-0 text-sm font-extrabold uppercase tracking-wide text-fg-muted">{t("stage.outcomesTitle")}</h2>
            <ol className="m-0 mt-3 list-none p-0">
              {outcomes.map((o, i) => (
                <Reveal as="li" key={o} variant="right" delay={100 + Math.min(i, 5) * 60} className="border-b border-line/70 last:border-b-0">
                  <span className="flex items-baseline gap-4 rounded-lg px-3 py-3.5 transition-[background-color,translate] duration-fast ease-standard hover:translate-x-1 hover:bg-surface/70 motion-reduce:transition-none">
                    <span className="text-2xl font-extrabold tabular-nums text-brand">{String(i + 1).padStart(2, "0")}</span>
                    <span className="text-lg font-semibold leading-snug text-fg">{o}</span>
                  </span>
                </Reveal>
              ))}
            </ol>
          </div>
        ) : null}
      </Reveal>
    </section>
  );
}

export function InstructorSection({ course, instructorCourses }: { course: CourseResponse; instructorCourses: number | null }) {
  const { t } = useTranslation("course");
  const instructor = course.instructor;
  if (!instructor?.name) return null;
  return (
    <Reveal as="section" id="instructor" className="scroll-mt-36 pt-14">
      <h2 className="m-0 text-2xl font-extrabold tracking-tight text-fg">{t("stage.tabInstructor")}</h2>
      <div className="mt-5 flex items-start gap-5">
        {instructor.avatarUrl ? <Reveal variant="scale" delay={80} className="shrink-0"><img src={instructor.avatarUrl} alt="" className="size-20 rounded-full object-cover ring-4 ring-brand-subtle" /></Reveal> : null}
        <div className="min-w-0">
          <b className="block text-xl font-extrabold text-fg">{instructor.name}</b>
          {instructor.bio ? <p className="m-0 mt-2 max-w-2xl text-base text-fg-muted">{instructor.bio}</p> : null}
          {instructor.id && instructorCourses ? <Link to={`/instructors/${instructor.id}`} className="mt-2 inline-flex min-h-6 items-center text-sm font-bold text-brand hover:underline">{t("side.courses", { n: instructorCourses })}</Link> : null}
        </div>
      </div>
    </Reveal>
  );
}

/** A section's heading row, so every section opens the same way. */
export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 pb-5 pt-14">
      <h2 className="m-0 text-2xl font-extrabold tracking-tight text-fg">{children}</h2>
      {aside}
    </div>
  );
}

interface OutlineProps {
  course: CourseResponse;
  chapters: JourneyChapter[];
  owned: boolean;
  completedIds: Set<string>;
  onPreview: (id: string) => void;
}

/**
 * "Con đường chương": each chapter a card on a thin line, its title clearly above the lessons nested inside. The row
 * says what the chapter holds by kind, how long it is (a bar against the longest chapter) and what can be tried free;
 * cards open with the accordion's height motion, the first open, the finish flagged.
 */
export function OutlineRoad({ course, chapters, owned, completedIds, onPreview }: OutlineProps) {
  const { t } = useTranslation("course");
  const [open, setOpen] = useState<string[]>(() => (chapters[0] ? [chapters[0].id] : []));
  const lessons = chapters.flatMap((c) => c.lessons);
  const longest = Math.max(1, ...chapters.map((c) => sumMinutes(c.lessons)));
  const previews = lessons.filter((l) => l.preview).length;
  const allOpen = chapters.length > 0 && open.length === chapters.length;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-fg-muted">
        <span>
          {t("journey.total", { c: chapters.length, l: lessons.length })}
          {sumMinutes(lessons) ? ` · ${durationLabel(t, sumMinutes(lessons))}` : ""}
          {previews > 0 && !owned ? <> · <b className="font-bold text-on-pop">{t("journey.previews", { p: previews })}</b></> : null}
        </span>
        <button type="button" onClick={() => setOpen(allOpen ? [] : chapters.map((c) => c.id))} className="min-h-6 font-bold text-brand hover:underline">
          {allOpen ? t("v4.foldAll") : t("v4.openAll")}
        </button>
      </div>
      <Accordion type="multiple" value={open} onValueChange={setOpen}>
        <ol className="relative m-0 list-none p-0">
          <span aria-hidden className="absolute bottom-6 left-[19px] top-6 w-0.5 rounded-full bg-line max-sm:hidden" />
          {chapters.map((chapter, k) => {
            const minutes = sumMinutes(chapter.lessons);
            const free = chapter.lessons.filter((l) => l.preview).length;
            const done = owned ? chapter.lessons.filter((l) => completedIds.has(l.id)).length : 0;
            return (
              <Reveal as="li" key={chapter.id} delay={Math.min(k, 5) * 60} className="relative pb-3 pl-14 max-sm:pl-0">
                <AccordionItem value={chapter.id} className="group/ch border-0">
                  <span
                    aria-hidden
                    className={cn(
                      "absolute left-0 top-4 grid size-10 place-items-center rounded-full text-sm font-extrabold ring-4 ring-canvas transition-[background-color,color] duration-base max-sm:hidden",
                      k === 0 ? "bg-pop text-on-pop" : "bg-ink text-white group-data-[state=open]/ch:bg-brand",
                    )}
                  >{k + 1}</span>
                  <div className="overflow-hidden rounded-xl bg-surface ring-1 ring-line transition-[box-shadow] duration-base group-hover/ch:shadow-sm group-data-[state=open]/ch:shadow-md">
                    <AccordionTrigger className="px-5 py-4 transition-colors duration-fast hover:bg-soft/60 max-sm:px-4">
                      <span className="min-w-0 flex-1">
                        <small className="block text-xs font-extrabold uppercase tracking-wide text-brand">{t("v4.chapter", { n: k + 1 })}</small>
                        <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                          <b className="text-xl font-extrabold leading-snug text-fg">{chapter.title}</b>
                          {free > 0 && !owned ? <span className="rounded-full bg-pop-subtle px-2 py-0.5 text-xs font-bold text-on-pop">{t("journey.previews", { p: free })}</span> : null}
                          {owned ? <span className="text-xs font-bold text-ok-strong">{done}/{chapter.lessons.length}</span> : null}
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-fg-muted">
                          {KINDS.map((kind) => {
                            const n = chapter.lessons.filter((l) => l.kind === kind).length;
                            if (!n) return null;
                            const Icon = LESSON_KIND_ICON[kind];
                            return <span key={kind} className="inline-flex items-center gap-1.5"><Icon aria-hidden className="size-4 text-fg-subtle" />{t(`journey.mix.${kind}`, { n })}</span>;
                          })}
                          {minutes ? (
                            <span className="inline-flex items-center gap-2">
                              <span aria-hidden className="h-1.5 w-20 overflow-hidden rounded-full bg-soft"><i className="block h-full rounded-full bg-brand/50" style={{ width: `${(minutes / longest) * 100}%` }} /></span>
                              {durationLabel(t, minutes)}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-0">
                      <div className="border-t border-line bg-canvas/50 py-1.5">
                        {chapter.lessons.map((lesson, i) => (
                          <Reveal key={lesson.id} variant="row" delay={Math.min(i, 8) * 40}>
                            <LessonRow courseId={course.id ?? ""} lesson={lesson} owned={owned} done={completedIds.has(lesson.id)} onPreview={onPreview} lively nested />
                          </Reveal>
                        ))}
                      </div>
                    </AccordionContent>
                  </div>
                </AccordionItem>
              </Reveal>
            );
          })}
          <Reveal as="li" variant="scale" delay={Math.min(chapters.length, 5) * 60} className="relative flex min-h-12 items-center pl-14 max-sm:pl-0">
            <span aria-hidden className="absolute left-0 grid size-10 shrink-0 place-items-center rounded-full bg-brand text-on-brand ring-4 ring-canvas max-sm:static"><Flag className="size-4" /></span>
            <span className="px-3 text-sm text-fg-muted">
              <b className="font-extrabold text-fg">{t("v4.goal")}</b> · {course.hasCertificate ? course.certificateTitle || t("meta.cert") : t("v4.finish")}
            </span>
          </Reveal>
        </ol>
      </Accordion>
    </div>
  );
}
