// Started from the old swagger-ts-codegen output; maintained by hand against the
// current cinx backend (see claude-dev/2026-09-28-cinx-web-migration/api-mapping.md).

// ── Domain types ───────────────────────────────────────────────

export interface UpdateCourseRequest {
  title?: string;
  description?: string;
  categoryId: string;
  price: number;
  /** null clears the discount (the editor never sends an equal or higher value; the server rule is strict <) */
  discountedPrice?: number | null;
  isInSubscription?: boolean;
  /** minutes */
  duration?: number;
  hasCertificate?: boolean;
  certificateTitle?: string;
  /** at most 5 lines of at most 120 characters, none blank */
  outcomes?: string[];
}

export interface CategoryResponse {
  id?: string;
  name?: string;
  /** Published courses in this category; only on GET /api/v1/courses/categories. */
  courseCount?: number;
}

export interface CourseImageResponse {
  id?: string;
  imageUrl?: string;
}

export interface CourseResponse {
  id?: string;
  title?: string;
  description?: string;
  category?: CategoryResponse;
  instructor?: InstructorResponse;
  images?: CourseImageResponse[];
  price?: number;
  discountedPrice?: number;
  discountRate?: number;
  rating?: number;
  ratingCount?: number;
  enrollmentCount?: number;
  isInSubscription?: boolean;
  duration?: number;
  hasCertificate?: boolean;
  certificateTitle?: string;
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  publishStatus?: "WAITING_APPROVAL" | "PUBLISHED" | "REJECTED";
  /** "What you will be able to do" — up to 5 short lines, edited on the draft. */
  outcomes?: string[];
  createdAt?: string;
  updatedAt?: string;
  /** Lifecycle dates (api-contract-courses § 9); null on courses older than the column. */
  publishedAt?: string | null;
  submittedAt?: string | null;
  archivedAt?: string | null;
  /** The intro video (api-contract-editor § 2): live at once, shown on the public hero as "Xem giới thiệu". */
  promoVideoUrl?: string | null;
  /** seconds */
  promoVideoDuration?: number | null;
  /** an AI draft helped write the description or outline; the hero shows "Có AI hỗ trợ" */
  aiAssisted?: boolean;
}

export interface InstructorResponse {
  id?: string;
  name?: string;
  email?: string;
  gender?: "MALE" | "FEMALE";
  avatarUrl?: string;
  /** From the user profile; public course reads carry no email (admins excepted). */
  bio?: string | null;
}

export interface UpdateSectionRequest {
  title: string;
  description?: string;
  duration?: number;
}

export interface SectionResponse {
  id?: string;
  title?: string;
  description?: string;
  duration?: number;
  orderIndex?: number;
}

export interface UpdateLessonRequest {
  title: string;
  duration?: number;
  isPreview?: boolean;
  prerequisiteIds?: string[];
}

export interface LessonResponse {
  id?: string;
  title?: string;
  duration?: number;
  lessonType?: "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";
  orderIndex?: number;
  isPreview?: boolean;
  prerequisiteIds?: string[];
  createdAt?: string;
  updatedAt?: string;
  /** The video's real length in seconds; published curriculum reads, video lessons only. */
  videoDurationSeconds?: number | null;
}

export interface UpdateVideoLessonRequest {
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize?: number;
  duration?: number;
}

export interface UpdateSubtitleTrackRequest {
  displayName?: string;
  fileKey?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  isDefault?: boolean;
}

export interface SubtitleTrackResponse {
  id?: string;
  languageCode?: string;
  displayName?: string;
  fileUrl?: string;
  fileKey?: string;
  wordConfidenceFileKey?: string;
  wordConfidenceFileUrl?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  format?: "VTT" | "SRT";
  source?: "MANUAL" | "AI_GENERATED" | "AI_TRANSLATED" | "AI_EDITED";
  /** REVIEW_REQUIRED: AI output learners do not see until an instructor approves it */
  status?: "READY" | "PROCESSING" | "FAILED" | "REVIEW_REQUIRED";
  isDefault?: boolean;
  qualityReport?: SubtitleQualityReport | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  editedCueShare?: number | null;
}

export type SubtitleQualityWarning = "CPS_HIGH" | "LINE_TOO_LONG" | "CUE_TOO_SHORT" | "OVERLAP" | "LOW_CONFIDENCE" | "LANGUAGE_UNCERTAIN";

/** The subtitle worker's summary of an AI track (schema version 1); numbers only, never subtitle text. */
export interface SubtitleQualityReport {
  schemaVersion: number;
  thresholds: { maxLineChars: number; maxLines: number; maxCps: number; minSeconds: number };
  metrics: {
    cues: number;
    cps?: { p50: number | null; p90: number | null; max: number | null; overLimitShare: number };
    durationSeconds?: { underMinimumShare: number };
    overlaps?: number;
  };
  doubtfulWordShare: number | null;
  languageProbability: number | null;
  warnings: SubtitleQualityWarning[];
}

export interface UpdateSubtitleContentRequest {
  content: string;
  displayName?: string;
}

export interface UpdateVideoOptionRequest {
  id?: string;
  optionText: string;
  isCorrect?: boolean;
}

export interface UpdateVideoQuestionRequest {
  questionText: string;
  timestampSeconds?: number;
  options?: UpdateVideoOptionRequest[];
}

export interface VideoOptionResponse {
  id?: string;
  optionText?: string;
  isCorrect?: boolean;
}

export interface VideoQuestionResponse {
  id?: string;
  questionText?: string;
  questionType?: "SINGLE_CHOICE" | "MULTI_CHOICE";
  timestampSeconds?: number;
  options?: VideoOptionResponse[];
}

export interface UpdateQuizLessonRequest {
  numberOfQuestionPerQuizSession?: number;
  maxAttempt?: number;
  duration?: number;
  isReviewAllowed?: boolean;
  isShowAnswersOnReview?: boolean;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  scoringMode?: "HIGHEST" | "LATEST" | "AVERAGE" | "FIRST";
}

export interface UpdateQuizOptionRequest {
  id?: string;
  optionText: string;
  isCorrect: boolean;
  optionOrder?: number;
  matchText?: string;
}

export interface UpdateQuizQuestionRequest {
  questionText: string;
  scoringMethod: "ALL_OR_NOTHING" | "PARTIAL_CREDIT" | "NEGATIVE_MARK";
  /** options optional for ESSAY (api-contract-editor § 5); missing options of other types are deleted by the server */
  options?: UpdateQuizOptionRequest[];
  /** ESSAY only, at most 4000 characters, instructor-only */
  referenceAnswer?: string | null;
  /** at most 2000 characters; the update replaces it, so leaving it out erases it */
  explanation?: string | null;
}

export interface QuizOptionResponse {
  id?: string;
  optionText?: string;
  isCorrect?: boolean;
  optionOrder?: number;
  matchText?: string;
}

export interface QuizQuestionResponse {
  id?: string;
  questionText?: string;
  questionType?: "SINGLE_CHOICE" | "MULTI_CHOICE" | "SHORT_TEXT" | "ORDERING" | "MATCHING" | "ESSAY";
  scoringMethod?: "ALL_OR_NOTHING" | "PARTIAL_CREDIT" | "NEGATIVE_MARK";
  needSync?: boolean;
  options?: QuizOptionResponse[];
  /** ESSAY only; carried by the instructor reads, never by the learner's */
  referenceAnswer?: string | null;
  explanation?: string | null;
}

export interface AttachmentDto {
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize: number;
}

export interface UpdateAssignmentLessonRequest {
  description?: string;
  attachments?: AttachmentDto[];
}

export interface UpdateArticleLessonRequest {
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize?: number;
}

export interface UpdateCourseImageRequest {
  fileKey: string;
}

export interface UpdateCategoryRequest {
  name: string;
}

export interface CreateCourseRequest {
  title: string;
  description: string;
  categoryId: string;
  price: number;
  discountedPrice?: number;
  isInSubscription: boolean;
  duration?: number;
  hasCertificate: boolean;
  certificateTitle?: string;
}

export interface CreateSectionRequest {
  title: string;
  description?: string;
  duration?: number;
}

export interface CreateLessonRequest {
  title: string;
  duration?: number;
  lessonType: "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";
  isPreview: boolean;
  prerequisiteIds?: string[];
}

export interface CreateVideoLessonRequest {
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  duration?: number;
}

export interface CreateSubtitleTrackRequest {
  languageCode: string;
  displayName: string;
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  isDefault?: boolean;
}

export interface TranslateSubtitleJobRequest {
  sourceSubtitleId?: string;
  targetLanguageCodes: string[];
}

export interface SubtitleJobResponse {
  id?: string;
  jobType?: "GENERATE_DEFAULT" | "TRANSLATE";
  status?: "QUEUED" | "PROCESSING" | "SUCCEEDED" | "FAILED";
  sourceSubtitleId?: string;
  outputSubtitleId?: string;
  sourceLanguageCode?: string;
  targetLanguageCode?: string;
  displayName?: string;
  expectedOutputFileKey?: string;
  progressPercent?: number;
  errorCode?: string;
  errorMessage?: string;
}

export interface GenerateDefaultSubtitleJobRequest {
  languageCode?: string;
  displayName?: string;
}

export interface CreateVideoOptionRequest {
  optionText: string;
  isCorrect: boolean;
}

export interface CreateVideoQuestionRequest {
  questionText: string;
  questionType: "SINGLE_CHOICE" | "MULTI_CHOICE";
  timestampSeconds: number;
  options: CreateVideoOptionRequest[];
}

export interface CreateQuizLessonRequest {
  numberOfQuestionPerQuizSession: number;
  maxAttempt?: number;
  duration?: number;
  isReviewAllowed: boolean;
  isShowAnswersOnReview: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  scoringMode: "HIGHEST" | "LATEST" | "AVERAGE" | "FIRST";
  questions: CreateQuizQuestionRequest[];
}

export interface CreateQuizOptionRequest {
  optionText: string;
  isCorrect: boolean;
  optionOrder?: number;
  matchText?: string;
}

export interface CreateQuizQuestionRequest {
  questionText: string;
  questionType: "SINGLE_CHOICE" | "MULTI_CHOICE" | "SHORT_TEXT" | "ORDERING" | "MATCHING" | "ESSAY";
  scoringMethod: "ALL_OR_NOTHING" | "PARTIAL_CREDIT" | "NEGATIVE_MARK";
  /** every type but ESSAY needs at least one (400 BAD_REQUEST otherwise) */
  options?: CreateQuizOptionRequest[];
  /** ESSAY only, at most 4000 characters */
  referenceAnswer?: string | null;
  /** at most 2000 characters */
  explanation?: string | null;
}

export interface SyncQuizRequest {
  triggerRegrade: boolean;
  changeReason: string;
}

export interface CreateAssignmentLessonRequest {
  description: string;
  attachments?: AttachmentDto[];
}

export interface CreateArticleLessonRequest {
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize: number;
}

export interface CreateCourseImageRequest {
  images: ImageDto[];
}

export interface ImageDto {
  fileKey: string;
}

export interface CreateCategoryRequest {
  name: string;
}

export interface RejectCourseRequest {
  reason: string;
}

export interface MoveSectionRequest {
  previousSectionId?: string;
  nextSectionId?: string;
}

export interface SectionPositionResponse {
  sectionId?: string;
  orderIndex?: number;
}

export interface MoveLessonRequest {
  targetSectionId: string;
  previousLessonId?: string;
  nextLessonId?: string;
}

export interface LessonPositionResponse {
  lessonId?: string;
  sectionId?: string;
  orderIndex?: number;
}

export interface PaginatedMetadata {
  page?: number;
  limit?: number;
  totalElements?: number;
  totalPages?: number;
}

export interface RejectCourseResponse {
  courseId?: string;
  reason?: string;
  rejectedAt?: string;
}

export type ReviewNoteTarget = "LESSON" | "DESCRIPTION" | "COVER" | "PRICING" | "OTHER";

/** A located moderation note (admin review of a course). */
export interface ReviewNote {
  id: string;
  courseId: string;
  target: ReviewNoteTarget;
  lessonId: string | null;
  lessonTitle: string | null;
  sectionTitle: string | null;
  videoSecond: number | null;
  content: string;
  status: "DRAFT" | "SENT" | "RESOLVED";
  createdAt: string;
  sentAt: string | null;
}

/** GET /api/v1/courses/{id}/review-notes (owner or member): the SENT notes of the last rejection. */
export interface CourseReviewNotesResponse {
  reason: string | null;
  notes: ReviewNote[];
}

export interface CourseCurriculumResponse {
  courseId?: string;
  sections?: CurriculumSectionResponse[];
}

export interface CurriculumSectionResponse {
  id?: string;
  title?: string;
  description?: string;
  duration?: number;
  orderIndex?: number;
  lessons?: LessonResponse[];
}

export interface VideoLessonResponse {
  videoUrl?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  duration?: number;
  status?: string;
  hasQuestions?: boolean;
  questionCount?: number;
  hasSubtitles?: boolean;
  subtitleCount?: number;
  subtitles?: SubtitleTrackResponse[];
  /** the video came from an AI build the instructor attached */
  aiAssisted?: boolean;
}

export interface SubtitleWordConfidenceItem {
  word?: string;
  start?: number;
  end?: number;
  probability?: number;
}

export interface SubtitleWordConfidenceResponse {
  subtitleId?: string;
  words?: SubtitleWordConfidenceItem[];
}

export interface SubtitleContentResponse {
  subtitleId?: string;
  content?: string;
}

export interface PresignedUrlResponse {
  fileKey?: string;
  presignedUrl?: string;
}

export interface QuizLessonResponse {
  lessonId?: string;
  numberOfQuestionPerQuizSession?: number;
  maxAttempt?: number;
  duration?: number;
  isReviewAllowed?: boolean;
  isShowAnswersOnReview?: boolean;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  scoringMode?: "HIGHEST" | "LATEST" | "AVERAGE" | "FIRST";
  hasPendingSync?: boolean;
  questions?: QuizQuestionResponse[];
}

export interface AssignmentAttachmentResponse {
  fileKey?: string;
  id?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  attachmentUrl?: string;
}

export interface AssignmentLessonResponse {
  description?: string;
  attachments?: AssignmentAttachmentResponse[];
}

export interface ArticleLessonResponse {
  articleUrl?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  /** the file came from an AI build the instructor attached */
  aiAssisted?: boolean;
}

export interface InstructorCourseStatisticsOverviewResponse {
  createdCoursesInRange?: number;
  createdCoursesByTime?: StatisticsByTimeResponse[];
  currentCourseCount?: number;
  currentPublishedCourseCount?: number;
  averageRating?: number;
  currentEnrollmentSnapshot?: number;
}

export interface StatisticsByTimeResponse {
  label?: string;
  value?: number;
}

export interface InstructorCourseSummaryResponse {
  courseCount?: number;
  publishedCourseCount?: number;
  averageRating?: number;
}

export interface AdminCourseStatisticsOverviewResponse {
  createdCoursesInRange?: number;
  createdCoursesByStatus?: Record<string, number>;
  createdCoursesByTime?: StatisticsByTimeResponse[];
  currentCoursesByStatus?: Record<string, number>;
  currentPublishedCount?: number;
}
