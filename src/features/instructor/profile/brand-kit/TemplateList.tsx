import { useRef, useState } from "react";
import { CircleAlert, FileUp, LayoutTemplate, LoaderCircle, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "@/features/instructor/editor/ui/Tip";
import { SceneView } from "@/features/instructor/lesson-ai/SceneView";
import type { LessonStyle } from "@/features/instructor/lesson-ai/style/spec";
import { ConfirmDialog } from "@/features/instructor/ui/ConfirmDialog";
import { btn } from "@/features/instructor/ui/classes";
import type { BrandKit, BrandTemplate } from "@/shared/api/endpoints/brand-kit-api";
import { toApiError } from "@/shared/api/errors";
import { previewProposal } from "@/shared/config/preview";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { Badge } from "@/shared/ui/Badge";
import { TEMPLATE_MAX_BYTES, templateType } from "./logo";
import { MappingDialog } from "./MappingDialog";
import { fontsText, MAX_TEMPLATES, sampleScenes, styleTemplate, warningText } from "./model";
import { useBrandKitActions } from "./queries";

const TONE = { READING: "neutral", NEEDS_REVIEW: "brand", READY: "ok", FAILED: "warn" } as const;

/** UC-AIS-02: up to three PowerPoint templates, each read, then reviewed (the mapping), then ready; a failed one says why. */
export function TemplateList({ kit, style }: { kit: BrandKit; style: LessonStyle }) {
  const { t } = useTranslation("studio");
  const addToast = useToastStore((s) => s.addToast);
  const actions = useBrandKitActions();
  const file = useRef<HTMLInputElement>(null);
  const [reviewing, setReviewing] = useState<string | null>(() => (previewProposal("bk-review") ? kit.templates.find((item) => item.status === "NEEDS_REVIEW")?.id ?? null : null));
  const [deleting, setDeleting] = useState<BrandTemplate | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const full = kit.templates.length >= MAX_TEMPLATES;
  const review = kit.templates.find((item) => item.id === reviewing);

  async function add(chosen: File) {
    if (!templateType(chosen)) return addToast(t("brandKit.templates.errorType"), "error");
    if (chosen.size > TEMPLATE_MAX_BYTES) return addToast(t("brandKit.templates.errorSize"), "error");
    setUploading(chosen.name);
    try {
      await actions.addTemplate.mutateAsync(chosen);
    } catch (error) {
      addToast(toApiError(error)?.status === 409 ? t("brandKit.templates.errorFull") : t("brandKit.templates.errorUpload"), "error");
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-fg">{t("brandKit.templates.title")}<Badge tone="neutral" size="sm">{kit.templates.length}/{MAX_TEMPLATES}</Badge></h3>
          <p className="m-0 mt-0.5 text-sm leading-normal text-fg-muted">{t("brandKit.templates.text")}</p>
        </div>
        <input ref={file} type="file" accept=".pptx,.potx" className="sr-only" tabIndex={-1} aria-label={t("brandKit.templates.add")}
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            event.target.value = "";
            if (chosen) void add(chosen);
          }} />
        <button type="button" disabled={full || !!uploading} onClick={() => file.current?.click()} className={btn("ghost", "md", "max-sm:px-2.5")}>
          <FileUp aria-hidden /><span className="max-sm:sr-only">{t("brandKit.templates.add")}</span>
        </button>
      </div>
      {full ? <p className="m-0 text-xs font-medium text-fg-muted">{t("brandKit.templates.full")}</p> : null}

      {kit.templates.length || uploading ? (
        <ul className="m-0 grid list-none divide-y divide-line overflow-hidden rounded-lg bg-soft/60 p-0 [--divide-end:1rem]">
          {kit.templates.map((template) => <TemplateRow key={template.id} template={template} style={style} assets={kit.assets} onReview={() => setReviewing(template.id)} onDelete={() => setDeleting(template)} />)}
          {uploading ? (
            <li className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-fg-muted">
              <LoaderCircle aria-hidden className="size-4 animate-spin text-brand" />{t("brandKit.templates.uploading", { name: uploading })}
            </li>
          ) : null}
        </ul>
      ) : (
        <div className="flex items-center gap-3 rounded-lg bg-soft/60 px-4 py-4 text-sm text-fg-muted">
          <LayoutTemplate aria-hidden className="size-5 shrink-0 text-fg-subtle" />{t("brandKit.templates.empty")}
        </div>
      )}

      {review ? (
        <MappingDialog
          template={review}
          style={style}
          assets={kit.assets}
          saving={actions.saveMapping.isPending}
          onClose={() => setReviewing(null)}
          onSave={(mapping) => actions.saveMapping.mutate({ id: review.id, mapping }, {
            onSuccess: () => {
              setReviewing(null);
              addToast(t("brandKit.mapping.saved"), "success");
            },
            onError: () => addToast(t("brandKit.mapping.saveFailed"), "error"),
          })}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          title={t("brandKit.templates.deleteTitle", { name: deleting.name })}
          confirmLabel={t("brandKit.templates.deleteConfirm")}
          tone="badSolid"
          onConfirm={async () => {
            try {
              await actions.removeTemplate.mutateAsync(deleting.id);
            } catch (error) {
              addToast(t("brandKit.templates.deleteFailed"), "error");
              throw error;
            }
          }}
          onClose={() => setDeleting(null)}
        >
          {t("brandKit.templates.deleteText")}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

function TemplateRow({ template, style, assets, onReview, onDelete }: { template: BrandTemplate; style: LessonStyle; assets: Record<string, string>; onReview: () => void; onDelete: () => void }) {
  const { t } = useTranslation("studio");
  const drawn = styleTemplate(template);
  const notes = [warningText(t, template.warnings), fontsText(t, template.replacedFonts)].filter(Boolean);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-surface px-4 py-3">
      <div className={cn("w-24 shrink-0 overflow-hidden rounded-sm bg-soft ring-1 ring-line", !drawn && "grid aspect-video place-items-center")}>
        {drawn ? <SceneView scene={sampleScenes(t).title} style={{ ...style, template: drawn }} assets={assets} still /> : template.status === "READING" ? <LoaderCircle aria-hidden className="size-4 animate-spin text-fg-subtle" /> : <CircleAlert aria-hidden className="size-4 text-fg-subtle" />}
      </div>
      <div className="grid min-w-0 flex-1 basis-48 gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold text-fg" title={template.name}>{template.name}</span>
          <Badge tone={TONE[template.status]} size="sm" className="shrink-0">{t(`brandKit.status.${template.status}`)}</Badge>
        </div>
        {template.status === "FAILED" ? <p className="m-0 text-xs leading-snug text-fg-muted">{t(`brandKit.failure.${template.failureCode ?? "READ_FAILED"}`)}</p> : null}
        {template.status === "READING" ? <p className="m-0 text-xs leading-snug text-fg-muted">{t("brandKit.templates.reading")}</p> : null}
        {template.status !== "FAILED" && template.status !== "READING" && drawn ? <p className="m-0 text-xs leading-snug text-fg-muted">{t("brandKit.templates.layoutCount", { count: template.layouts?.length ?? 0 })}</p> : null}
        {notes.map((note) => <p key={note} className="m-0 text-xs leading-snug text-fg-subtle">{note}</p>)}
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        {template.status === "NEEDS_REVIEW" ? <button type="button" onClick={onReview} className={btn("primary", "sm")}>{t("brandKit.templates.review")}</button> : null}
        {template.status === "READY" ? <button type="button" onClick={onReview} className={btn("ghost", "sm")}>{t("brandKit.templates.edit")}</button> : null}
        <IconButton label={t("brandKit.templates.delete", { name: template.name })} icon={Trash2} tone="bad" onClick={onDelete} />
      </div>
    </li>
  );
}
