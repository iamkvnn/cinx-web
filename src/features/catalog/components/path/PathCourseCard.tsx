import { Link } from "react-router";
import { CircleCheck, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseResponse } from "@/shared/types";
import { formatRating, formatVnd } from "@/shared/i18n";
import { courseLinkState } from "@/shared/lib/course-link";
import { coursePricing } from "@/shared/lib/course-pricing";

interface PathCourseCardProps {
  course: CourseResponse;
  /** "BẮT ĐẦU Ở ĐÂY" / "CHẶNG n" / "ĐÍCH" */
  tag: string;
  /** Owned: "Đã sở hữu · Vào học →" replaces the price and the card opens the course player. */
  owned?: boolean;
}

/** A path stop as a card: the catalog card's data plus the stop tag and the owned variant. */
export function PathCourseCard({ course, tag, owned }: PathCourseCardProps) {
  const { t } = useTranslation(["path", "common"]);
  const image = course.images?.[0]?.imageUrl;
  const { effective, original } = coursePricing(course);
  const hours = course.duration ? Math.max(1, Math.round(course.duration / 60)) : null;

  return (
    <Link
      to={owned ? `/learning/${course.id}` : `/courses/${course.id}`}
      state={owned ? undefined : courseLinkState(course)}
      className="flex flex-col overflow-hidden rounded-[18px] bg-surface font-learn shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(20,19,43,.08),0_0_0_1px_var(--color-line)]"
    >
      <span className="relative block aspect-video bg-soft">
        {image ? <img src={image} alt="" loading="lazy" className="size-full object-cover" /> : null}
        <span className="absolute left-2.5 top-2.5 h-[26px] rounded-[9px] bg-white/95 px-2.5 text-[11px] font-extrabold leading-[26px] tracking-[.03em] text-brand">{tag}</span>
      </span>
      <span className="flex flex-1 flex-col gap-1.5 px-3.5 pb-3.5 pt-3">
        <b className="text-[15.5px] font-extrabold leading-[1.35] text-fg">{course.title}</b>
        {course.instructor?.name ? (
          <span className="flex items-center gap-[7px] text-[13px] font-semibold text-fg-muted">
            {course.instructor.avatarUrl ? <img src={course.instructor.avatarUrl} alt="" className="size-5 rounded-full object-cover" /> : null}
            {course.instructor.name}
          </span>
        ) : null}
        <span className="flex gap-2.5 text-[12.5px] font-semibold text-fg-subtle">
          {typeof course.rating === "number" ? (
            <span className="inline-flex items-center gap-1 font-extrabold text-[#b45309]"><Star aria-hidden className="size-3.5 fill-star text-star" />{formatRating(course.rating)}</span>
          ) : null}
          {hours ? <span>{t("common:card.hours", { n: hours })}</span> : null}
        </span>
        {owned ? (
          <span className="mt-auto flex items-center justify-between gap-2 pt-1.5 text-[13px] font-extrabold">
            <span className="inline-flex items-center gap-1.5 text-ok-strong"><CircleCheck aria-hidden className="size-[15px]" />{t("ownedCard")}</span>
            <span className="text-brand">{t("goToCourse")}</span>
          </span>
        ) : (
          <span className="mt-auto flex items-baseline gap-2 pt-1.5">
            <b className="text-[17px] font-extrabold text-fg">{formatVnd(effective)}</b>
            {original != null ? <s className="text-[13px] font-semibold text-fg-subtle">{formatVnd(original)}</s> : null}
          </span>
        )}
      </span>
    </Link>
  );
}
