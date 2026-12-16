import { BookOpen, CalendarDays, Star, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatNumber, formatRating } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { InstructorPublicResponse } from "@/shared/types";
import { monthYear } from "../lib/profile-text";

/**
 * The figures said in words, one icon-led line each (never a strip of numerals over labels): what they teach,
 * how many signed up, the rating with how many rated it, and since when.
 */
export function InstructorMetaLines({ profile, className }: { profile: InstructorPublicResponse; className?: string }) {
  const { t } = useTranslation("instructors");
  const joined = monthYear(profile.joinedAt);
  const rows = [
    { id: "courses", icon: <BookOpen aria-hidden />, text: profile.publishedCourseCount ? t("v2.meta.courses", { count: profile.publishedCourseCount, cats: profile.categories.length }) : t("v2.meta.noCourses") },
    profile.enrollmentCount ? { id: "enrollments", icon: <Users aria-hidden />, text: t("v2.meta.enrollments", { n: formatNumber(profile.enrollmentCount) }) } : null,
    {
      id: "rating",
      icon: <Star aria-hidden className={profile.ratingAverage != null ? "fill-star text-star" : undefined} />,
      text: profile.ratingAverage != null ? <><b className="font-semibold">{formatRating(profile.ratingAverage)}</b> {t("v2.meta.rating", { n: formatNumber(profile.ratingCount) })}</> : t("v2.meta.noRating"),
    },
    joined ? { id: "joined", icon: <CalendarDays aria-hidden />, text: t("joined", { date: joined }) } : null,
  ].filter((row) => row !== null);
  return (
    <ul aria-label={t("figures.label")} className={cn("m-0 grid list-none gap-2.5 p-0", className)}>
      {rows.map((row) => (
        <li key={row.id} className="flex items-center gap-3 text-base text-fg [&_svg]:size-5 [&_svg]:shrink-0 [&_svg:not(.text-star)]:text-fg-subtle">
          {row.icon}<span className="min-w-0">{row.text}</span>
        </li>
      ))}
    </ul>
  );
}
