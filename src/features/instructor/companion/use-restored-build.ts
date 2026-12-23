import { useEffect } from "react";
import { useAiBuilds } from "../lesson-ai/queries";
import { useCompanion } from "./store";

/**
 * A video started from the panel's foot has no chat turn to hang its card on: after a reload, the card is redrawn from
 * the build the server is still running.
 */
export function useRestoredBuild(courseId: string | undefined, lessonId: string | undefined, sessionId: unknown) {
  const builds = useAiBuilds(courseId ?? "", lessonId ?? "", Boolean(courseId && lessonId));
  const running = builds.data?.builds.find((b) => b.kind === "VIDEO" && !b.chatTurnId && (b.status === "QUEUED" || b.status === "RUNNING"));
  const shown = useCompanion((s) => s.permit !== null);
  useEffect(() => {
    if (!courseId || !lessonId || !running?.draftId || shown) return;
    useCompanion.setState({ permit: {
      id: Date.now(), courseId, lessonId, draftId: running.draftId, buildId: running.id,
      seconds: running.estimatedSeconds ?? 0, voice: running.voice ?? "", restored: true,
    } });
  }, [courseId, lessonId, sessionId, running, shown]);
}
