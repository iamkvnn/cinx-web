import type { CSSProperties } from "react";
import { Link } from "react-router";
import { Compass, Moon, Play, Sun, Sunrise, Sunset } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { useWelcomeScene } from "@/features/auth";
import { mmss, percentOf, playerHref, type HeroPick } from "@/features/my-learning/lib/my-learning-data";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import type { useSky } from "../lib/home-data";

const ICON = { night: Moon, dawn: Sunrise, day: Sun, noon: Sun, golden: Sun, dusk: Sunset };

/**
 * The home's hero: the landing's hill in the light of the hour, the greeting, and the one lesson to resume. It is where
 * the onboarding's welcome scene lands: the owl beside the greeting (`data-moment-owl`), whose letters pop.
 */
export function HillHero({ pick, name, sky, fresh = false }: { pick: HeroPick; name: string; sky: ReturnType<typeof useSky>; /** no course yet: invite, do not congratulate */ fresh?: boolean }) {
  const { t } = useTranslation("learnerHome");
  const spot = useWelcomeScene((scene) => scene.spot);
  const landed = useWelcomeScene((scene) => scene.landed);
  const Icon = ICON[sky.greeting];
  const stills = { "--still": `url(/landing/hill/still-${sky.light}.webp)`, "--still-phone": `url(/landing/hill/still-${sky.light}-phone.webp)` } as CSSProperties;
  const course = pick.course;
  const next = course?.next;
  const key = `hero.${fresh ? "fresh" : pick.mode}${name ? "" : "NoName"}` as const;
  const pct = course ? percentOf(course) : 0;

  return (
    <section className="lh-hero" data-light={sky.light} style={stills}>
      <div aria-hidden className="lh-hero-sky" />
      <div aria-hidden className="lh-hero-wash" />
      {[0, 1, 2, 3, 4].map((i) => <i key={i} aria-hidden className="lh-leaf" style={{ "--i": i } as CSSProperties} />)}
      <div className="lh-rise flex min-h-80 max-w-2xl flex-col items-start gap-3 px-8 py-8 max-lg:min-h-0 max-lg:pb-6 max-lg:pt-32 max-md:px-5">
        <span className="lh-chip inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-bold">
          <Icon aria-hidden className="size-4" />{sky.time} · {t(`sky.${sky.greeting}`)}
        </span>
        <div className="flex items-center gap-3">
          {/* right after onboarding the welcome scene's owl lands here; mounted when the scene starts, so it is past its splash */}
          {spot ? <span data-moment-owl aria-hidden className={cn("relative size-14 shrink-0", !landed && "invisible")}><OwlAvatar size={56} /></span> : null}
          <h1 data-moment-greeting className="lh-hero-title m-0 text-4xl font-extrabold tracking-tight max-md:text-3xl">
            <Trans t={t} i18nKey={key} values={{ name }} components={{ em: <em /> }} />
          </h1>
        </div>
        {course ? (
          <p className="lh-hero-text m-0 text-base font-medium">
            <b className="lh-hero-strong font-bold">{course.title}</b>
            {next ? <> · {t("hero.next", { ch: next.sectionPosition, b: next.lessonPosition, lesson: next.lessonTitle })}</> : null}
            {pick.mode === "resume" && next?.lessonType === "VIDEO" && next.positionSeconds ? <> · {t("hero.stoppedAt", { at: mmss(next.positionSeconds) })}</> : null}
          </p>
        ) : null}
        <div className="mt-auto flex w-full flex-wrap items-center gap-x-5 gap-y-3 pt-3">
          {course ? (
            <Button asChild variant="tactile" size="lg" className="bg-pop text-on-pop hover:bg-pop [--depth:var(--color-pop-depth)]">
              <Link to={playerHref(course)}>
                <Play aria-hidden />{pick.mode === "start" ? t("hero.startCta") : t("hero.resumeCta")}
                {next?.remainingMinutes ? <span className="font-semibold opacity-80">· {t("hero.minutes", { n: next.remainingMinutes })}</span> : null}
              </Link>
            </Button>
          ) : (
            <Button asChild variant="tactile" size="lg"><Link to="/courses"><Compass aria-hidden />{fresh ? t("hero.exploreFirst") : t("hero.explore")}</Link></Button>
          )}
          {course ? (
            <span className="lh-hero-text grid w-56 gap-1.5 text-sm font-bold">
              {t("hero.progress", { pct, done: course.completedItems, total: course.totalItems })}
              <span role="progressbar" aria-label={t("hero.progressLabel", { course: course.title })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="lh-hero-track block h-2 overflow-hidden rounded-full">
                <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
              </span>
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
