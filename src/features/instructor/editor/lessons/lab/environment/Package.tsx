import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Download, Ellipsis, FileCode, Loader, TriangleAlert, Upload } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { useToastStore } from "@/shared/stores/toast-store";
import { previewProposal } from "@/shared/config/preview";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../../../ui/classes";
import { IconButton } from "../../../ui/Tip";
import { LabAuthoringApi } from "@/shared/api/endpoints/lab-api";
import { toApiError } from "@/shared/api/errors";
import type { LabImportPreview } from "@/shared/types/lab";
import type { LabEnvironmentAuthoring } from "@/shared/types/lab-environment";
import { recipeOf } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";
import { localeOf } from "@/shared/i18n";
import { downloadBlob } from "@/shared/lib/download";

/**
 * The workspace's ⋯ menu: the lab as one YAML package (everything a learner meets: statement, machine, tasks, scripts,
 * hints, settings; never learners, submissions or releases), exported or imported over the draft.
 */
export function PackageMenu({ s, lessonTitle }: { s: LabEnvSession; lessonTitle: string }) {
  const { t } = useTranslation("studio");
  const add = useToastStore((x) => x.addToast);
  const [importing, setImporting] = useState(() => import.meta.env.DEV && (previewProposal("se-import") || previewProposal("se-import-error")));
  // the draft as it is saved; unsaved edits are flushed first so the file holds what the editor shows
  const download = async () => {
    try {
      await s.flush();
      const body = await LabAuthoringApi.exportPackage(s.courseId, s.lessonId);
      const text = typeof body === "string" ? body : String((body as { data?: unknown } | null)?.data ?? "");
      downloadBlob(new Blob([text], { type: "application/yaml" }), file);
      add(t("editor.labEnv.package.exported", { file }), "success");
    } catch {
      add(t("editor.labEnv.package.exportFailed"), "error");
    }
  };
  const file = `${lessonTitle.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)}.lab.yaml`;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton label={t("editor.labEnv.package.menu")} icon={Ellipsis} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="z-float w-72">
          <p className="m-0 px-2 pb-1 pt-1.5 text-xs font-semibold text-fg-subtle">{t("editor.labEnv.package.label")}</p>
          <DropdownMenuItem onSelect={() => void download()}><Download aria-hidden />{t("editor.labEnv.package.export")}</DropdownMenuItem>
          <DropdownMenuItem disabled={s.locked} onSelect={() => setImporting(true)}><Upload aria-hidden />{t("editor.labEnv.package.import")}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <p className="m-0 px-2 py-1.5 text-xs leading-snug text-fg-subtle">{t("editor.labEnv.package.scope")}</p>
        </DropdownMenuContent>
      </DropdownMenu>
      <ImportDialog s={s} open={importing} onOpenChange={setImporting} />
    </>
  );
}

/** Import: pick a .lab.yaml, read what it would change against the draft, then replace the draft (never the release). */
function ImportDialog({ s, open, onOpenChange }: { s: LabEnvSession; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useTranslation("studio");
  const add = useToastStore((x) => x.addToast);
  const [picked, setPicked] = useState<{ name: string; size: number; text: string } | null>(null);
  const [preview, setPreview] = useState<LabImportPreview | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const reset = () => { setPicked(null); setPreview(null); setErrors(null); };
  const fail = (e: unknown) => {
    const err = toApiError(e);
    const fields = err?.body.errors ?? [];
    setErrors(fields.length ? fields.map((f) => `${f.field}: ${f.message}`) : [err?.message ?? t("editor.labEnv.package.unreadable")]);
  };

  async function read(file: File) {
    reset();
    if (file.size > 1024 * 1024) {
      setPicked({ name: file.name, size: file.size, text: "" });
      setErrors([t("editor.labEnv.package.tooLarge")]);
      return;
    }
    const text = await file.text();
    setPicked({ name: file.name, size: file.size, text });
    setBusy(true);
    try {
      setPreview((await LabAuthoringApi.importPackage<LabImportPreview>(s.courseId, s.lessonId, text, true)).data ?? null);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  // a preview opens on a package already read
  const seeded = useRef(false);
  useEffect(() => {
    if (!open || seeded.current || !import.meta.env.DEV || !(previewProposal("se-import") || previewProposal("se-import-error"))) return;
    seeded.current = true;
    void read(new File([previewProposal("se-import-error") ? "kind: ENVIRONMENT # bad" : "format: cinx-lab-package"], "sua-ung-dung-node-bi-hong.lab.yaml"));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const replace = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      const res = (await LabAuthoringApi.importPackage<LabEnvironmentAuthoring>(s.courseId, s.lessonId, picked.text, false)).data;
      if (res) s.adopt(res);
      onOpenChange(false);
      reset();
      add(t("editor.labEnv.package.imported"), "success");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const c = s.content!;
  const recipe = recipeOf(c);
  const image = (id: string | null) => s.images.find((x) => x.id === id)?.label ?? id ?? "—";
  const profile = (p: string | null) => (p ? t(`editor.labEnv.profile.${p}.name`) : "—");
  const rows: [string, string, string][] = preview
    ? [
        ["kind", t("editor.labTemplates.kind.ENVIRONMENT"), t(`editor.labTemplates.kind.${preview.kind}`)],
        ["image", image(c.imageId), image(preview.imageId)],
        ["profile", profile(c.profile), profile(preview.profile)],
        ["tasks", String(c.steps.length), String(preview.items)],
        ["services", recipe.services.map((x) => x.id).join(", ") || "—", preview.services.join(", ") || "—"],
        ["ports", c.previewPorts.map((p) => `:${p.port}`).join(", ") || "—", preview.ports.map((p) => `:${p}`).join(", ") || "—"],
        ["session", t("editor.labEnv.package.minutes", { count: c.sessionMinutes }), preview.sessionMinutes ? t("editor.labEnv.package.minutes", { count: preview.sessionMinutes }) : "—"],
      ]
    : [];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent
        title={t("editor.labEnv.package.importTitle")}
        description={t("editor.labEnv.package.importText")}
        size="lg"
        className="z-float"
        footer={(
          <>
            <button type="button" onClick={() => onOpenChange(false)} className={btn("ghost", "md")}>{t("editor.labEnv.package.cancel")}</button>
            <button type="button" disabled={!preview || Boolean(errors) || busy || s.locked} onClick={() => void replace()} className={btn("primary", "md")}>{t("editor.labEnv.package.replace")}</button>
          </>
        )}
      >
        {picked ? (
          <div className="grid gap-4">
            <div className="flex items-center gap-3 rounded-md bg-canvas px-3 py-2.5 ring-1 ring-inset ring-line">
              <FileCode aria-hidden className="size-5 shrink-0 text-brand" />
              <span className="min-w-0 flex-1">
                <b className="block truncate font-code text-sm">{picked.name}</b>
                <span className="text-xs text-fg-subtle">{t("editor.labEnv.package.fileMeta", { size: `${(picked.size / 1024).toLocaleString(localeOf(), { maximumFractionDigits: 1 })} KB`, version: 1 })}</span>
              </span>
              <button type="button" onClick={() => input.current?.click()} className={btn("plain", "sm")}>{t("editor.labEnv.package.another")}</button>
            </div>
            {errors ? (
              <div role="alert" className="grid gap-2 rounded-md bg-bad-subtle p-3 text-sm text-bad-strong">
                <p className="m-0 flex items-center gap-2 font-semibold"><TriangleAlert aria-hidden className="size-4" />{t("editor.labEnv.package.errorsTitle", { count: errors.length })}</p>
                <ul className="m-0 grid list-disc gap-1 pl-9 text-xs">{errors.map((e) => <li key={e} className="break-words">{e}</li>)}</ul>
              </div>
            ) : preview ? (
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="text-xs text-fg-subtle">
                    <th className="py-1.5 pr-3 font-semibold" scope="col"><span className="sr-only">{t("editor.labEnv.package.field")}</span></th>
                    <th className="py-1.5 pr-3 font-semibold" scope="col">{t("editor.labEnv.package.now")}</th>
                    <th className="w-6" aria-hidden />
                    <th className="py-1.5 font-semibold" scope="col">{t("editor.labEnv.package.after")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([k, a, b]) => (
                    <tr key={k} className={cn("border-t border-line", a !== b && "bg-brand-subtle/40")}>
                      <th scope="row" className="py-2 pr-3 text-xs font-semibold text-fg-muted">{t(`editor.labEnv.package.rows.${k}`)}</th>
                      <td className="py-2 pr-3 text-fg-muted">{a}</td>
                      <td aria-hidden className="py-2 text-fg-subtle">{a !== b ? <ArrowRight className="size-3.5" /> : null}</td>
                      <td className={cn("py-2", a !== b ? "font-semibold text-fg" : "text-fg-muted")}>{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p role="status" className="m-0 flex items-center gap-2 text-sm text-fg-muted"><Loader aria-hidden className="size-4 animate-spin" />{t("editor.labEnv.package.reading")}</p>
            )}
            {preview && !errors ? <p className="m-0 text-xs leading-snug text-fg-subtle">{t("editor.labEnv.package.keepRelease")}</p> : null}
          </div>
        ) : (
          <label
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) void read(f); }}
            className={cn("grid cursor-pointer place-items-center gap-2 rounded-md border-2 border-dashed bg-canvas px-6 py-10 text-center text-sm text-fg-muted hover:border-brand/60", over ? "border-brand" : "border-line-strong")}
          >
            <Upload aria-hidden className="size-6 text-fg-subtle" />
            <span><b className="text-brand">{t("editor.labEnv.package.pick")}</b> {t("editor.labEnv.package.drop")}</span>
            <span className="text-xs text-fg-subtle">{t("editor.labEnv.package.limit")}</span>
          </label>
        )}
        <input ref={input} type="file" accept=".yaml,.yml" tabIndex={-1} aria-hidden className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void read(f); e.target.value = ""; }} />
      </DialogContent>
    </Dialog>
  );
}
