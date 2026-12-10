import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import type { FeaturedPath } from "@/shared/types/featured";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";
import { CourseWall } from "./CourseWall";
import { PathTrack } from "./PathTrack";

interface FeaturedPathHeroProps {
  /** Non-empty; the page shows the `nopaths` fallback title for zero paths. */
  paths: FeaturedPath[];
  cycleMs?: number;
  onOpenPath: (pathId: string) => void;
}

/**
 * K3 browse header: "Bạn muốn trở thành <role>", destination pills, and the chosen path drawn as stops. The paths
 * cycle on their own until a pill is picked; hover, focus or the pause button hold them (WCAG 2.2.2).
 */
export function FeaturedPathHero({ paths, cycleMs = 5000, onOpenPath }: FeaturedPathHeroProps) {
  const { t } = useTranslation(["catalog", "common"]);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [fading, setFading] = useState(false);
  const cycling = !reduced && !picked && paths.length > 1;

  const fadeTimer = useRef<number | undefined>(undefined);

  const path = paths[index % paths.length];

  /** The role word fades out, then the path swaps and the track redraws. */
  const select = useCallback((next: number) => {
    window.clearTimeout(fadeTimer.current);
    setFading(true);
    fadeTimer.current = window.setTimeout(() => { setIndex(next); setFading(false); }, 220);
  }, []);

  useEffect(() => () => window.clearTimeout(fadeTimer.current), []);

  useEffect(() => {
    if (!cycling || paused || hovered || focused) return;
    const timer = window.setTimeout(() => select((index + 1) % paths.length), cycleMs);
    return () => window.clearTimeout(timer);
  }, [cycling, paused, hovered, focused, paths.length, cycleMs, index, select]);

  const wall = paths.flatMap((p) => p.courses.map((c) => c.thumbnailUrl).filter((src): src is string => Boolean(src)));

  return (
    <section
      className="relative overflow-hidden border-b border-line-strong bg-surface font-learn"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setFocused(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
    >
      <CourseWall images={wall} className="absolute inset-y-0 right-0 w-[66%] opacity-[.12] saturate-[.6] [mask-image:linear-gradient(90deg,transparent_0%,#000_45%)]" />
      <div className="relative grid grid-cols-[minmax(0,max-content)_minmax(0,1fr)] items-center gap-16 px-8 py-[30px] max-lg:grid-cols-1">
        <div className="max-w-[500px]">
          <span className="text-xs font-extrabold tracking-[.06em] text-brand">{t("hero.eyebrow")}</span>
          <h1 className="relative z-0 m-0 mt-2.5 text-[44px] font-extrabold leading-[1.16] tracking-[-0.03em] text-fg max-md:text-[34px]">
            {t("hero.title")}
            <br />
            <span
              aria-live="polite"
              className={cn(
                "relative inline-block text-brand transition duration-200 after:absolute after:inset-x-0 after:bottom-0.5 after:-z-10 after:h-2.5 after:rounded-md after:bg-pop after:opacity-45",
                fading && "translate-y-2 opacity-0",
              )}
            >
              {path.roleTitle}
            </span>
          </h1>
          <p className="m-0 mt-2 max-w-[440px] text-[15px] leading-normal text-fg-muted">{t("hero.lead")}</p>
          <div className="mt-[18px] flex flex-wrap gap-2">
            {paths.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={i === index % paths.length}
                onClick={() => { setPicked(true); if (i !== index) select(i); }}
                className={cn(
                  "h-[38px] rounded-full px-3.5 text-sm font-bold transition",
                  i === index % paths.length ? "bg-brand text-on-brand shadow-[0_3px_0_var(--color-brand-depth)]" : "bg-soft text-fg-muted hover:text-fg",
                )}
              >
                {p.name}
              </button>
            ))}
            {cycling ? (
              <button
                type="button"
                aria-pressed={paused}
                aria-label={t("common:motion.pause")}
                title={t("common:motion.pause")}
                onClick={() => setPaused((p) => !p)}
                className="grid size-[38px] place-items-center rounded-full bg-soft text-fg-muted hover:text-fg"
              >
                {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onOpenPath(path.id)}
            className="mt-5 inline-flex h-[42px] items-center gap-2 rounded-xl bg-surface px-4 text-sm font-extrabold text-brand shadow-[inset_0_0_0_1.5px_var(--color-brand)] hover:bg-brand-subtle"
          >
            {t("hero.cta", { name: path.name })}<ArrowRight aria-hidden className="size-4" />
          </button>
        </div>

        <div className="relative max-lg:hidden">
          <p className="relative z-[1] m-0 mb-3 text-[13px] font-bold leading-snug text-fg-muted xl:absolute xl:left-0 xl:top-0 xl:mb-0">
            <Trans
              t={t}
              i18nKey="hero.meta"
              values={{ n: path.courses.length, months: path.estimatedMonths, hours: path.hoursPerWeek }}
              components={{ b: <b className="text-fg" /> }}
            />
          </p>
          <PathTrack
            key={path.id}
            stops={path.courses.map((c) => ({ courseId: c.id, title: c.title, thumbnailUrl: c.thumbnailUrl }))}
            animate={!reduced}
          />
        </div>
      </div>
    </section>
  );
}

/** Header placeholder with the hero's shape: title lines, pill row, five stop circles. */
export function FeaturedPathHeroSkeleton() {
  return (
    <section aria-busy className="grid grid-cols-[460px_1fr] items-center gap-16 border-b border-line-strong bg-surface px-8 py-[30px] max-lg:grid-cols-1">
      <div className="flex flex-col gap-3.5">
        <span className="skeleton block h-3 w-[140px] rounded-lg" />
        <span className="skeleton block h-10 w-[380px] max-w-full rounded-lg" />
        <span className="skeleton block h-10 w-[300px] max-w-full rounded-lg" />
        <span className="skeleton block h-3.5 w-[260px] rounded-lg" />
        <span className="flex gap-2">{[0, 1, 2].map((i) => <span key={i} className="skeleton block h-[38px] w-[90px] rounded-full" />)}</span>
      </div>
      <div className="relative h-60 max-lg:hidden">
        {[["2%", "62%"], ["24%", "30%"], ["46%", "5%"], ["70%", "40%"], ["92%", "12%"]].map(([left, top]) => (
          <span key={left} className="skeleton absolute block size-16 rounded-full" style={{ left, top }} />
        ))}
      </div>
    </section>
  );
}
