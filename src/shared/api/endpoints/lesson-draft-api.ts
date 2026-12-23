import { apiClient } from "@/shared/api/client";
import type { Illustration, LayoutSet, LayoutVariant } from "@/shared/types/lesson-style";

/** The lesson draft of the assistant service: a script of scenes per VIDEO or ARTICLE lesson. Mirrors `cinx/assistant/app/lesson_drafts/schemas.py` and `service.view`. */
const BASE = "/api/v1/assistant/instructor/lesson-drafts";

export type SceneKind = "title" | "bullets" | "code" | "compare" | "takeaway";

export interface SceneSource {
  materialId: string;
  file: string;
  locator: string;
  quote: string;
}

export interface SceneColumn {
  title: string;
  items: string[];
  /** an icon id `pack:name` (BR-AIS-26) */
  icon?: string | null;
}

/** What a scene shows and says: the part an author or the model writes. */
/** One step of a code scene (spec ai-lesson-styles, BR-AIS-16): a line typed, or a part of it highlighted, on a sentence. */
export interface CodeStep {
  action: "type" | "focus";
  /** zero-based line of the code */
  line: number;
  /** focus: the part of the line to highlight */
  text?: string;
  /** focus: a short note beside it */
  label?: string;
  /** the narration sentence it happens on */
  cue: number;
}

export interface SceneContent {
  kind: SceneKind;
  heading: string;
  lines: string[];
  code?: string | null;
  columns?: SceneColumn[] | null;
  narration: string;
  /** `slot-N` (the N-th variant of its kind in the set that applies, wrapping), a variant id an author picked, or a family-A name (read as a slot); absent draws slot-1 (BR-AIS-18, 30) */
  layout?: string | null;
  /** a page drawn for this scene alone; wins over every layout set (BR-AIS-29) */
  page?: LayoutVariant | null;
  /** the scene's illustration, drawn where its layout has an illustration region (UC-AIS-09) */
  illustration?: Illustration | null;
  /** a short tag shown where its layout has a label region, at most 24 characters */
  label?: string | null;
  /** per line, an icon id `pack:name` or null (BR-AIS-26, 28) */
  icons?: (string | null)[] | null;
  /** per line, the narration sentence that speaks it, or null for the scene's start (BR-AIS-15) */
  cues?: (number | null)[] | null;
  steps?: CodeStep[] | null;
}

export interface Scene extends SceneContent {
  id: string;
  /** the preview length, estimated from the narration */
  seconds: number;
  aiContribution?: string;
  sources: SceneSource[];
  /** "ai" until an author edits what the scene shows or says */
  origin: "ai" | "instructor";
  /** planned by the approved outline, not written yet (assistant `skeleton`); only while the draft is DRAFTING */
  pending?: boolean;
}

export type DraftStatus = "DRAFTING" | "OPEN" | "FAILED";

export interface LessonDraft {
  id: string;
  courseId: string;
  lessonId: string;
  lessonType: "VIDEO" | "ARTICLE";
  status: DraftStatus;
  brief: string;
  language: "vi" | "en";
  targetMinutes: number;
  voice: string | null;
  /** the optimistic-lock counter every PATCH carries */
  version: number;
  /** the lesson's own layout set, over the course's (BR-AIS-29); null or absent uses the course's */
  layoutSet?: LayoutSet | null;
  scenes: Scene[];
  seconds: number;
  unsourcedCount: number;
  /** ids of the scenes the last agent change touched */
  changed: string[];
  /** scenes written of scenes planned while the first draft is written from an outline (assistant `progress`); null otherwise */
  progress: { done: number; total: number } | null;
  /** client-side: every scene of the approved outline while the draft is written, the unwritten ones `pending` (`scenes` then holds only the written ones) */
  planned?: { id: string; heading: string; seconds: number; pending: boolean }[];
  /** a short code when the first draft failed (TIMEOUT, VALIDATION_FAILED, QUOTA_EXCEEDED …) */
  error: string | null;
  /** the failure's detail, for logs: English, not for the UI */
  reason: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface LessonDraftRequest {
  courseId: string;
  lessonId: string;
  brief?: string;
  language: "vi" | "en";
  /** 1 to 20 */
  targetMinutes: number;
}

export type SceneChanges = Partial<Omit<SceneContent, "kind">> & { kind?: SceneKind };

export type SceneOp =
  | ({ op: "update"; sceneId: string } & SceneChanges)
  | { op: "insert"; index: number; sceneId?: string; scene: SceneContent }
  | { op: "delete"; sceneId: string }
  | { op: "move"; sceneId: string; index: number };

export interface DraftPatch {
  version: number;
  ops: SceneOp[];
  voice?: string;
  /** the lesson's own layout set; null removes it, absent leaves it unchanged */
  layoutSet?: LayoutSet | null;
}

/** A draft in the course's list: enough for the tree chips and the lesson banner, without its scenes. */
export interface LessonDraftSummary {
  id: string;
  lessonId: string;
  lessonType: "VIDEO" | "ARTICLE";
  status: DraftStatus;
  version: number;
  sceneCount: number;
  seconds: number;
  /** scenes written so far and planned, while the first draft is being written */
  progress: { done: number; total: number } | null;
  updatedAt: string;
}

/** One saved version of a draft (`LessonDraftRevision`), newest first; the draft's current version heads the list. */
export interface DraftRevision {
  version: number;
  /** who made the change that produced this version */
  actor: "agent" | "instructor";
  /** one line of what changed, when the server has it */
  summary: string | null;
  sceneCount: number;
  seconds: number;
  createdAt: string;
}

/** A revision read in full: the scenes as that version held them. */
export interface DraftRevisionView extends DraftRevision {
  scenes: Scene[];
}

export const LessonDraftApi = {
  /** 202: the draft is DRAFTING; poll `get` until it is OPEN or FAILED. 429 QUOTA_EXCEEDED when the plan has no credits left. */
  create(body: LessonDraftRequest): Promise<LessonDraft> {
    return apiClient.post(BASE, body);
  },
  /** The lesson's draft, or `item: null` when it has none. */
  ofLesson(courseId: string, lessonId: string, options?: { signal?: AbortSignal }): Promise<{ item: LessonDraft | null }> {
    return apiClient.get(BASE, { params: { courseId, lessonId }, signal: options?.signal });
  },
  get(draftId: string, options?: { signal?: AbortSignal }): Promise<LessonDraft> {
    return apiClient.get(`${BASE}/${draftId}`, { signal: options?.signal });
  },
  /** Writes a FAILED first draft again from its approved outline: the draft is DRAFTING again; 409 when it did not fail, 429 without credits. */
  retry(draftId: string): Promise<LessonDraft> {
    return apiClient.post(`${BASE}/${draftId}/retry`);
  },
  /** Scene operations applied in order against `version`; 409 CONFLICT when someone saved in between. */
  patch(draftId: string, body: DraftPatch): Promise<LessonDraft> {
    return apiClient.patch(`${BASE}/${draftId}`, body);
  },
  remove(draftId: string): Promise<void> {
    return apiClient.delete(`${BASE}/${draftId}`);
  },
  /** The course's drafts, for the tree chips and banners. */
  ofCourse(courseId: string, options?: { signal?: AbortSignal }): Promise<{ items: LessonDraftSummary[] }> {
    return apiClient.get(`/api/v1/assistant/instructor/courses/${courseId}/lesson-drafts`, { signal: options?.signal });
  },
  /** The draft's saved versions, newest first (30 are kept). */
  revisions(draftId: string, options?: { signal?: AbortSignal }): Promise<{ items: DraftRevision[] }> {
    return apiClient.get(`${BASE}/${draftId}/revisions`, { signal: options?.signal });
  },
  revision(draftId: string, version: number, options?: { signal?: AbortSignal }): Promise<DraftRevisionView> {
    return apiClient.get(`${BASE}/${draftId}/revisions/${version}`, { signal: options?.signal });
  },
  /** Writes that version back as a new one; `version` is the draft's current version, 409 CONFLICT when it moved. */
  restore(draftId: string, revision: number, version: number): Promise<LessonDraft> {
    return apiClient.post(`${BASE}/${draftId}/revisions/${revision}/restore`, { version });
  },
};
