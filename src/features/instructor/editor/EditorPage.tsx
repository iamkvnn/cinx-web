import { useParams } from "react-router";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { useTranslation } from "react-i18next";
import { useCourse } from "../course/course-context";
import { useEditorCurriculum, useEditorDraft } from "./editor-data";
import { EditorError, EditorSkeleton } from "./EditorStates";
import { EditorWorkspace } from "./EditorWorkspace";

/** Loads the draft and its curriculum, then renders the workspace; either read failing is the error screen. */
export function EditorPage() {
  const { t } = useTranslation("studio");
  const row = useCourse();
  const { courseId = row.id } = useParams();
  usePageTitle(`${t("editor.title")} · ${row.title}`);
  const draft = useEditorDraft(courseId, row);
  const curriculum = useEditorCurriculum(courseId, draft.data?.published);

  if (draft.isError || curriculum.isError) {
    const status = toApiError(draft.error ?? curriculum.error)?.status;
    return (
      <EditorError
        notFound={status === 404 || status === 403}
        onRetry={() => {
          void draft.refetch();
          void curriculum.refetch();
        }}
      />
    );
  }
  if (!draft.data || !curriculum.data) return <EditorSkeleton />;
  return <EditorWorkspace key={courseId} row={row} draft={draft.data} curriculum={curriculum.data} />;
}
