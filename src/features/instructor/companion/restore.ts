import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LessonDraftApi } from "@/shared/api/endpoints/lesson-draft-api";
import { toApiError } from "@/shared/api/errors";
import { useToastStore } from "@/shared/stores/toast-store";

/** Writes a version of a draft back as a new one (undo and redo of a change); false and a toast when it could not. */
export function useRestoreDraft() {
  const { t } = useTranslation("studio");
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  return async (draftId: string, revision: number) => {
    try {
      const current = await LessonDraftApi.get(draftId);
      await LessonDraftApi.restore(draftId, revision, current.version);
      void queryClient.invalidateQueries({ queryKey: ["lesson-ai"] });
      return true;
    } catch (error) {
      addToast(t(toApiError(error)?.status === 409 ? "companion.restoreConflict" : "companion.restoreFailed"), "error");
      return false;
    }
  };
}
