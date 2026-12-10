import type { TFunction } from "i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { agoLabel, hoursSince } from "../lib/studio-format";
import { fullDate } from "./courses-data";

/** "21/32 bài" while drafting (ready of total), else "32 bài". */
export function lessonsLabel(course: Pick<InstructorCourseRow, "lifecycle" | "lessonCount" | "readyLessonCount">, t: TFunction) {
  if (course.lifecycle === "DRAFT") return t("studio:courses.thumb.ready", { ready: course.readyLessonCount, total: course.lessonCount });
  return t("studio:courses.thumb.lessons", { n: course.lessonCount, count: course.lessonCount });
}

/** The badge on the thumbnail (ky-courses .dur): the length once it is an hour or more, else the lesson count. */
export function thumbLabel(course: InstructorCourseRow, t: TFunction) {
  if (course.lifecycle !== "DRAFT" && course.durationMinutes >= 60) return t("studio:courses.thumb.hours", { n: Math.round(course.durationMinutes / 60) });
  return lessonsLabel(course, t);
}

/** "Quản lý · khoá của X" under the status when the course is someone else's; null for your own. */
export function ownerLine(course: Pick<InstructorCourseRow, "myRole" | "ownerName">, t: TFunction) {
  if (course.myRole === "OWNER") return null;
  return course.ownerName ? t(`studio:courses.roleOf.${course.myRole}`, { owner: course.ownerName }) : t(`studio:courses.role.${course.myRole}`);
}

/** The Ngày cell: drafts read as "3 giờ trước" within a week, every other date as dd/MM/yyyy. */
export function lifecycleDateText(course: InstructorCourseRow, now: number, t: TFunction) {
  const value = course.lifecycleDate;
  if (!value) return null;
  if (course.lifecycle === "DRAFT" && hoursSince(value, now) < 24 * 7) return agoLabel(value, now, t);
  return fullDate(value);
}
