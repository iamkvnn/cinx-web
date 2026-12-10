import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { ArrowLeft, BookOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { coursePath, type CoursePage } from "./course-context";
import { courseMenuItems, type CourseCounts, type CourseMenuItem } from "./course-menu-items";

interface CoursePhoneBarProps {
  course: InstructorCourseRow | undefined;
  courseId: string;
  active: CoursePage;
  counts?: CourseCounts;
}

/** Below 900px, the course's pages as a scrolling tab row on top of the page, in place of the menu beside it. */
export function CoursePhoneBar({ course, courseId, active, counts }: CoursePhoneBarProps) {
  const { t } = useTranslation("studio");
  const items = courseMenuItems(t, course?.myRole === "EDITOR", counts).filter((i): i is CourseMenuItem => i !== null);
  const activeRef = useRef<HTMLAnchorElement>(null);
  // the current tab (Cài đặt sits last) is brought into the row's middle; "auto" never animates
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "auto" });
  }, [active]);

  return (
    <div className="sticky top-0 z-sticky border-b border-line bg-surface/95 backdrop-blur-md ed:hidden">
      <div className="flex min-w-0 items-center gap-2.5 px-3 pt-2">
        <Link to="/instructor/courses" aria-label={t("course.menu.back")} title={t("course.menu.back")} className="grid size-9 shrink-0 place-items-center rounded-ctl text-fg-muted hover:bg-soft [&_svg]:size-4.5">
          <ArrowLeft aria-hidden />
        </Link>
        {course?.thumbnailUrl ? (
          <img src={course.thumbnailUrl} alt="" className="h-7 w-12 shrink-0 rounded-sm object-cover" />
        ) : (
          <span aria-hidden className="grid h-7 w-12 shrink-0 place-items-center rounded-sm bg-soft text-fg-subtle [&_svg]:size-4"><BookOpen /></span>
        )}
        <b className="min-w-0 flex-1 truncate text-sm font-semibold">{course?.title ?? ""}</b>
      </div>
      <nav aria-label={t("course.menu.label")} className="flex gap-1 overflow-x-auto px-2 [scrollbar-width:none]">
        {items.map((item) => {
          const Icon = item.icon;
          const on = item.key === active;
          return (
            <Link
              key={item.key}
              ref={on ? activeRef : undefined}
              to={coursePath(courseId, item.key)}
              aria-current={on ? "page" : undefined}
              aria-label={item.count ? `${item.label} (${item.count})` : undefined}
              className={cn(
                "relative inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-sm font-semibold text-fg-muted hover:text-fg [&>svg]:size-4",
                on && "text-fg after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand [&>svg]:text-brand",
              )}
            >
              <Icon aria-hidden />
              {item.label}
              {item.hot && item.count ? <span aria-hidden className="size-2 shrink-0 rounded-full bg-bad ring-2 ring-surface" /> : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
