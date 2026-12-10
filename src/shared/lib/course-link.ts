import type { CourseResponse } from "@/shared/types";

/** Router state the course links carry, so the course page's not-found state can offer the category. */
export interface CourseLinkState {
  categoryId?: string;
  categoryName?: string;
}

export const courseLinkState = (course: CourseResponse): CourseLinkState | undefined =>
  course.category?.id ? { categoryId: course.category.id, categoryName: course.category.name } : undefined;
