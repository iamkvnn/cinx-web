import { apiClient } from "@/shared/api/client";
import type {
  ApiResponse,
  PaginatedApiResponse,
  AdminReportResponse,
  AnswerDto,
  BatchAnswerRequest,
  BatchAnswerResult,
  CourseQnAStatisticsResponse,
  InstructorLessonQuestion,
  InstructorPastAnswer,
  CreateAnswerRequest,
  CreateQnAReportRequest,
  CreateQuestionRequest,
  CreateReportReviewRequest,
  CreateReviewReactionRequest,
  CreateReviewReplyRequest,
  CreateReviewRequest,
  QuestionDto,
  ReviewResponse,
  ReviewStatisticsResponse,
  UpdateAnswerRequest,
  UpdateQuestionRequest,
  UpdateReviewReplyRequest,
  UpdateReviewRequest,
} from "@/shared/types";

// ── ReviewApi ──────────────────────────────────────────────
export const ReviewApi = {
  async updateReview(reviewId: string, body: UpdateReviewRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.put(`/api/v1/community/reviews/${reviewId}`, body);
  },

  async deleteReview(reviewId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete(`/api/v1/community/reviews/${reviewId}`);
  },

  async updateReviewReply(replyId: string, body: UpdateReviewReplyRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.put(`/api/v1/community/reviews/replies/${replyId}`, body);
  },

  async deleteReviewReply(replyId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete(`/api/v1/community/reviews/replies/${replyId}`);
  },

  async getReviewsByCourseId(params: {
    courseId: string;
    page?: number;
    size?: number;
    sort?: string;
    /** Only reviews without a reply; applied only when the caller instructs the course, ignored otherwise. */
    unreplied?: boolean;
  }, options?: { signal?: AbortSignal }): Promise<PaginatedApiResponse<ReviewResponse>> {
    return apiClient.get("/api/v1/community/reviews", { params, auth: "optional", signal: options?.signal });
  },

  async createReview(body: CreateReviewRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post("/api/v1/community/reviews", body);
  },

  async reportReview(reviewId: string, body: CreateReportReviewRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/community/reviews/${reviewId}/report`, body);
  },

  async createReviewReply(reviewId: string, body: CreateReviewReplyRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/community/reviews/${reviewId}/replies`, body);
  },

  async reactReview(reviewId: string, body: CreateReviewReactionRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/community/reviews/${reviewId}/react`, body);
  },
};

// ── CourseQnAApi ──────────────────────────────────────────────
export const CourseQnAApi = {
  async getQuestionById(questionId: string): Promise<ApiResponse<QuestionDto>> {
    return apiClient.get(`/api/v1/community/qna/questions/${questionId}`);
  },

  async updateQuestion(questionId: string, body: UpdateQuestionRequest): Promise<ApiResponse<QuestionDto>> {
    return apiClient.put(`/api/v1/community/qna/questions/${questionId}`, body);
  },

  async deleteQuestion(questionId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete(`/api/v1/community/qna/questions/${questionId}`);
  },

  async updateAnswer(answerId: string, body: UpdateAnswerRequest): Promise<ApiResponse<AnswerDto>> {
    return apiClient.put(`/api/v1/community/qna/answers/${answerId}`, body);
  },

  async deleteAnswer(answerId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete(`/api/v1/community/qna/answers/${answerId}`);
  },

  async getQuestions(params: {
    courseId: string;
    lessonId?: string;
    page?: number;
    size?: number;
    query?: string;
    sort?: string;
    /** Only questions without an instructor answer. */
    unanswered?: boolean;
  }): Promise<PaginatedApiResponse<QuestionDto>> {
    return apiClient.get("/api/v1/community/qna/questions", { params });
  },

  /** Up to five questions of the course that read like `text`: this lesson's first, then answered ones. */
  async getSimilarQuestions(
    params: { courseId: string; lessonId?: string; text: string },
    options?: { signal?: AbortSignal },
  ): Promise<ApiResponse<QuestionDto[]>> {
    return apiClient.get("/api/v1/community/qna/questions/similar", { params, signal: options?.signal });
  },

  /** Instructor: the questions of one lesson, most upvoted first. */
  async getInstructorLessonQuestions(
    lessonId: string,
    params: { unanswered?: boolean },
    options?: { signal?: AbortSignal },
  ): Promise<ApiResponse<InstructorLessonQuestion[]>> {
    return apiClient.get(`/api/v1/community/qna/instructor/lessons/${lessonId}/questions`, { params, signal: options?.signal });
  },

  /** Instructor: my own answers in the lesson, newest first, at most 20 ("Dùng lại câu trả lời cũ"). */
  async getMyLessonAnswers(lessonId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<InstructorPastAnswer[]>> {
    return apiClient.get(`/api/v1/community/qna/instructor/lessons/${lessonId}/my-answers`, { signal: options?.signal });
  },

  /** One instructor answer per question; each asker is notified. All-or-nothing: 404 when any question is missing or not mine. */
  async answerBatch(body: BatchAnswerRequest): Promise<ApiResponse<BatchAnswerResult>> {
    return apiClient.post("/api/v1/community/qna/answers/batch", body);
  },

  async createQuestion(body: CreateQuestionRequest): Promise<ApiResponse<QuestionDto>> {
    return apiClient.post("/api/v1/community/qna/questions", body);
  },

  async upvoteQuestion(questionId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/community/qna/questions/${questionId}/upvote`);
  },

  async reportQuestion(questionId: string, body: CreateQnAReportRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/community/qna/questions/${questionId}/report`, body);
  },

  async createAnswer(body: CreateAnswerRequest): Promise<ApiResponse<AnswerDto>> {
    return apiClient.post("/api/v1/community/qna/answers", body);
  },

  async upvoteAnswer(answerId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/community/qna/answers/${answerId}/upvote`);
  },

  /** The caller's own "this answer helped" mark; one per person, so marking twice is a no-op. */
  async markAnswerHelpful(answerId: string): Promise<ApiResponse<null>> {
    return apiClient.put(`/api/v1/community/qna/answers/${answerId}/helpful`);
  },

  async unmarkAnswerHelpful(answerId: string): Promise<ApiResponse<null>> {
    return apiClient.delete(`/api/v1/community/qna/answers/${answerId}/helpful`);
  },

  async reportAnswer(answerId: string, body: CreateQnAReportRequest): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.post(`/api/v1/community/qna/answers/${answerId}/report`, body);
  },

  async getAnswersForQuestion(
    questionId: string,
    params: {
      page?: number;
      size?: number;
      sort?: string;
    }
  ): Promise<PaginatedApiResponse<AnswerDto>> {
    return apiClient.get(`/api/v1/community/qna/questions/${questionId}/answers`, { params });
  },

  async getReplies(
    answerId: string,
    params: {
      page?: number;
      size?: number;
      sort?: string;
    }
  ): Promise<PaginatedApiResponse<AnswerDto>> {
    return apiClient.get(`/api/v1/community/qna/answers/${answerId}/replies`, { params });
  },
};

// ── SocialStatisticsApi ──────────────────────────────────────────────
export const SocialStatisticsApi = {
  async getReviewStatistics(courseId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<ReviewStatisticsResponse>> {
    return apiClient.get(`/api/v1/community/reviews/statistics/courses/${courseId}`, { auth: "optional", signal: options?.signal });
  },

  async getCourseQnAStatistics(
    courseId: string,
    params: {
      groupBy?: string;
      startDate?: string;
      endDate?: string;
    }
  ): Promise<ApiResponse<CourseQnAStatisticsResponse>> {
    return apiClient.get(`/api/v1/community/qna/statistics/courses/${courseId}`, { params });
  },
};

// ── AdminReportApi ──────────────────────────────────────────────
export const AdminReportApi = {
  async getReports(params: {
    type?: string;
    page?: number;
    size?: number;
    query?: string;
    sort?: string;
  }): Promise<PaginatedApiResponse<AdminReportResponse>> {
    return apiClient.get("/api/v1/community/reports", { params });
  },

  async dismissReport(reportId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete(`/api/v1/community/reports/${reportId}/dismiss`);
  },

  async deleteReportedContent(reportId: string): Promise<ApiResponse<Record<string, unknown>>> {
    return apiClient.delete(`/api/v1/community/reports/${reportId}/content`);
  },
};
