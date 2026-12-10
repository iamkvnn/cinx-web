import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LabProjectAuthoringApi } from "@/shared/api/endpoints/lab-api";
import type { LabStackId } from "@/shared/types/lab-project";
import { btn } from "../../../../ui/classes";
import { StudioDialog } from "../../../../ui/StudioDialog";
import { useEditor } from "../../../editor-context";
import { StackPicker } from "./Stacks";
import { labProjectKeys } from "./use-lab-project-studio";
import { labKindKey } from "../lab-model";

/**
 * A new project lab: the workspace opens on the stack picker. Picking a stack creates the lab (`POST …/lab`
 * `{kind, stackId}`); the server seeds the template tree and the editor takes over with the answer.
 */
export function ProjectStart({ lessonId, lessonTitle, onClose }: { lessonId: string; lessonTitle: string; onClose: () => void }) {
  const { t } = useTranslation("studio");
  const { courseId, locked, toasts } = useEditor();
  const qc = useQueryClient();
  const stacks = useQuery({ queryKey: labProjectKeys.stacks, queryFn: async () => (await LabProjectAuthoringApi.stacks()).data ?? [], staleTime: Infinity });
  const [picked, setPicked] = useState<LabStackId | null>(null);
  const create = useMutation({
    mutationFn: async (stackId: LabStackId) => {
      const res = (await LabProjectAuthoringApi.create(courseId, lessonId, { kind: "PROJECT", stackId })).data;
      if (!res) throw new Error("Empty lab response");
      return res;
    },
    onSuccess: (res) => {
      qc.setQueryData(labProjectKeys.lab(courseId, lessonId), res);
      qc.setQueryData(labProjectKeys.check(courseId, lessonId), res.validation);
      qc.setQueryData(labKindKey(courseId, lessonId), "PROJECT");
    },
    onError: () => { setPicked(null); toasts.push({ text: t("editor.labProject.kind.createFailed"), tone: "error" }); },
  });
  return (
    <StudioDialog
      title={t("editor.lab.workspace.title")}
      subtitle={lessonTitle}
      closeLabel={t("editor.lab.common.close")}
      onClose={onClose}
      initialFocus="[data-stack]"
      className="flex h-dvh w-7xl flex-col overflow-hidden 2xl:w-400"
      footer={<button type="button" onClick={onClose} className={btn("ghost")}>{t("editor.lab.common.close")}</button>}
    >
      <div className="min-h-0 flex-1 overflow-y-auto bg-canvas scrollbar-thin" aria-busy={create.isPending || undefined}>
        <StackPicker stacks={stacks.data ?? []} loading={stacks.isPending} disabled={locked || create.isPending} onPick={(id) => { setPicked(id); create.mutate(id); }} />
        {picked ? <p role="status" className="mx-auto m-0 max-w-6xl px-6 pb-6 text-sm text-fg-muted max-sm:px-4">{t("editor.labProject.kind.creating")}</p> : null}
      </div>
    </StudioDialog>
  );
}
