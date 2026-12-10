import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";
import type { LessonStyle } from "@/shared/types/lesson-style";

const path = (courseId: string) => `/api/v1/learning/instructor/courses/${courseId}/lesson-style`;

export type LessonStyleSource = "COZX" | "TEMPLATE" | "DEFAULT";

/** A style a card offers or saves: a full spec, or the owner's PowerPoint template, which learning copies the layouts of. */
export interface TemplateStyleRef {
  source: "TEMPLATE";
  templateId: string;
}

/** The course's lesson style (spec ai-lesson-styles): what it draws, where it came from, and the lessons built on an older version. */
export interface CourseLessonStyle {
  style: LessonStyle;
  source: LessonStyleSource;
  version: number;
  templateId: string | null;
  outdatedLessons: { lessonId: string; title: string }[];
  /** object key → signed URL of the images the style names (logo, template pictures) */
  assets: Record<string, string>;
}

export interface SaveLessonStyle {
  source: LessonStyleSource;
  spec?: LessonStyle;
  templateId?: string;
}

export const LessonStyleApi = {
  get(courseId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<CourseLessonStyle>> {
    return apiClient.get(path(courseId), { signal: options?.signal });
  },
  /** OWNER and MANAGER; 403 for an EDITOR, 404 for a non-member. */
  put(courseId: string, body: SaveLessonStyle): Promise<ApiResponse<CourseLessonStyle>> {
    return apiClient.put(path(courseId), body);
  },
};
