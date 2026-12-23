import { apiClient } from "@/shared/api/client";
import type { ApiResponse } from "@/shared/types";

/** What learning builds from a lesson draft: a reading PDF, slides or a narrated video (`/ai-builds` of a lesson). */
const base = (courseId: string, lessonId: string) => `/api/v1/courses/${courseId}/lessons/${lessonId}/ai-builds`;

export type AiBuildKind = "READING_PDF" | "VIDEO" | "SLIDES";
export type AiBuildStatus = "QUEUED" | "RUNNING" | "READY" | "FAILED" | "CANCELLED" | "ATTACHED";

export interface AiBuildFiles {
  pdfUrl?: string;
  videoUrl?: string;
  subtitlesUrl?: string;
  pptxUrl?: string;
}

export interface AiLessonBuild {
  id: string;
  kind: AiBuildKind;
  status: AiBuildStatus;
  /** 0 to 100 */
  percent: number;
  draftId: string;
  chatTurnId?: string;
  /** the server attaches the finished video itself; cleared when it could not */
  attachWhenReady?: boolean;
  voice?: string | null;
  /** the draft's version when the build started; the build is stale once the draft passes it */
  draftVersion: number;
  estimatedSeconds: number;
  /** measured once the build has run */
  durationSeconds: number | null;
  heldMinutes: number;
  chargedMinutes: number | null;
  files: AiBuildFiles;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

/** What the plan allows: both booleans false off the Studio plan; minutes and cap are null where they do not apply. */
export interface AiBuildAllowance {
  slidesAllowed: boolean;
  videoAllowed: boolean;
  videoMinutesLeft: number | null;
  videoMinutesTotal: number | null;
  maxVideoMinutes: number | null;
  resetsAt: string | null;
}

export interface AiBuildsView {
  allowance: AiBuildAllowance;
  /** newest first */
  builds: AiLessonBuild[];
}

export interface StartAiBuild {
  kind: AiBuildKind;
  draftId: string;
  chatTurnId?: string;
  voice?: string;
  attachWhenReady?: boolean;
}

export interface AttachAiBuild {
  /** another ARTICLE lesson of the course; the build's own lesson when left out */
  targetLessonId?: string;
  /** replace the media the target already holds */
  replace?: boolean;
}

export const AiBuildApi = {
  async list(courseId: string, lessonId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<AiBuildsView>> {
    return apiClient.get(base(courseId, lessonId), { signal: options?.signal });
  },
  /** 202; 409 or 429 when the build cannot start (one running already, no minutes, over the cap). */
  async start(courseId: string, lessonId: string, body: StartAiBuild): Promise<ApiResponse<AiLessonBuild>> {
    return apiClient.post(base(courseId, lessonId), body);
  },
  async cancel(courseId: string, lessonId: string, buildId: string): Promise<ApiResponse<AiLessonBuild>> {
    return apiClient.post(`${base(courseId, lessonId)}/${buildId}/cancel`);
  },
  /** 409 when the draft changed after the build. */
  async attach(courseId: string, lessonId: string, buildId: string, body: AttachAiBuild = {}): Promise<ApiResponse<AiLessonBuild>> {
    return apiClient.post(`${base(courseId, lessonId)}/${buildId}/attach`, body);
  },
};
