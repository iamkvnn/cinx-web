import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { AiLessonBuild } from "@/shared/api/endpoints/ai-build-api";
import { useCompanionCourse } from "./use-course";
import { studioKeys } from "../lib/studio-keys";
import { useBuildActions } from "../lesson-ai/queries";

/**
 * Attaches a finished build to the lesson, with the instructor's own token (the agent never does). What it attached
 * replaces whatever the lesson held; the editor's media, curriculum and readiness are read again afterwards.
 */
export function useAttachBuild(courseId: string, lessonId: string) {
  const { refreshCurriculum, refreshReadiness } = useCompanionCourse(courseId);
  const queryClient = useQueryClient();
  const actions = useBuildActions(courseId, lessonId);
  const [state, setState] = useState<"idle" | "running" | "failed">("idle");
  const attach = async (build: AiLessonBuild) => {
    setState("running");
    try {
      await actions.attach.mutateAsync({ buildId: build.id, replace: true });
      await Promise.all([queryClient.invalidateQueries({ queryKey: studioKeys.editor(courseId) }), refreshCurriculum()]);
      refreshReadiness();
      setState("idle");
      return true;
    } catch {
      setState("failed");
      return false;
    }
  };
  return { attach, state };
}
