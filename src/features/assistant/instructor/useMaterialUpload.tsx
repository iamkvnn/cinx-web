import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { uploadFileWithPresignedUrl } from "@/shared/lib/presigned-upload";
import { ASSISTANT_MATERIAL_TYPES, hasAllowedFileType } from "@/shared/lib/upload-policy";
import { useToastStore } from "@/shared/stores/toast-store";

const ACCEPT = ".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation";
const MAX_BYTES = 25 * 1024 * 1024;

// Keep the picker in the composer. Radix unmounts the menu before the file dialog returns.
export function useMaterialUpload(courseId?: string) {
  const { t } = useTranslation("assistant");
  const addToast = useToastStore((s) => s.addToast);
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    if (!courseId || busy) return;
    if (!hasAllowedFileType(file.type, ASSISTANT_MATERIAL_TYPES)) {
      addToast(t("instructor.materials.unsupported"), "error");
      return;
    }
    if (file.size > MAX_BYTES) {
      addToast(t("instructor.materials.tooLarge"), "error");
      return;
    }
    setBusy(true);
    try {
      const fileKey = await uploadFileWithPresignedUrl(file, { serviceType: "course" });
      await AssistantApi.registerMaterial(courseId, { fileKey, fileName: file.name, contentType: file.type || "application/octet-stream" });
      await queryClient.invalidateQueries({ queryKey: ["assistant", "materials", courseId] });
      addToast(t("instructor.materials.added", { name: file.name }), "success");
    } catch (e) {
      addToast(toApiError(e)?.code === "MATERIAL_UNSUPPORTED" ? t("instructor.materials.unsupported") : t("instructor.failed"), "error");
    } finally {
      setBusy(false);
    }
  }

  return {
    busy,
    pick: () => input.current?.click(),
    picker: courseId ? (
      <input key={courseId} ref={input} type="file" accept={ACCEPT} hidden disabled={busy} onChange={(e) => {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = "";
        if (file) void upload(file);
      }} />
    ) : null,
  };
}
