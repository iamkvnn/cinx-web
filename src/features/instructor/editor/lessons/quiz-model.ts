import { CircleCheck, FilePenLine, ListChecks, Link2, Pencil, ArrowUpDown, type LucideIcon } from "lucide-react";
import type { CreateQuizQuestionRequest, QuizQuestionResponse, UpdateQuizQuestionRequest } from "@/shared/types";
import { newOption } from "./option-draft";
import type { OptionDraft, OptionMode } from "./OptionList";

export type QuestionType = NonNullable<QuizQuestionResponse["questionType"]>;
export type Scoring = NonNullable<QuizQuestionResponse["scoringMethod"]>;

interface QuestionKind {
  type: QuestionType;
  /** the i18n key under `editor.quiz.q.types` */
  key: string;
  icon: LucideIcon;
  /** the answers' shape; null for an essay, which has none */
  mode: OptionMode | null;
  /** the author ticks which answers are right (short answers, orderings and pairs have no wrong one) */
  ticks: boolean;
  /** the author picks a scoring method (the others score all or nothing) */
  scored: boolean;
  /** fewest answers a question needs */
  minOptions: number;
}

/** The six types in the order of the tiles (ew-editor ?quizq); what differs between the types is read from here. */
export const QUESTION_TYPES: QuestionKind[] = [
  { type: "SINGLE_CHOICE", key: "single", icon: CircleCheck, mode: "single", ticks: true, scored: true, minOptions: 2 },
  { type: "MULTI_CHOICE", key: "multi", icon: ListChecks, mode: "multi", ticks: true, scored: true, minOptions: 2 },
  { type: "SHORT_TEXT", key: "short", icon: Pencil, mode: "short", ticks: false, scored: false, minOptions: 1 },
  { type: "MATCHING", key: "matching", icon: Link2, mode: "matching", ticks: false, scored: true, minOptions: 2 },
  { type: "ORDERING", key: "ordering", icon: ArrowUpDown, mode: "ordering", ticks: false, scored: true, minOptions: 2 },
  { type: "ESSAY", key: "essay", icon: FilePenLine, mode: null, ticks: false, scored: false, minOptions: 0 },
];

export const kindOf = (type: QuestionType) => QUESTION_TYPES.find((k) => k.type === type) ?? QUESTION_TYPES[0];

export const SCORINGS: { value: Scoring; key: string }[] = [
  { value: "ALL_OR_NOTHING", key: "allOrNothing" },
  { value: "PARTIAL_CREDIT", key: "partial" },
  { value: "NEGATIVE_MARK", key: "negative" },
];

/** A question as it is edited: the server's fields in a form the inputs can change. */
export interface QuestionDraft {
  key: string;
  /** missing until the question is first saved */
  id?: string;
  type: QuestionType;
  text: string;
  scoring: Scoring;
  options: OptionDraft[];
  /** ESSAY only */
  reference: string;
  /** why the answer is right; learners see it on review */
  explanation: string;
}

let seq = 0;

const startOptions = (type: QuestionType) => (kindOf(type).mode ? [newOption(), newOption()] : []);

export function blankDraft(type: QuestionType = "SINGLE_CHOICE"): QuestionDraft {
  return { key: `q${++seq}`, type, text: "", scoring: "ALL_OR_NOTHING", options: startOptions(type), reference: "", explanation: "" };
}

export function toDraft(q: QuizQuestionResponse): QuestionDraft {
  const type = q.questionType ?? "SINGLE_CHOICE";
  const options = [...(q.options ?? [])];
  // the server keeps no order of its own, so every type is read back by optionOrder
  options.sort((a, b) => (a.optionOrder ?? 0) - (b.optionOrder ?? 0));
  return {
    key: q.id ?? `q${++seq}`,
    id: q.id,
    type,
    text: q.questionText ?? "",
    scoring: q.scoringMethod ?? "ALL_OR_NOTHING",
    options: options.map((o) => newOption({ id: o.id, text: o.optionText ?? "", correct: Boolean(o.isCorrect), match: o.matchText ?? "" })),
    reference: q.referenceAnswer ?? "",
    explanation: q.explanation ?? "",
  };
}

/** Changing the type keeps the text; the answers restart in the shape of the new type. */
export function withType(d: QuestionDraft, type: QuestionType): QuestionDraft {
  if (type === d.type) return d;
  return { ...d, type, options: startOptions(type), scoring: "ALL_OR_NOTHING" };
}

export interface DraftProblems {
  text: boolean;
  options: boolean;
  correct: boolean;
  match: boolean;
}

export function draftProblems(d: QuestionDraft): DraftProblems {
  const { ticks: choice, mode } = kindOf(d.type);
  const needsOptions = mode !== null;
  const ticks = d.options.filter((o) => o.correct).length;
  return {
    text: !d.text.trim(),
    options: needsOptions && (d.options.length === 0 || d.options.some((o) => !o.text.trim())),
    correct: choice && (d.type === "SINGLE_CHOICE" ? ticks !== 1 : ticks === 0),
    match: d.type === "MATCHING" && d.options.some((o) => !o.match.trim()),
  };
}

export const hasProblems = (p: DraftProblems) => p.text || p.options || p.correct || p.match;

function optionsOf(d: QuestionDraft) {
  return d.options.map((o, i) => ({
    ...(o.id ? { id: o.id } : {}),
    optionText: o.text.trim(),
    // short answers, orderings and pairs have no wrong option: every row is part of the answer
    isCorrect: kindOf(d.type).ticks ? o.correct : true,
    optionOrder: i + 1,
    ...(d.type === "MATCHING" ? { matchText: o.match.trim() } : {}),
  }));
}

const scoringOf = (d: QuestionDraft): Scoring => (kindOf(d.type).scored ? d.scoring : "ALL_OR_NOTHING");

export function toCreate(d: QuestionDraft): CreateQuizQuestionRequest {
  const body: CreateQuizQuestionRequest = { questionText: d.text.trim(), questionType: d.type, scoringMethod: scoringOf(d), explanation: d.explanation.trim() || null };
  if (d.type === "ESSAY") return { ...body, referenceAnswer: d.reference.trim() || null };
  return { ...body, options: optionsOf(d).map(({ id: _id, ...o }) => o) };
}

export function toUpdate(d: QuestionDraft): UpdateQuizQuestionRequest {
  // the server replaces the whole question: leaving the explanation out erases it
  const body: UpdateQuizQuestionRequest = { questionText: d.text.trim(), scoringMethod: scoringOf(d), explanation: d.explanation.trim() || null };
  if (d.type === "ESSAY") return { ...body, referenceAnswer: d.reference.trim() || null };
  return { ...body, options: optionsOf(d) };
}
