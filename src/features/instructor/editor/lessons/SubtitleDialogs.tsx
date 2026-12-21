import { useState } from "react";
import { Check, LoaderCircle, Sparkles, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SubtitleTrackApi } from "@/shared/api/endpoints/course-api";
import { toApiError } from "@/shared/api/errors";
import { putWithProgress } from "@/shared/lib/presigned-upload";
import type { SubtitleTrackResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";
import { useEditor } from "../editor-context";
import { Field } from "../ui/fields";
import { Select } from "../ui/settings";
import { SUBTITLE_LANGS } from "./subtitle-langs";

const MAX_SUBTITLE_BYTES = 5 * 1024 * 1024;

interface TranslateDialogProps {
  lessonId: string;
  source: SubtitleTrackResponse;
  tracks: SubtitleTrackResponse[];
  onStarted: () => Promise<void>;
  onClose: () => void;
}

/** "Dịch phụ đề … sang…" (ew-editor ?sub): pick languages, one job each, and keep editing while they run. */
export function TranslateDialog({ lessonId, source, tracks, onStarted, onClose }: TranslateDialogProps) {
  const { t } = useTranslation("studio");
  const { courseId, tracker, toasts } = useEditor();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const have = new Set(tracks.map((tr) => tr.languageCode));

  async function start() {
    if (!picked.size || busy || !source.id) return;
    setBusy(true);
    try {
      await tracker.track(`subtitle-translate-${lessonId}`, () => SubtitleTrackApi.createTranslationJobs(courseId, lessonId, { sourceSubtitleId: source.id, targetLanguageCodes: [...picked] }));
      await onStarted();
      onClose();
    } catch (error) {
      // translations spend the same subtitle minutes as generation
      const noMinutes = toApiError(error)?.code === "QUOTA_EXCEEDED";
      toasts.push({ text: t(noMinutes ? "editor.sub.skipped.SUBTITLE_NO_MINUTES" : "editor.errors.failed"), tone: "error" });
      setBusy(false);
    }
  }

  return (
    <StudioDialog
      title={t("editor.sub.translateTitle", { lang: source.displayName ?? source.languageCode })}
      closeLabel={t("common.close")}
      onClose={() => (busy ? undefined : onClose())}
      className="w-[540px]"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void start()} disabled={!picked.size || busy} aria-busy={busy} className={btn("primary")}>
            {busy ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Sparkles aria-hidden />}
            {t("editor.sub.translateSubmit", { count: picked.size })}
          </button>
        </>
      }
    >
      <div className="grid gap-3.5 px-5 py-4">
        <p className="m-0 text-[13.5px] font-medium leading-relaxed text-fg-muted">{t("editor.sub.translateText", { lang: source.displayName ?? source.languageCode })}</p>
        <div role="group" aria-label={t("editor.sub.translateTitle", { lang: source.displayName ?? source.languageCode })} className="grid grid-cols-2 gap-x-3.5 gap-y-1.5">
          {SUBTITLE_LANGS.filter((l) => l.code !== source.languageCode).map((l) => {
            const exists = have.has(l.code);
            const on = exists || picked.has(l.code);
            return (
              <button
                key={l.code}
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={exists}
                onClick={() => setPicked((set) => { const next = new Set(set); if (next.has(l.code)) next.delete(l.code); else next.add(l.code); return next; })}
                className="flex h-[30px] items-center gap-2 rounded-lg text-left text-[13px] font-medium disabled:text-fg-subtle"
              >
                <span aria-hidden className={cn("grid size-[18px] shrink-0 place-items-center rounded-[5px]", on ? (exists ? "bg-line-strong text-white" : "bg-ok text-white") : "shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]")}>{on ? <Check className="size-[11px]" strokeWidth={3} /> : null}</span>
                {l.name}
                {exists ? <small className="text-xs font-normal text-fg-subtle">{t("editor.sub.have")}</small> : null}
              </button>
            );
          })}
        </div>
      </div>
    </StudioDialog>
  );
}

interface UploadSubtitleDialogProps {
  lessonId: string;
  tracks: SubtitleTrackResponse[];
  onUploaded: () => Promise<void>;
  onClose: () => void;
}

/** "Tải file .vtt": a language and a .vtt or .srt file, sent through the subtitle presigned URL. */
export function UploadSubtitleDialog({ lessonId, tracks, onUploaded, onClose }: UploadSubtitleDialogProps) {
  const { t } = useTranslation("studio");
  const { courseId, tracker, toasts } = useEditor();
  const free = SUBTITLE_LANGS.filter((l) => !tracks.some((tr) => tr.languageCode === l.code));
  const [code, setCode] = useState(free[0]?.code ?? "vi");
  const [file, setFile] = useState<File | null>(null);
  const [percent, setPercent] = useState<number | null>(null);

  async function upload() {
    if (!file || percent !== null) return;
    if (!file.size || file.size > MAX_SUBTITLE_BYTES) {
      toasts.push({ text: t(file.size ? "editor.sub.fileTooLarge" : "editor.sub.fileEmpty"), tone: "error" });
      return;
    }
    const language = SUBTITLE_LANGS.find((l) => l.code === code) ?? SUBTITLE_LANGS[0];
    const contentType = file.type || "text/vtt";
    setPercent(0);
    try {
      await tracker.track(`subtitle-upload-${lessonId}`, async () => {
        const signed = await SubtitleTrackApi.getSubtitlePresignedUrl(courseId, lessonId, { fileName: file.name, contentType, languageCode: code });
        const url = signed.data?.presignedUrl;
        const fileKey = signed.data?.fileKey;
        if (!url || !fileKey) throw new Error(signed.message || "Could not prepare subtitle upload.");
        await putWithProgress(url, file, { fallbackContentType: "text/vtt", onProgress: (loaded, total) => setPercent(Math.floor((loaded / Math.max(1, total)) * 100)) });
        await SubtitleTrackApi.createSubtitle(courseId, lessonId, {
          languageCode: code,
          displayName: language.name,
          fileKey,
          fileName: file.name,
          fileType: contentType,
          fileSize: file.size,
          isDefault: tracks.length === 0,
        });
      });
      await onUploaded();
      onClose();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error" });
      setPercent(null);
    }
  }

  return (
    <StudioDialog
      title={t("editor.sub.uploadTitle")}
      closeLabel={t("common.close")}
      onClose={() => (percent !== null ? undefined : onClose())}
      className="w-[480px]"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={percent !== null} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void upload()} disabled={!file || percent !== null || !free.length} aria-busy={percent !== null} className={btn("primary")}>
            {percent !== null ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Upload aria-hidden />}
            {percent !== null ? `${percent}%` : t("editor.sub.uploadSubmit")}
          </button>
        </>
      }
    >
      <div className="px-5 pb-1 pt-4">
        <Field id="sub-lang" label={t("editor.sub.language")}>
          <Select id="sub-lang" value={code} onChange={setCode} disabled={percent !== null} options={free.map((l) => ({ value: l.code, label: l.name }))} />
        </Field>
        <Field id="sub-file" label={t("editor.sub.file")} hint={file ? file.name : t("editor.sub.fileHint")}>
          <input id="sub-file" type="file" accept=".vtt,.srt,text/vtt" disabled={percent !== null} onChange={(e) => setFile(e.target.files?.[0] ?? null)} aria-describedby="sub-file-d" className="text-[13px]" />
        </Field>
      </div>
    </StudioDialog>
  );
}
