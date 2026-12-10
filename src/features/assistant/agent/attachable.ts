import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LearningPathApi } from "@/shared/api/endpoints/learning-api";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import type { AssistantContextRef } from "@/shared/types";
import type { AgentPageInfo } from "./store";

const FRESH = 5 * 60_000;

/**
 * What "@" offers: the learner's latest lesson, active path and weekly plan, besides whatever the page adds; an item
 * the page itself already carries is left out. Instructors attach nothing yet.
 */
export function useAttachable(page: AgentPageInfo, enabled: boolean): AssistantContextRef[] {
  const { t } = useTranslation("assistant");
  const path = useQuery({
    queryKey: ["assistant", "attachable", "path"],
    queryFn: async () => (await LearningPathApi.getActiveLearningPath()).data ?? null,
    enabled, retry: false, staleTime: FRESH,
  });
  const plan = useQuery({
    queryKey: ["assistant", "attachable", "plan"],
    queryFn: async () => (await StudyPlanApi.get()).data ?? null,
    enabled, retry: false, staleTime: FRESH,
  });
  const last = useQuery({
    queryKey: ["assistant", "attachable", "last"],
    queryFn: async () => (await StudyPlanApi.lastActivity()).data ?? null,
    enabled, retry: false, staleTime: FRESH,
  });
  if (!enabled) return page.attachable;
  const here = page.context();
  const items = [...page.attachable];
  if (last.data && last.data.lessonId !== here.lessonId) {
    items.push({ kind: "lesson", id: last.data.lessonId, label: last.data.lessonTitle ?? last.data.courseTitle ?? t("agent.attachLesson") });
  }
  if (path.data?.id && path.data.id !== here.learningPathId) {
    items.push({ kind: "learning_path", id: path.data.id, label: path.data.title ?? t("agent.attachPath") });
  }
  if (plan.data) items.push({ kind: "study_plan", id: "current", label: t("agent.attachPlan") });
  return items;
}
