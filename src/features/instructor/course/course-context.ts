import { useSyncExternalStore } from "react";
import { useOutletContext } from "react-router";
import type { InstructorCourseRow } from "@/shared/types";

export type CoursePage = "overview" | "edit" | "work" | "learners" | "quizzes" | "team" | "settings";

export interface CourseOutlet {
  /** the §1b row, loaded by CourseLayoutRoute before any page renders */
  course: InstructorCourseRow;
}

/** The course of the page, from CourseLayoutRoute's <Outlet context>. */
export function useCourse() {
  return useOutletContext<CourseOutlet>().course;
}

export function coursePageOf(pathname: string, courseId: string): CoursePage {
  const rest = pathname.split(`/instructor/courses/${courseId}`)[1]?.replace(/^\//, "").split("/")[0] ?? "";
  return rest === "edit" || rest === "work" || rest === "learners" || rest === "quizzes" || rest === "team" || rest === "settings" ? rest : "overview";
}

export function coursePath(courseId: string, page: CoursePage = "overview") {
  return page === "overview" ? `/instructor/courses/${courseId}` : `/instructor/courses/${courseId}/${page}`;
}

/** True while the viewport matches the query (the course menu folds below 900px). */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
