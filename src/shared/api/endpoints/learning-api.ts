import { apiClient } from "@/shared/api/client";
import { idempotencyHeaders, newIdempotencyKey } from "@/shared/api/idempotency";
import type { MyCourse } from "@/shared/types/my-learning";
import type {
  ApiResponse,
  CertificateConditionsImpact,
  LearningPathItemsUpdateRequest,
  PaginatedApiResponse,
  AssignmentSubmissionResponse,
  CertificateRequestResponse,
  ChooseQuizAnswerRequest,
  CourseEngagementOverviewResponse,
  CourseProgressResponse,
  CourseLocks,
  CreateAssignmentSubmissionRequest,
  DailyGoalResponse,
  GradeEssayRequest,
  InVideoAssessmentSubmissionResponse,
  LearningItemProgressResponse,
  LearningActivityRequest,
  LearningPathRequest,
  LearningPathResponse,
  QuizQuestionAnalyticsResponse,
  PresignedUrlResponse,
  QuizSessionQuestionResponse,
  QuizSessionResponse,
  SetDailyGoalRequest,
  SubmitQuizSessionRequest,
  SubmitVideoQuestionRequest,
  TrackingVideoLessonRequest,
  StreakSeenRequest,
  UserStreakResponse,
  OwlOutfit,
  OwlWardrobeResponse,
  VideoLessonTrackingHistoryResponse,
  LessonNote,
  LessonNoteRequest,
  AssignmentCriterion,
  AssignmentGrading,
  AttachmentTextResponse,
  BatchApproveResult,
  CertificateConditions,
  CertificateConditionsRequest,
  CertificateConditionsSaveResponse,
  GradeSubmissionRequest,
  GradingSubmission,
  LineCommentRequest,
  SaveCriteriaRequest,
  SubmissionLineComment,
} from "@/shared/types";

// ── LessonNoteApi ─────────────────────────────────────────────
/** The learner's notes on lessons of every type; `positionSeconds` for video lessons only (replaces /video-notes). */
export const LessonNoteApi = {
  async listByLesson(courseId: string, lessonId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<LessonNote[]>> {
    return apiClient.get(`/api/v1/learning/courses/${courseId}/lessons/${lessonId}/notes`, { signal: options?.signal });
  },

  async listByCourse(courseId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<LessonNote[]>> {
    return apiClient.get(`/api/v1/learning/courses/${courseId}/notes`, { signal: options?.signal });
  },

  async create(courseId: string, lessonId: string, body: LessonNoteRequest): Promise<ApiResponse<LessonNote>> {
    return apiClient.post(`/api/v1/learning/courses/${courseId}/lessons/${lessonId}/notes`, body);
  },

  async update(noteId: string, body: LessonNoteRequest): Promise<ApiResponse<LessonNote>> {
    return apiClient.put(`/api/v1/learning/notes/${noteId}`, body);
  },

  async remove(noteId: string): Promise<ApiResponse<void>> {
    return apiClient.delete(`/api/v1/learning/notes/${noteId}`);
  },
};

// ── DailyGoalApi ──────────────────────────────────────────────
export const DailyGoalApi = {
  async getDailyGoals(params: { date?: string }): Promise<ApiResponse<DailyGoalResponse[]>> {
    return apiClient.get("/api/v1/learning/daily-goals", { params });
  },

  async editDailyGoal(body: SetDailyGoalRequest): Promise<ApiResponse<DailyGoalResponse>> {
    return apiClient.put("/api/v1/learning/daily-goals", body);
  },

  async setDailyGoal(body: SetDailyGoalRequest): Promise<ApiResponse<DailyGoalResponse>> {
    return apiClient.post("/api/v1/learning/daily-goals", body);
  },

  async deleteDailyGoal(params: {
    date?: string;
    goalType: string;
    targetItemId?: string;
  }): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete("/api/v1/learning/daily-goals", { params });
  },

  async getDailyGoalsInMonth(params: { year: number; month: number }): Promise<ApiResponse<DailyGoalResponse[]>> {
    return apiClient.get("/api/v1/learning/daily-goals/month", { params });
  },
};

// ── CertificateApi ──────────────────────────────────────────────
export const CertificateApi = {
  /** The reason is shown to the learner; required, 5–500 characters after trimming (400 REJECTION_REASON_REQUIRED). */
  async rejectCertificate(requestId: string, reason: string): Promise<ApiResponse<CertificateRequestResponse>> {
    return apiClient.put(`/api/v1/certificates/requests/${requestId}/reject`, { reason });
  },

  async approveCertificate(requestId: string): Promise<ApiResponse<CertificateRequestResponse>> {
    return apiClient.put(`/api/v1/certificates/requests/${requestId}/approve`);
  },

  /** 1–100 ids; each request gets its own result, one failure does not stop the others. */
  async approveBatch(requestIds: string[]): Promise<ApiResponse<BatchApproveResult>> {
    return apiClient.post("/api/v1/certificates/requests/approve-batch", { requestIds });
  },

  /** The defaults (100, 5, 5, off) when the course never saved any. */
  async getConditions(courseId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<CertificateConditions>> {
    return apiClient.get(`/api/v1/courses/${courseId}/certificate-conditions`, { signal: options?.signal });
  },

  /** Owner or manager; re-evaluates the pending requests and, with auto-approve on, approves the eligible ones. */
  async saveConditions(courseId: string, body: CertificateConditionsRequest): Promise<ApiResponse<CertificateConditionsSaveResponse>> {
    return apiClient.put(`/api/v1/courses/${courseId}/certificate-conditions`, body);
  },

  async previewConditions(courseId: string, body: CertificateConditionsRequest): Promise<ApiResponse<CertificateConditionsImpact>> {
    return apiClient.post(`/api/v1/courses/${courseId}/certificate-conditions/preview`, body);
  },

  async applyForCertificate(courseId: string): Promise<ApiResponse<CertificateRequestResponse>> {
    return apiClient.post(`/api/v1/certificates/apply/${courseId}`);
  },

  async getAllRequests(params: {
    status?: string;
    page?: number;
    size?: number;
    query?: string;
    sort?: string;
  }): Promise<PaginatedApiResponse<CertificateRequestResponse>> {
    return apiClient.get("/api/v1/certificates/requests", { params });
  },

  async getRequestsByCourse(
    courseId: string,
    params: {
      status?: string;
      page?: number;
      size?: number;
      query?: string;
      sort?: string;
    }
  ): Promise<PaginatedApiResponse<CertificateRequestResponse>> {
    return apiClient.get(`/api/v1/certificates/requests/${courseId}`, { params });
  },

  async getMyCertificates(): Promise<ApiResponse<CertificateRequestResponse[]>> {
    return apiClient.get("/api/v1/certificates/my-certificates");
  },

  async getMyCertificate(courseId: string): Promise<ApiResponse<CertificateRequestResponse>> {
    return apiClient.get(`/api/v1/certificates/my-certificate/${courseId}`);
  },
};

// ── QuizSessionApi ──────────────────────────────────────────────
export const QuizSessionApi = {
  async gradeEssay(sessionId: string, body: GradeEssayRequest): Promise<ApiResponse<QuizSessionResponse>> {
    return apiClient.post(`/api/v1/assessments/quiz-sessions/${sessionId}/grade-essay`, body);
  },

  async submitQuizSession(quizSessionId: string, body: SubmitQuizSessionRequest): Promise<ApiResponse<QuizSessionResponse>> {
    return apiClient.post(`/api/v1/assessments/quiz-sessions/${quizSessionId}/submit`, body);
  },

  async chooseQuizSessionQuestion(quizSessionId: string, body: ChooseQuizAnswerRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/assessments/quiz-sessions/${quizSessionId}/choose`, body);
  },

  async createQuizSession(courseId: string, lessonId: string): Promise<ApiResponse<QuizSessionResponse>> {
    return apiClient.post(`/api/v1/assessments/courses/${courseId}/lessons/${lessonId}/quiz-sessions`);
  },

  async getQuizSession(quizSessionId: string): Promise<ApiResponse<QuizSessionResponse>> {
    return apiClient.get(`/api/v1/assessments/quiz-sessions/${quizSessionId}`);
  },

  async getQuizSessionQuestions(
    quizSessionId: string,
    params: {
      page?: number;
      size?: number;
      sort?: string;
    }
  ): Promise<PaginatedApiResponse<QuizSessionQuestionResponse>> {
    return apiClient.get(`/api/v1/assessments/quiz-sessions/${quizSessionId}/questions`, { params });
  },

  async getQuizSessions(
    lessonId: string,
    params: {
      userId?: string;
      page?: number;
      size?: number;
      sort?: string;
    }
  ): Promise<PaginatedApiResponse<QuizSessionResponse>> {
    return apiClient.get(`/api/v1/assessments/lessons/${lessonId}/quiz-sessions`, { params });
  },

  async getQuizAnalytics(courseId: string, lessonId: string): Promise<ApiResponse<QuizQuestionAnalyticsResponse[]>> {
    return apiClient.get(`/api/v1/assessments/courses/${courseId}/lessons/${lessonId}/quiz-sessions/analytics`);
  },
};

// ── VideoTrackingApi ──────────────────────────────────────────────
export const VideoTrackingApi = {
  async getVideoLessonTrackingHistories(
    courseId: string,
    lessonId: string,
    params: {
      page?: number;
      size?: number;
      sort?: string;
    }
  ): Promise<PaginatedApiResponse<VideoLessonTrackingHistoryResponse>> {
    return apiClient.get(`/api/v1/learning/courses/${courseId}/lessons/${lessonId}/video-tracking`, { params });
  },

  async trackVideoProgress(courseId: string, lessonId: string, body: TrackingVideoLessonRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/learning/courses/${courseId}/lessons/${lessonId}/video-tracking`, body);
  },

  async submitVideoQuestionAnswer(courseId: string, lessonId: string, body: SubmitVideoQuestionRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/learning/courses/${courseId}/lessons/${lessonId}/video-tracking/questions/submit`, body);
  },

  async getVideoQuestionSubmissions(courseId: string, lessonId: string): Promise<ApiResponse<InVideoAssessmentSubmissionResponse[]>> {
    return apiClient.get(`/api/v1/learning/courses/${courseId}/lessons/${lessonId}/video-tracking/submissions`);
  },

  async getVideoLessonTrackingHistory(courseId: string, lessonId: string): Promise<ApiResponse<VideoLessonTrackingHistoryResponse>> {
    return apiClient.get(`/api/v1/learning/courses/${courseId}/lessons/${lessonId}/video-tracking/history`);
  },
};

// ── LearningProgressApi ──────────────────────────────────────────────
export const LearningProgressApi = {
  async markItemAsComplete(itemId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/learning/course-progress/items/${itemId}/complete`);
  },

  async getCourseProgressByCourseIds(courseIds: string): Promise<ApiResponse<CourseProgressResponse[]>> {
    return apiClient.get("/api/v1/learning/course-progress", { params: { courseIds } });
  },

  async getMyCourseProgress(courseId: string): Promise<ApiResponse<CourseProgressResponse>> {
    return apiClient.get(`/api/v1/learning/course-progress/${courseId}`);
  },

  async getLearningItemProgressByCourseId(courseId: string): Promise<ApiResponse<LearningItemProgressResponse[]>> {
    return apiClient.get(`/api/v1/learning/course-progress/${courseId}/items`);
  },

  /** Lessons locked for me by prerequisites → the prerequisite ids still missing (same rule as the content check). */
  async getLocks(courseId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<CourseLocks>> {
    return apiClient.get(`/api/v1/learning/course-progress/${courseId}/locks`, { signal: options?.signal });
  },

  async getStudentProgress(courseId: string, studentId: string): Promise<ApiResponse<LearningItemProgressResponse[]>> {
    return apiClient.get(`/api/v1/learning/course-progress/courses/${courseId}/students/${studentId}/progress`);
  },

  async getCourseProgress(courseId: string): Promise<ApiResponse<CourseProgressResponse[]>> {
    return apiClient.get(`/api/v1/learning/course-progress/courses/${courseId}/progress`);
  },
};

// ── MyCoursesApi ──────────────────────────────────────────────
export const MyCoursesApi = {
  /** "Học tập của tôi": every course I hold, with progress, the lesson to resume and the certificate request. */
  async list(options?: { signal?: AbortSignal }): Promise<ApiResponse<MyCourse[]>> {
    return apiClient.get("/api/v1/learning/my-courses", { signal: options?.signal });
  },
};

// ── AssignmentApi ──────────────────────────────────────────────
export const AssignmentApi = {
  async getAssignmentSubmission(params: { assignmentId: string }): Promise<ApiResponse<AssignmentSubmissionResponse>> {
    return apiClient.get("/api/v1/assessments/assignment-submissions", { params });
  },

  async submitAssignment(assignmentId: string, body: CreateAssignmentSubmissionRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post("/api/v1/assessments/assignment-submissions", body, { params: { assignmentId } });
  },

  async scoreAssignmentSubmission(submissionId: string, score: number): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/assessments/assignment-submissions/${submissionId}/score`, undefined, { params: { score } });
  },

  async getAssignmentSubmissions(params: {
    assignmentId: string;
    page?: number;
    size?: number;
    sort?: string;
  }): Promise<PaginatedApiResponse<AssignmentSubmissionResponse>> {
    return apiClient.get("/api/v1/assessments/assignment-submissions/list", { params });
  },

  async deleteAssignmentSubmission(submissionId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete(`/api/v1/assessments/assignment-submissions/${submissionId}`);
  },

  /** Instructor: every submission of one assignment (ungraded first) with its criteria, scores and line comments. */
  async getGrading(lessonId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<AssignmentGrading>> {
    return apiClient.get(`/api/v1/assessments/assignments/${lessonId}/grading`, { signal: options?.signal });
  },

  /** Replaces the list; a non-empty list must total 10 (400 CRITERIA_TOTAL_NOT_10). */
  async saveCriteria(lessonId: string, body: SaveCriteriaRequest): Promise<ApiResponse<AssignmentCriterion[]>> {
    return apiClient.put(`/api/v1/assessments/assignments/${lessonId}/criteria`, body);
  },

  /** 409 SUBMISSION_ALREADY_GRADED when expectedVersion is stale (refetch the grading view); 400 GRADE_TOTAL_OUT_OF_RANGE. */
  async gradeSubmission(submissionId: string, body: GradeSubmissionRequest): Promise<ApiResponse<GradingSubmission>> {
    return apiClient.put(`/api/v1/assessments/assignment-submissions/${submissionId}/grade`, body);
  },

  async addLineComment(submissionId: string, body: LineCommentRequest): Promise<ApiResponse<SubmissionLineComment>> {
    return apiClient.post(`/api/v1/assessments/assignment-submissions/${submissionId}/comments`, body);
  },

  /** Only the author may delete. */
  async deleteLineComment(submissionId: string, commentId: string): Promise<void> {
    await apiClient.delete(`/api/v1/assessments/assignment-submissions/${submissionId}/comments/${commentId}`);
  },

  /** Text attachments only (400 ATTACHMENT_NOT_TEXT), up to 512 KB (400 ATTACHMENT_TOO_LARGE). */
  async getAttachmentText(submissionId: string, attachmentId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<AttachmentTextResponse>> {
    return apiClient.get(`/api/v1/assessments/assignment-submissions/${submissionId}/attachments/${attachmentId}/text`, { signal: options?.signal });
  },
};

// ── LearningActivityApi ──────────────────────────────────────────────
export const LearningActivityApi = {
  async recordActivity(body: LearningActivityRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post("/api/v1/learning/activity", body);
  },
};

// ── LearningPathApi ──────────────────────────────────────────────
export const LearningPathApi = {
  async getLearningPaths(): Promise<ApiResponse<LearningPathResponse[]>> {
    return apiClient.get("/api/v1/learning/paths");
  },

  /** Pass the same key when retrying one create, so a lost response does not fail on the one-path rule. */
  async createLearningPath(body: LearningPathRequest, idempotencyKey: string = newIdempotencyKey()): Promise<ApiResponse<LearningPathResponse>> {
    return apiClient.post("/api/v1/learning/paths", body, { headers: idempotencyHeaders(idempotencyKey) });
  },

  /** Edit an active or pending path in place; the response carries the recomputed progress and status. */
  async replaceItems(id: string, body: LearningPathItemsUpdateRequest): Promise<ApiResponse<LearningPathResponse>> {
    return apiClient.put(`/api/v1/learning/paths/${id}/items`, body);
  },

  async getLearningPath(id: string): Promise<ApiResponse<LearningPathResponse>> {
    return apiClient.get(`/api/v1/learning/paths/${id}`);
  },

  async getActiveLearningPath(): Promise<ApiResponse<LearningPathResponse>> {
    return apiClient.get("/api/v1/learning/paths/active");
  },

  async dropActiveLearningPath(): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete("/api/v1/learning/paths/active");
  },
};

// ── StreakApi ──────────────────────────────────────────────
export const StreakApi = {
  async getMyStreak(): Promise<ApiResponse<UserStreakResponse>> {
    return apiClient.get("/api/v1/learning/streaks/me");
  },
  /** Records that a milestone celebration, or the loss of the streak, was shown. */
  async markSeen(body: StreakSeenRequest): Promise<ApiResponse<UserStreakResponse>> {
    return apiClient.put("/api/v1/learning/streaks/me/seen", body);
  },
};

// ── OwlWardrobeApi ──────────────────────────────────────────────
export const OwlWardrobeApi = {
  async getMine(): Promise<ApiResponse<OwlWardrobeResponse>> {
    return apiClient.get("/api/v1/learning/owl/wardrobe");
  },
  /** 400 when an item is unknown, inactive, of another slot or still locked. */
  async equip(outfit: OwlOutfit): Promise<ApiResponse<OwlWardrobeResponse>> {
    return apiClient.put("/api/v1/learning/owl/wardrobe", outfit);
  },
};

// ── LearningEngagementStatisticsApi ──────────────────────────────────────────────
export const LearningEngagementStatisticsApi = {
  async getInstructorCourseEngagement(
    courseId: string,
    params: {
      groupBy?: string;
      startDate?: string;
      endDate?: string;
    }
  ): Promise<ApiResponse<CourseEngagementOverviewResponse>> {
    return apiClient.get(`/api/v1/learning/courses/${courseId}/engagement/overview`, { params });
  },
};

// ── LearningPresignedUrlApi ──────────────────────────────────────────────
export const LearningPresignedUrlApi = {
  async getPresignedUrl(params: { fileName: string; contentType: string }): Promise<ApiResponse<PresignedUrlResponse>> {
    return apiClient.get("/api/v1/learning/upload/presigned-url", { params });
  },
};
