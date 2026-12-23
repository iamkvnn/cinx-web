import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, Loader, Trash2, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/shared/ui/DropdownMenu";

const ITEM = "px-2 py-1.5 text-xs font-semibold [&_svg]:size-3.5 [&_svg]:text-fg-subtle";

export function MaterialsMenu({ courseId, busy, pick }: { courseId: string; busy: boolean; pick: () => void }) {
  const { t } = useTranslation("assistant");
  const { t: ts } = useTranslation("studio");
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const queryClient = useQueryClient();
  const key = ["assistant", "materials", courseId];
  const materials = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => AssistantApi.materials(courseId, { signal }),
    refetchInterval: (query) => (query.state.data?.items.some((m) => m.status === "PENDING") ? 4000 : false),
  });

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
      <DropdownMenuItem className={ITEM} disabled={busy} onSelect={pick}>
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
