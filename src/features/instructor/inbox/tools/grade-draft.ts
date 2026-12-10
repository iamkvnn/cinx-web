import type { AssignmentCriterion, GradeSubmissionRequest, GradingSubmission, GradingSuggestion } from "@/shared/types";
import { clamp } from "../../lib/studio-format";

export type GradeMode = "criteria" | "quick";

/** The local, unsaved grade of one submission. */
export interface GradeDraft {
  mode: GradeMode;
  /** criterionId → points */
  scores: Record<string, number>;
  adjustments: { points: number; reason: string }[];
  /** null in Chấm nhanh until a score is picked */
  total: number | null;
  /** the instructor typed the total: it no longer follows the sum ("gõ để sửa") */
  totalTouched: boolean;
  feedback: string;
  /** the sheet was filled from the assistant's suggestion; sent as aiAssisted so the learner is told */
  aiAssisted?: boolean;
  /** criterionId → the assistant's reason, shown under the criterion while the instructor checks it */
  aiReasons?: Record<string, string>;
}

export function autoTotal(scores: Record<string, number>, adjustments: { points: number }[]) {
  const sum = Object.values(scores).reduce((a, b) => a + b, 0) + adjustments.reduce((a, b) => a + b.points, 0);
  return clamp(Math.round(sum * 10) / 10, 0, 10);
}

/** The draft a submission opens with: its stored grade, or an empty sheet (Chấm nhanh when the assignment has no criteria). */
export function initialDraft(submission: GradingSubmission, criteria: AssignmentCriterion[]): GradeDraft {
  const scores = Object.fromEntries(criteria.map((c) => [c.id, submission.criterionScores.find((s) => s.criterionId === c.id)?.points ?? 0]));
  const adjustments = submission.adjustments.map((a) => ({ points: a.points, reason: a.reason }));
  const auto = autoTotal(scores, adjustments);
  const hasCriteria = criteria.length > 0;
  const total = submission.score ?? (hasCriteria ? auto : null);
  return {
    mode: hasCriteria ? "criteria" : "quick",
    scores,
    adjustments,
    total,
    totalTouched: hasCriteria && submission.score !== null && submission.score !== auto,
    feedback: submission.feedback ?? "",
  };
}

/** Keeps the total on the sum unless the instructor typed it. */
export function withAutoTotal(draft: GradeDraft): GradeDraft {
  return draft.mode === "criteria" && !draft.totalTouched ? { ...draft, total: autoTotal(draft.scores, draft.adjustments) } : draft;
}

/** The PUT …/grade body: every criterion is covered when criteria exist (Chấm nhanh sends its number as the override). */
export function toGradeRequest(draft: GradeDraft, criteria: AssignmentCriterion[], version: number): GradeSubmissionRequest {
  const adjustments = draft.mode === "criteria" ? draft.adjustments.filter((a) => a.points !== 0).map((a) => ({ points: a.points, reason: a.reason.trim() })) : [];
  return {
    criterionScores: criteria.map((c) => ({ criterionId: c.id, points: draft.scores[c.id] ?? 0 })),
    adjustments,
    total: clamp(draft.total ?? 0, 0, 10),
    feedback: draft.feedback.trim() || null,
    expectedVersion: version,
    aiAssisted: Boolean(draft.aiAssisted),
  };
}

/** The suggestion as a criteria draft: points clamped to each maximum, the total back on the sum, adjustments kept. */
export function withSuggestion(draft: GradeDraft, criteria: AssignmentCriterion[], suggestion: GradingSuggestion): GradeDraft {
  const given = new Map(suggestion.criterionScores.map((s) => [s.criterionId, s]));
  const scores = Object.fromEntries(criteria.map((c) => [c.id, clamp(given.get(c.id)?.points ?? 0, 0, c.maxPoints)]));
  const aiReasons = Object.fromEntries(criteria.flatMap((c) => (given.get(c.id)?.reason ? [[c.id, given.get(c.id)!.reason]] : [])));
  return {
    ...draft,
    mode: "criteria",
    scores,
    total: autoTotal(scores, draft.adjustments),
    totalTouched: false,
    feedback: suggestion.feedback,
    aiAssisted: true,
    aiReasons,
  };
}

/** A bonus/penalty without a reason cannot be saved (reason 1–255). */
export function missingReason(draft: GradeDraft) {
  return draft.mode === "criteria" && draft.adjustments.some((a) => a.points !== 0 && !a.reason.trim());
}
