import { useQueries } from "@tanstack/react-query";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import type { LearningPathProposalResponse, LessonResponse, ProposalItem } from "@/shared/types";

export interface CurriculumLesson {
  lessonId: string;
  title: string;
  type: LessonResponse["lessonType"] | null;
  minutes: number;
}

/** Minutes a lesson takes, as the week plan estimates them (StudyPlanScheduler.estimateMinutes). */
export function lessonMinutes(lesson: Pick<LessonResponse, "lessonType" | "videoDurationSeconds">) {
  if (lesson.lessonType === "VIDEO" && lesson.videoDurationSeconds && lesson.videoDurationSeconds > 0) return Math.max(1, Math.ceil(lesson.videoDurationSeconds / 60));
  if (lesson.lessonType === "ARTICLE") return 8;
  if (lesson.lessonType === "ASSIGNMENT") return 30;
  if (lesson.lessonType === "LAB") return 20;
  return 10;
}

/** One course's readable curriculum, flattened in course order; shared by useCurricula and fetchQuery callers. */
export function curriculumQuery(id: string) {
  return {
    queryKey: ["course", "curriculum", id],
    queryFn: async (): Promise<CurriculumLesson[]> => {
      const sections = (await CourseApi.getReadableCurriculum(id)).data?.sections ?? [];
      return [...sections]
        .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
        .flatMap((section) => [...(section.lessons ?? [])].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)))
        .filter((lesson) => lesson.id)
        .map((lesson) => ({ lessonId: lesson.id!, title: lesson.title ?? "", type: lesson.lessonType ?? null, minutes: lessonMinutes(lesson) }));
    },
    staleTime: 10 * 60_000,
  };
}

/** The readable curriculum of each course, flattened in course order; one cached query per course. */
export function useCurricula(courseIds: string[]) {
  const ids = [...new Set(courseIds)];
  const results = useQueries({ queries: ids.map((id) => curriculumQuery(id)) });
  const byCourse = new Map<string, CurriculumLesson[]>();
  ids.forEach((id, i) => {
    if (results[i]?.data) byCourse.set(id, results[i].data!);
  });
  return byCourse;
}

export interface DraftStage {
  courseId: string;
  courseTitle: string;
  /** index of the stage's first item in the proposal */
  start: number;
  items: (ProposalItem & { minutes: number; type: CurriculumLesson["type"] })[];
}

export interface DraftPhase {
  name: string;
  /** index of the phase's first item in the proposal */
  start: number;
  items: (ProposalItem & { minutes: number; type: CurriculumLesson["type"] })[];
}

/** The draft's named phases (runs of the same `phase`); null when a lesson has none. */
export function draftPhases(proposal: LearningPathProposalResponse | null, curricula: Map<string, CurriculumLesson[]>): DraftPhase[] | null {
  const items = [...((proposal?.items ?? []) as (ProposalItem & { phase?: string | null })[])].sort((a, b) => a.orderIndex - b.orderIndex);
  if (!items.length || items.some((i) => !i.phase)) return null;
  const phases: DraftPhase[] = [];
  items.forEach((item, index) => {
    let phase = phases[phases.length - 1];
    if (!phase || phase.name !== item.phase) {
      phase = { name: item.phase!, start: index, items: [] };
      phases.push(phase);
    }
    const lesson = curricula.get(item.courseId)?.find((l) => l.lessonId === item.lessonId);
    phase.items.push({ ...item, minutes: lesson?.minutes ?? 10, type: lesson?.type ?? null });
  });
  return phases;
}

/** Stages of a draft: runs of consecutive lessons of one course, each lesson with its minutes. */
export function draftStages(proposal: LearningPathProposalResponse | null, curricula: Map<string, CurriculumLesson[]>): DraftStage[] {
  const stages: DraftStage[] = [];
  const items = [...(proposal?.items ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
  items.forEach((item, index) => {
    let stage = stages[stages.length - 1];
    if (!stage || stage.courseId !== item.courseId) {
      stage = { courseId: item.courseId, courseTitle: item.courseTitle, start: index, items: [] };
      stages.push(stage);
    }
    const lesson = curricula.get(item.courseId)?.find((l) => l.lessonId === item.lessonId);
    stage.items.push({ ...item, minutes: lesson?.minutes ?? 10, type: lesson?.type ?? null });
  });
  return stages;
}
