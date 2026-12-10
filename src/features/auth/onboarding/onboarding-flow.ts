import { createContext, useContext, type RefObject } from "react";
import type { DraftErrors, ProfileDraft } from "@/features/profile/lib/profile-data";
import { previewProposal } from "@/shared/config/preview";
import type { LearningProfileAnswers } from "@/shared/types";
import type { OnboardingStep, Topic, useAgreement } from "./onboarding-data";

/** A board frame can open on a later step (`ob-at-2`, `ob-at-3`) or on the finish (`onboarding-done`). */
export function previewStartStep(): OnboardingStep {
  if (previewProposal("onboarding-done")) return 4;
  if (previewProposal("ob-at-3")) return 3;
  if (previewProposal("ob-at-2")) return 2;
  return 1;
}

/** Which goal question a board frame opens on (`ob-q-2` … `ob-q-4`); the first otherwise. */
export function previewStartQuestion() {
  for (const n of [2, 3, 4]) if (previewProposal(`ob-q-${n}`)) return n - 1;
  return 0;
}

/** Everything a concept needs from the page: the state, the handlers and the queries, unchanged from the built flow. */
export interface OnboardingFlow {
  step: OnboardingStep;
  setStep: (step: OnboardingStep) => void;
  draft: ProfileDraft;
  patchDraft: (patch: Partial<ProfileDraft>) => void;
  errors: DraftErrors;
  /** Validates step 1 and moves on when it passes. */
  next: () => void;
  answers: LearningProfileAnswers;
  setAnswers: (answers: LearningProfileAnswers) => void;
  /** Leaves step 2; skipped drops the answers. */
  leaveGoal: (skipped: boolean) => void;
  topics: { data?: Topic[]; isPending: boolean; isError: boolean; refetch: () => void };
  topicIds: string[];
  toggleTopic: (id: string) => void;
  agreement: ReturnType<typeof useAgreement>;
  agreed: boolean;
  setAgreed: (agreed: boolean) => void;
  busy: boolean;
  failed: boolean;
  finish: (withTopics: boolean) => void;
  /** Opens the app from the finish, for the "Bắt đầu học" button. */
  start: () => void;
  signOut: () => void;
}

/** The current step's title, focused when the step changes (kept out of `OnboardingFlow`: a ref is not read during render). */
export const TitleRefContext = createContext<RefObject<HTMLHeadingElement | null> | null>(null);
export const useTitleRef = () => useContext(TitleRefContext) ?? undefined;

/** How many of the chosen topics' courses there are: the figure that shows the choices paying off. */
export function matchCount(topics: Topic[] | undefined, ids: string[]) {
  return (topics ?? []).filter((topic) => ids.includes(topic.id)).reduce((sum, topic) => sum + topic.courseCount, 0);
}

export type QuestionKey = keyof LearningProfileAnswers;

/** The goal step's four questions, one screen each; with the name and the topics, six screens. */
export const QUESTIONS: QuestionKey[] = ["goal", "level", "minutesPerDay", "contentLanguage"];
export const SCREENS = 6;
/** The `learning.*` label key of each question in profile.json. */
export const LABELS: Record<QuestionKey, string> = { goal: "goal", level: "level", minutesPerDay: "minutes", contentLanguage: "language" };
/** Vietnamese names put the given name last. */
export const firstName = (name: string) => name.trim().split(/\s+/).filter(Boolean).pop();
