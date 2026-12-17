import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, Loader, Trash2, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { uploadFileWithPresignedUrl } from "@/shared/lib/presigned-upload";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";

const ACCEPT = ".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation";
const MAX_BYTES = 25 * 1024 * 1024;

/** The instructor's files for this course: uploaded through learning, read and indexed by the assistant. */
export function MaterialsPanel({ courseId }: { courseId: string }) {
  const { t } = useTranslation("assistant");
  const { t: ts } = useTranslation("studio");
  const confirm = useConfirmStore((s) => s.confirm);
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = ["assistant", "materials", courseId];
  const materials = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => AssistantApi.materials(courseId, { signal }),
    // poll while a file is still being read
    refetchInterval: (query) => (query.state.data?.items.some((m) => m.status === "PENDING") ? 4000 : false),
  });

  async function upload(file: File) {
    setError(null);
    if (file.size > MAX_BYTES) {
      setError(t("instructor.materials.tooLarge"));
      return;
    }
    setBusy(true);
    try {
      const fileKey = await uploadFileWithPresignedUrl(file, { serviceType: "course" });
      await AssistantApi.registerMaterial(courseId, { fileKey, fileName: file.name, contentType: file.type || "application/octet-stream" });
      await queryClient.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(toApiError(e)?.code === "MATERIAL_UNSUPPORTED" ? t("instructor.materials.unsupported") : t("instructor.failed"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(materialId: string, name: string) {
    const ok = await confirm({ title: ts("materials.deleteTitle", { name }), message: ts("materials.deleteBody"), confirmText: ts("materials.deleteConfirm"), cancelText: ts("common.cancel"), type: "danger" });
    if (!ok) return;
    await AssistantApi.deleteMaterial(courseId, materialId).catch(() => setError(t("instructor.failed")));
    await queryClient.invalidateQueries({ queryKey: key });
  }

  const items = materials.data?.items ?? [];
  return (
    <section aria-label={t("instructor.materials.title")} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <p className="m-0 text-xs font-semibold leading-snug text-fg-muted">{t("instructor.materials.hint")}</p>
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()}
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl text-[13px] font-extrabold shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft disabled:opacity-60">
        {busy ? <Loader aria-hidden className="size-4 animate-spin" /> : <FileUp aria-hidden className="size-4" />}
        {busy ? t("instructor.materials.uploading") : t("instructor.materials.upload")}
      </button>
      {error ? <small role="alert" className="text-xs font-bold text-bad">{error}</small> : null}
      {materials.isPending ? (
        [0, 1].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)
      ) : materials.isError ? (
        <small role="alert" className="text-xs font-bold text-bad">{t("instructor.materials.loadFailed")}</small>
      ) : items.length === 0 ? (
        <small className="text-xs font-semibold text-fg-subtle">{t("instructor.materials.empty")}</small>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {items.map((m) => (
            <li key={m.id} className="flex items-center gap-2.5 rounded-xl bg-surface px-3 py-2.5 shadow-[0_0_0_1px_var(--color-line)]">
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[13px] font-bold">{m.fileName}</b>
                <small className={m.status === "FAILED" ? "text-xs font-semibold text-bad" : "text-xs font-semibold text-fg-subtle"}>
                  {m.status === "READY" ? t("instructor.materials.ready", { count: m.units })
                    : m.status === "PENDING" ? t("instructor.materials.reading")
                    : (<><TriangleAlert aria-hidden className="mr-1 inline size-3" />{m.error ?? t("instructor.failed")}</>)}
                </small>
              </span>
              <button type="button" onClick={() => void remove(m.id, m.fileName)} aria-label={t("instructor.materials.delete", { name: m.fileName })}
                className="grid size-8 place-items-center rounded-[10px] text-fg-muted hover:bg-soft hover:text-bad"><Trash2 aria-hidden className="size-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
