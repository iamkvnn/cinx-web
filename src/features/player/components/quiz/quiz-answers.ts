import type { QuizSessionQuestionResponse, QuizSessionResponse } from "@/shared/types/learning";

// Answer encoding as the backend expects it (unchanged from the old LearningQuizLesson).
export type MatchingAnswer = Array<{ optionId: string; matchText: string }>;
export type QuizAnswer = string | string[] | MatchingAnswer;

export const PASS_SCORE = 5;
export const SUBMITTED: QuizSessionResponse["status"][] = ["SUBMITTED", "GRADED", "PENDING_GRADE"];

export const questionKey = (q: QuizSessionQuestionResponse) => q.questionId || q.id || "";

function shuffle<T>(items: T[]) {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function defaultAnswer(q: QuizSessionQuestionResponse): QuizAnswer {
  if (q.questionType === "ORDERING") return shuffle((q.options ?? []).map((o) => o.id || o.optionText || "").filter(Boolean));
  if (q.questionType === "MULTI_CHOICE" || q.questionType === "MATCHING") return [];
  return "";
}

export function encodeAnswer(q: QuizSessionQuestionResponse, answer: QuizAnswer) {
  if (q.questionType === "MATCHING" || q.questionType === "ORDERING" || q.questionType === "MULTI_CHOICE") {
    return JSON.stringify(Array.isArray(answer) ? answer : []);
  }
  return JSON.stringify([String(answer || "")]);
}

export function decodeAnswer(q: QuizSessionQuestionResponse, raw?: string): QuizAnswer {
  if (!raw) return defaultAnswer(q);
  try {
    const parsed = JSON.parse(raw);
    if (q.questionType === "MATCHING") return Array.isArray(parsed) ? parsed : [];
    if (q.questionType === "ORDERING" || q.questionType === "MULTI_CHOICE") return Array.isArray(parsed) ? parsed.map(String) : [];
    return Array.isArray(parsed) ? String(parsed[0] || "") : raw;
  } catch {
    return raw;
  }
}

export function isAnswered(answer: QuizAnswer | undefined) {
  if (answer === undefined) return false;
  return Array.isArray(answer) ? answer.length > 0 : String(answer).trim().length > 0;
}

/** Server times come without a zone; they are UTC. */
export function utcMillis(value?: string) {
  if (!value) return 0;
  return new Date(value.endsWith("Z") || value.includes("+") || /-\d{2}:\d{2}$/.test(value) ? value : `${value}Z`).getTime();
}
