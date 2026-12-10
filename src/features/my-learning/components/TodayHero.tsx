import { Link } from "react-router";
import { Compass, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MyCourse } from "@/shared/types/my-learning";
import { mmss, percentOf, playerHref } from "../lib/my-learning-data";

interface TodayHeroProps {
  course?: MyCourse;
  /** learner's given name for the greeting */
  name: string;
  mode: "resume" | "start" | "allDone";
}

/** The dark "Hôm nay" band: the one course to resume, its next lesson and progress. */
export function TodayHero({ course, name, mode }: TodayHeroProps) {
  const { t } = useTranslation("myLearning");
  const band = "relative grid grid-cols-[minmax(0,1fr)_260px] overflow-hidden rounded-[28px] text-white shadow-[0_18px_44px_rgba(67,56,202,.28)] max-sm:grid-cols-1";
  const bg = { background: "radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--color-brand) 85%, #7c3aed) 0%, var(--color-ink) 65%)" };

  if (mode === "allDone" || !course) {
    return (
      <section className={band} style={bg}>
        <div className="flex flex-col gap-2.5 px-7 py-[26px]">
          <small className="text-[11.5px] font-extrabold tracking-[.06em] text-pop">{t("hero.eyebrow")}</small>
          <h1 className="m-0 text-[30px] font-extrabold leading-[1.15] tracking-[-0.02em]">{t("hero.allDone")}</h1>
          <p className="m-0 text-[13.5px] font-semibold text-white/80">{t("hero.allDoneText")}</p>
          <div className="mt-auto pt-3">
            <Link to="/courses" className="tactile inline-flex h-[52px] items-center gap-2 rounded-2xl bg-pop px-6 text-[15.5px] font-extrabold text-on-pop [--depth:var(--color-pop-depth)]">
              <Compass aria-hidden className="size-[18px]" />{t("hero.explore")}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const pct = percentOf(course);
  const next = course.next;
  const at = mode === "resume" && next?.lessonType === "VIDEO" && next.positionSeconds ? t("hero.stoppedAt", { at: mmss(next.positionSeconds) }) : "";
  return (
    <section className={band} style={bg}>
      <div className="flex min-w-0 flex-col gap-2.5 px-7 py-[26px]">
        <small className="text-[11.5px] font-extrabold tracking-[.06em] text-pop">{t("hero.eyebrow")}</small>
        <h1 className="m-0 text-[30px] font-extrabold leading-[1.15] tracking-[-0.02em]">{name ? t("hero.greeting", { name }) : t("hero.greetingNoName")}</h1>
        <h2 className="m-0 mt-1.5 text-[19px] font-extrabold leading-snug">{course.title}</h2>
        {next ? (
          <span className="text-[13.5px] font-semibold leading-snug text-white/80">
            {t("hero.next", { ch: next.sectionPosition, b: next.lessonPosition, lesson: next.lessonTitle })}{at}
          </span>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center gap-3.5 pt-2">
          <Link to={playerHref(course)} className="tactile inline-flex h-[52px] items-center gap-2 rounded-2xl bg-pop px-6 text-[15.5px] font-extrabold text-on-pop [--depth:var(--color-pop-depth)]">
            <Play aria-hidden className="size-[18px]" />{mode === "start" ? t("hero.start") : t("hero.resume")}
          </Link>
          <span className="max-w-[220px] flex-1 text-[12.5px] font-bold text-white/75">
            {t("hero.progress", { pct, done: course.completedItems, total: course.totalItems })}
            <i className="mt-2 block h-2 overflow-hidden rounded-lg bg-white/20"><b className="block h-full bg-pop" style={{ width: `${pct}%` }} /></i>
          </span>
        </div>
      </div>
      <div className="relative max-sm:hidden">
        {course.thumbnailUrl ? (
          <img src={course.thumbnailUrl} alt="" className="absolute inset-0 size-full object-cover [mask-image:linear-gradient(90deg,transparent,#000_45%)]" />
        ) : null}
      </div>
    </section>
  );
}
