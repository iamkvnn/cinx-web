import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { ArrowLeft, BookOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { CourseStatusGlyph } from "../courses/CourseStatusGlyph";
import { coursePath, type CoursePage } from "./course-context";
import { courseMenuItems, type CourseCounts } from "./course-menu-items";

interface CourseMenuProps {
  /** undefined while the course loads: the cover and title are skeletons, the items are drawn */
  course: InstructorCourseRow | undefined;
  courseId: string;
  active: CoursePage;
  /** 72px icon mode (Việc) */
  folded?: boolean;
  counts?: CourseCounts;
}



/**
 * The course's own left menu (kz-course .cm, D83: as inside one YouTube video): back to the list, cover, who you are
 * here, title and status, then the pages. An EDITOR sees only Tổng quan and "Soạn nội dung"; "Soạn khoá" opens the editor (…/edit), which folds this menu.
 */
export function CourseMenu({ course, courseId, active, folded = false, counts = {} }: CourseMenuProps) {
  const { t } = useTranslation("studio");
  const editor = course?.myRole === "EDITOR";
  const activeRef = useRef<HTMLAnchorElement>(null);

  // on short viewports the current page (e.g. Cài đặt) can sit below the fold of the menu; "auto" never animates
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [active]);

  const items = courseMenuItems(t, editor, counts);

  const who = !course
    ? null
    : course.myRole === "OWNER"
      ? t("course.menu.yours")
      : course.myRole === "EDITOR"
        ? t("course.menu.editorOf", { owner: course.ownerName ?? "—" })
        : t("courses.roleOf.MANAGER", { owner: course.ownerName ?? "—" });

  const cover = course?.thumbnailUrl ? (
    <img src={course.thumbnailUrl} alt="" className={cn("block aspect-video w-full object-cover", folded ? "rounded-lg" : "rounded-[10px]")} />
  ) : course ? (
    <span aria-hidden className={cn("grid aspect-video w-full place-items-center bg-soft text-fg-subtle [&_svg]:size-6", folded ? "rounded-lg" : "rounded-[10px]")}><BookOpen /></span>
  ) : (
    <Skeleton className={cn("aspect-video w-full", folded ? "rounded-lg" : "rounded-[10px]")} />
  );

  return (
    <aside className={cn("min-h-0 overflow-y-auto border-r border-line", folded ? "px-2 py-3.5" : "px-3 py-3.5", "overflow-x-hidden scrollbar-thin")}>
      <nav aria-label={t("course.menu.label")} className="grid grid-cols-[minmax(0,1fr)] content-start">
        <Link
          to="/instructor/courses"
          aria-label={folded ? t("course.menu.back") : undefined}
          title={folded ? t("course.menu.back") : undefined}
          className={cn(
            "flex items-center gap-2 rounded-lg text-[13.5px] font-semibold text-fg-muted hover:bg-soft hover:text-fg [&_svg]:size-4",
            folded ? "h-9 justify-center" : "h-9 px-2.5",
          )}
        >
          <ArrowLeft aria-hidden />
          {folded ? null : t("course.menu.back")}
        </Link>
        <div className={folded ? "mx-1 mb-2.5 mt-1.5" : "mx-2.5 mb-1 mt-2"}>{cover}</div>
        {folded ? null : course ? (
          <>
            <small className="mx-2.5 mt-2.5 text-[12.5px] font-medium text-fg-subtle">{who}</small>
            <b className="mx-2.5 mb-1.5 mt-0.5 text-sm font-semibold leading-snug">{course.title}</b>
            <span className="mx-2.5 mb-3.5"><CourseStatusGlyph lifecycle={course.lifecycle} withLabel /></span>
          </>
        ) : (
          <span className="mx-2.5 mb-3.5 mt-2.5 grid gap-2">
            <Skeleton className="h-2.5 w-1/2" />
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-1/3" />
          </span>
        )}
        {items.map((item, i) => {
          if (!item) return <hr key={`rule-${i}`} className="mx-1 my-2.5 border-0 border-t border-line" />;
          const Icon = item.icon;
          const current = item.key === active;
          const href = coursePath(courseId, item.key);
          // one dot where work waits, no counters
          const count = item.hot && item.count ? <span aria-hidden className={cn("size-2 rounded-full bg-bad ring-2 ring-surface", folded ? "absolute right-3 top-2.5" : "ml-auto")} /> : null;
          return (
            <Link
              key={item.key}
              ref={current ? activeRef : undefined}
              to={href}
              aria-current={current ? "page" : undefined}
              aria-label={item.count ? `${item.label} (${item.count})` : undefined}
              className={cn(
                "relative flex items-center rounded-[10px] text-fg-muted hover:bg-soft [&>svg]:shrink-0",
                folded ? "min-h-[62px] flex-col justify-center gap-[5px] px-0.5 py-1 text-center text-xs font-semibold leading-tight [&>svg]:size-5" : "h-[46px] gap-4 px-3.5 text-sm font-semibold [&>svg]:size-5",
                current && "bg-soft text-fg [&>svg]:text-brand",
              )}
            >
              <Icon aria-hidden />
              <span className={folded ? "max-w-full text-balance break-words" : undefined}>
                {item.label}
              </span>
              {count}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
