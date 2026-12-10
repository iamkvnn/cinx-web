import { PlayerPage } from "@/features/player/pages/PlayerPage";

/** /learning/:courseId?lessonId= — signed-in only (RequireSession); the player itself is features/player. */
export function LearningRoute() {
  return <PlayerPage />;
}
