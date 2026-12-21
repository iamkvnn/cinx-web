import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, Loader, Trash2, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { uploadFileWithPresignedUrl } from "@/shared/lib/presigned-upload";
import { ASSISTANT_MATERIAL_TYPES, hasAllowedFileType } from "@/shared/lib/upload-policy";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/shared/ui/DropdownMenu";

const ACCEPT = ".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation";
const MAX_BYTES = 25 * 1024 * 1024;
const ITEM = "px-2 py-1.5 text-xs font-semibold [&_svg]:size-3.5 [&_svg]:text-fg-subtle";

/**
 * The instructor's own files for a course, inside the composer's "@" menu: upload one, see whether CozX has read it,
 * remove it. CozX reads every ready file of the course when it writes.
 */
export function MaterialsMenu({ courseId }: { courseId: string }) {
  const { t } = useTranslation("assistant");
  const { t: ts } = useTranslation("studio");
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const key = ["assistant", "materials", courseId];
  const materials = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => AssistantApi.materials(courseId, { signal }),
    // poll while a file is still being read
    refetchInterval: (query) => (query.state.data?.items.some((m) => m.status === "PENDING") ? 4000 : false),
  });

  async function upload(file: File) {
    if (!hasAllowedFileType(file.type, ASSISTANT_MATERIAL_TYPES)) {
      addToast(t("instructor.materials.unsupported"), "error");
      if (input.current) input.current.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      addToast(t("instructor.materials.tooLarge"), "error");
      if (input.current) input.current.value = "";
      return;
    }
    setBusy(true);
    try {
      const fileKey = await uploadFileWithPresignedUrl(file, { serviceType: "course" });
      await AssistantApi.registerMaterial(courseId, { fileKey, fileName: file.name, contentType: file.type || "application/octet-stream" });
      await queryClient.invalidateQueries({ queryKey: key });
      addToast(t("instructor.materials.added", { name: file.name }), "success");
    } catch (e) {
      addToast(toApiError(e)?.code === "MATERIAL_UNSUPPORTED" ? t("instructor.materials.unsupported") : t("instructor.failed"), "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(materialId: string, name: string) {
    const ok = await confirm({ title: ts("materials.deleteTitle", { name }), message: ts("materials.deleteBody"), confirmText: ts("materials.deleteConfirm"), cancelText: ts("common.cancel"), type: "danger" });
    if (!ok) return;
    try {
      await AssistantApi.deleteMaterial(courseId, materialId);
      await queryClient.invalidateQueries({ queryKey: key });
    } catch {
      addToast(t("instructor.failed"), "error");
    }
  }

  const items = materials.data?.items ?? [];
  return (
    <>
      <DropdownMenuSeparator />
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
      <DropdownMenuItem className={ITEM} disabled={busy} onSelect={() => input.current?.click()}>
        {busy ? <Loader aria-hidden className="animate-spin" /> : <FileUp aria-hidden />}
        {busy ? t("instructor.materials.uploading") : t("instructor.materials.upload")}
      </DropdownMenuItem>
      {items.map((m) => (
        <div key={m.id} className="flex items-center gap-2 px-2 py-1 text-xs">
          <span className="min-w-0 flex-1">
            <b className="block truncate font-semibold">{m.fileName}</b>
            <small className={m.status === "FAILED" ? "font-semibold text-bad" : "text-fg-subtle"}>
              {m.status === "READY" ? t("instructor.materials.ready", { count: m.units })
                : m.status === "PENDING" ? t("instructor.materials.reading")
                : (<><TriangleAlert aria-hidden className="mr-1 inline size-3" />{m.error ?? t("instructor.failed")}</>)}
            </small>
          </span>
          <button type="button" onClick={() => void remove(m.id, m.fileName)} aria-label={t("instructor.materials.delete", { name: m.fileName })} className="grid size-7 shrink-0 place-items-center rounded-md text-fg-muted hover:bg-soft hover:text-bad"><Trash2 aria-hidden className="size-3.5" /></button>
        </div>
      ))}
    </>
  );
}
