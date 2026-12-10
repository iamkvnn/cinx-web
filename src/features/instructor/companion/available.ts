import { selectCanUseInstructorAssistant, useAuthStore } from "@/features/auth";

/** The column shows for an instructor whose plan has CozX for instructors (the dock's own gate); otherwise the readiness rail stays. */
export function useCompanionAvailable(): boolean {
  return useAuthStore((s) => s.status === "authenticated" && selectCanUseInstructorAssistant(s));
}
