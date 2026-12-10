// Course editor endpoint shapes: readiness, intro video, image order, draft-vs-live changes.

export type ReadinessProblemCode = "DESCRIPTION_MISSING" | "COVER_MISSING" | "PRICE_INVALID" | "NO_LESSON" | "LESSON_EMPTY";

export type EditorLessonType = "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";

/** One thing the server would refuse a submit for. `lessonId` is the lesson's stableId. */
export interface ReadinessProblem {
  code: ReadinessProblemCode;
  lessonId?: string;
  lessonTitle?: string;
  lessonType?: EditorLessonType;
}

/** GET /api/v1/courses/{id}/readiness: the one list the right rail and POST …/submit share. */
export interface CourseReadiness {
  ready: boolean;
  totalLessons: number;
  readyLessons: number;
  problems: ReadinessProblem[];
}

/** PUT /api/v1/courses/{id}/promo-video: the file is uploaded first through the presigned URL. */
export interface PromoVideoRequest {
  fileKey: string;
  fileName: string;
  /** video/* */
  fileType: string;
  /** at least 1 */
  fileSize: number;
  /** seconds, at least 1 */
  duration: number;
}

/** PUT /api/v1/courses/{id}/images/order: exactly the course's image ids (a permutation). */
export interface ImageOrderRequest {
  imageIds: string[];
}

export interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

export interface SectionRef {
  sectionId?: string;
  id?: string;
  title: string;
}

export interface SectionChange {
  sectionId?: string;
  id?: string;
  title: string;
  before?: string;
}

export interface LessonRef {
  lessonId: string;
  title: string;
  sectionTitle: string;
  type: EditorLessonType;
}

export type LessonChangeKind = "TITLE" | "DURATION" | "PREVIEW" | "PREREQUISITES" | "MOVED" | "REORDERED";

export interface LessonChange {
  lessonId: string;
  title: string;
  sectionTitle: string;
  changes: LessonChangeKind[];
}

/** GET /api/v1/courses/{id}/draft/changes. Lesson content is not compared: it goes live at once. */
export interface DraftChanges {
  /** false for a course that was never published */
  hasLiveVersion: boolean;
  course: FieldChange[];
  sections: { added: SectionRef[]; removed: SectionRef[]; renamed: SectionChange[]; moved: SectionRef[] };
  lessons: { added: LessonRef[]; removed: LessonRef[]; changed: LessonChange[] };
}
