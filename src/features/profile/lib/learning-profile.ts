import type { ContentLanguage, LearnerLevel, LearningGoal, LearningProfileAnswers } from "@/shared/types";

export const GOALS: LearningGoal[] = ["CAREER_START", "SKILL_UP", "CERTIFICATE", "PERSONAL"];
export const LEVELS: LearnerLevel[] = ["BEGINNER", "BASIC", "ADVANCED"];
/** The study plan's own steps (15–120 minutes a day). */
export const MINUTES = [15, 30, 45, 60, 90, 120];
export const LANGUAGES: ContentLanguage[] = ["VI", "EN", "BOTH"];

export const answered = (value: LearningProfileAnswers) =>
  Boolean(value.goal || value.level || value.minutesPerDay || value.contentLanguage);
