import type { CourseResponse } from "@/shared/types";
import { Meta, Thumb } from "@/shared/ui/learn/CourseCard";
import { CertificateBadge, CourseLink, PriceTag } from "./course-parts";

/** The course card on an instructor's page: no instructor line (the page is already about them); the whole card opens the course. */
export function InstructorCourseCard({ course }: { course: CourseResponse }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl bg-surface shadow-sm transition-[box-shadow,transform] duration-fast ease-standard hover:-translate-y-0.5 hover:shadow-md">
      <Thumb course={course} hideCertificate rich row={false} />
      <span className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-3.5">
        <span className="flex items-center gap-2 text-xs font-semibold text-brand">
          <span className="min-w-0 truncate">{course.category?.name}</span>
          <span className="ml-auto"><CertificateBadge course={course} /></span>
        </span>
        <CourseLink course={course}><b className="line-clamp-2 text-base font-bold leading-snug text-fg">{course.title}</b></CourseLink>
        <Meta course={course} />
        <span className="mt-auto flex items-baseline gap-2 pt-2"><PriceTag course={course} /></span>
      </span>
    </article>
  );
}
