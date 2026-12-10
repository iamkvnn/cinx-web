/** The event dictionary v1 (cinx contracts/analytics/product-events.yaml); props outside it are dropped server-side. */
export type AssistantSurface = "launcher" | "drawer" | "tutor" | "tutor_sheet" | "path_workspace";

export type ProductEvents = {
  recommendation_shown: { recommendationId: string; courseId: string; position: number; rankerVersion?: string };
  recommendation_clicked: { recommendationId: string; courseId: string; position?: number };
  ai_feature_exposed: { surface: AssistantSurface; placement?: string };
  ai_request_started: { surface: AssistantSurface; placement?: string; mode?: string };
  ai_request_completed: { surface: AssistantSurface; turnId?: string; capabilityId?: string; durationMs?: number };
  ai_request_failed: { surface: AssistantSurface; stage: "request" | "stream" | "stopped"; code?: string };
  ai_feedback_submitted: { turnId: string; reason?: string };
  learning_action_completed: {
    action: "lesson_completed" | "quiz_submitted" | "review_answered" | "study_plan_set";
    courseId?: string;
    lessonId?: string;
    correct?: boolean;
  };
  experiment_exposed: { experimentKey: string; variant: string };
};

export type ProductEventName = keyof ProductEvents;

export interface ProductEventPayload {
  eventId: string;
  name: ProductEventName;
  occurredAt: string;
  props: Record<string, unknown>;
}

/** GET /api/v1/reporting/experiments/me: the caller's variant of each running experiment; anything absent is control. */
export interface ExperimentAssignment {
  experimentKey: string;
  variant: string;
}
