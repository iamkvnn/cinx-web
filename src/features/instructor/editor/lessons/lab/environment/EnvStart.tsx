import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { LabEnvironmentAuthoringApi } from "@/shared/api/endpoints/lab-api";
import type { LabEnvironmentId } from "@/shared/types/lab-environment";
import { btn } from "../../../../ui/classes";
import { StudioDialog } from "../../../../ui/StudioDialog";
import { useEditor } from "../../../editor-context";
import { labKindKey } from "../lab-model";
import { ImageCards } from "./Images";
import { labEnvKeys } from "./use-lab-env-studio";

/**
 * A new environment lab: the workspace opens on the image picker. Picking an image creates the lab
 * (`POST …/lab` `{kind, imageId}`); the server adds a first task and a starter setup script, and the editor takes over.
 */
export function EnvStart({ lessonId, lessonTitle, onClose }: { lessonId: string; lessonTitle: string; onClose: () => void }) {
  const { t } = useTranslation("studio");
  const { courseId, locked, toasts } = useEditor();
  const qc = useQueryClient();
  const images = useQuery({ queryKey: labEnvKeys.catalog, queryFn: async () => (await LabEnvironmentAuthoringApi.catalog()).data ?? null, staleTime: Infinity, select: (c) => c?.images ?? [] });
  const [picked, setPicked] = useState<LabEnvironmentId | null>(null);
  const create = useMutation({
    mutationFn: async (imageId: LabEnvironmentId) => {
      const res = (await LabEnvironmentAuthoringApi.create(courseId, lessonId, { kind: "ENVIRONMENT", imageId })).data;
      if (!res) throw new Error("Empty lab response");
      return res;
    },
    onSuccess: (res) => {
      qc.setQueryData(labEnvKeys.lab(courseId, lessonId), res);
      qc.setQueryData(labEnvKeys.check(courseId, lessonId), res.validation);
      qc.setQueryData(labKindKey(courseId, lessonId), "ENVIRONMENT");
    },
    onError: () => { setPicked(null); toasts.push({ text: t("editor.labEnv.kind.createFailed"), tone: "error" }); },
  });
  return (
    <StudioDialog
      title={t("editor.lab.workspace.title")}
      subtitle={lessonTitle}
      closeLabel={t("editor.lab.common.close")}
      onClose={onClose}
      initialFocus="[data-image]"
      className="flex h-dvh w-7xl flex-col overflow-hidden 2xl:w-400"
      footer={<button type="button" onClick={onClose} className={btn("ghost")}>{t("editor.lab.common.close")}</button>}
    >
      <div className="min-h-0 flex-1 overflow-y-auto bg-canvas scrollbar-thin" aria-busy={create.isPending || undefined}>
        <div className="mx-auto grid max-w-6xl gap-5 p-6 max-sm:p-4">
          <header className="grid gap-1">
            <h3 className="m-0 text-xl font-bold">{t("editor.labEnv.image.pickTitle")}</h3>
            <p className="m-0 max-w-3xl text-sm text-fg-muted">{t("editor.labEnv.image.pickLead")}</p>
          </header>
          <ImageCards images={images.data ?? []} loading={images.isPending} mode="pick" disabled={locked || create.isPending} onPick={(id) => { setPicked(id); create.mutate(id); }} className="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" />
          {picked ? <p role="status" className="m-0 text-sm text-fg-muted">{t("editor.labEnv.kind.creating")}</p> : null}
        </div>
      </div>
    </StudioDialog>
  );
}
