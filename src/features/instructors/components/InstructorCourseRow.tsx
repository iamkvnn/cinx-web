import type { CourseResponse } from "@/shared/types";
import { Meta, Thumb } from "@/shared/ui/learn/CourseCard";
import { CertificateBadge, CourseLink, PriceTag } from "./course-parts";

/** List view of an instructor's course: cover, category and title, the figures, the price on the right (under the meta on a phone). */
export function InstructorCourseRow({ course }: { course: CourseResponse }) {
  return (
    <article className="group relative grid grid-cols-[13rem_minmax(0,1fr)_auto] items-center gap-5 rounded-xl bg-surface p-3 shadow-sm transition-shadow duration-fast hover:shadow-md max-md:grid-cols-[7rem_minmax(0,1fr)] max-md:items-start max-md:gap-3">
      <Thumb course={course} compact hideCertificate />
      <span className="grid min-w-0 gap-1.5">
        <span className="flex flex-wrap items-center gap-2 text-xs font-semibold text-brand">{course.category?.name}<CertificateBadge course={course} /></span>
        <CourseLink course={course}><b className="line-clamp-2 text-base font-bold leading-snug text-fg md:text-lg">{course.title}</b></CourseLink>
        <Meta course={course} />
        <span className="flex items-baseline gap-2 md:hidden"><PriceTag course={course} /></span>
      </span>
      <span className="flex flex-col items-end gap-1 pr-2 max-md:hidden"><PriceTag course={course} large /></span>
    </article>
  );
}
