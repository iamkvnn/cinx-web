import { ChartNoAxesColumn, Inbox, ListChecks, Pencil, Settings, UserRoundPlus, Users, type LucideIcon } from "lucide-react";
import type { CoursePage } from "./course-context";

export type CourseCounts = { waiting?: number; overdue?: number; learners?: number; team?: number };

export interface CourseMenuItem {
  key: CoursePage;
  icon: LucideIcon;
  label: string;
  count?: number;
  hot?: boolean;
}

/** The course's pages for this role, with a null where the menu draws a rule (shared with the phone bar). */
export function courseMenuItems(t: (key: string) => string, editor: boolean, counts: CourseCounts = {}): (CourseMenuItem | null)[] {
  return editor
    ? [
        { key: "overview", icon: ChartNoAxesColumn, label: t("course.menu.overview") },
        { key: "edit", icon: Pencil, label: t("course.menu.editContent") },
      ]
    : [
        { key: "overview", icon: ChartNoAxesColumn, label: t("course.menu.overview") },
        { key: "edit", icon: Pencil, label: t("course.menu.edit") },
        { key: "work", icon: Inbox, label: t("course.menu.work"), count: counts.waiting, hot: true },
        { key: "learners", icon: Users, label: t("course.menu.learners"), count: counts.learners },
        { key: "quizzes", icon: ListChecks, label: t("course.menu.quizzes") },
        { key: "team", icon: UserRoundPlus, label: t("course.menu.team"), count: counts.team },
        null,
        { key: "settings", icon: Settings, label: t("course.menu.settings") },
      ];
}
