import { useRef, useState } from "react";
import { Play, RotateCcw, Trash2, Upload, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseEditorApi } from "@/shared/api/endpoints/editor-api";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";
import { mmss } from "../../lib/studio-format";
import { useEditor } from "../editor-context";
import { readVideoSeconds } from "../editor-model";
import { formatMb } from "../lib/format";
import { percentOf, useUploadJobs } from "../lib/upload-store";
import { Card } from "../ui/fields";
import { acceptFileTypes, COURSE_VIDEO_TYPES, hasAllowedFileType } from "@/shared/lib/upload-policy";

/** Video giới thiệu, optional (ew-editor ?cover, ?cover0): live at once, shown on the public hero as "Xem giới thiệu". */
export function IntroVideoCard() {
  const { t, i18n } = useTranslation("studio");
  const { courseId, course, locked, uploads, toasts, tracker, refreshCourse, refreshReadiness } = useEditor();
  const job = useUploadJobs(uploads).find((j) => j.kind === "promo" && j.status !== "done");
  const pickRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const url = course.promoVideoUrl ?? null;
  const name = url ? decodeURIComponent(url.split("/").pop() ?? "") : "";

  function pick(file: File | undefined) {
    if (!file) return;
    if (!hasAllowedFileType(file.type, COURSE_VIDEO_TYPES)) return setError(t("editor.video.badType"));
    setError(null);
    uploads.start({
      file,
      kind: "promo",
      link: async (fileKey) => {
        const seconds = await readVideoSeconds(file);
        await CourseEditorApi.putPromoVideo(courseId, { fileKey, fileName: file.name, fileType: file.type, fileSize: file.size, duration: Math.max(1, seconds) });
        await refreshCourse();
        refreshReadiness();
      },
    });
  }

  async function remove() {
    try {
      await tracker.track("promo-video", () => CourseEditorApi.removePromoVideo(courseId));
      await refreshCourse();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error", action: { label: t("common.retry"), onClick: () => void remove() } });
    }
  }

  const poster = (active: boolean) => (
    <button
      type="button"
      disabled={!active}
      onClick={() => setPlaying(true)}
      aria-label={t("editor.intro.playVideo")}
      className={cn("relative grid aspect-video w-[200px] shrink-0 place-items-center rounded-[10px] max-sm:w-full", active ? "bg-ink text-white" : "bg-soft text-fg-subtle")}
    >
      <span aria-hidden className={cn("grid size-10 place-items-center rounded-full [&_svg]:size-[18px]", active ? "bg-white/20" : "bg-line")}><Play /></span>
      {active && course.promoVideoDuration ? <small className="absolute bottom-2 right-2 rounded-[5px] bg-black/60 px-1.5 py-[3px] text-xs font-medium leading-none">{mmss(course.promoVideoDuration)}</small> : null}
    </button>
  );

  return (
    <Card title={t("editor.intro.video")} note={t("editor.intro.optional")}>
      <input ref={pickRef} type="file" accept={acceptFileTypes(COURSE_VIDEO_TYPES)} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="flex items-center gap-4 max-sm:flex-col max-sm:items-stretch">
        {poster(Boolean(url) && !job)}
        <div className="min-w-0 flex-1">
          {job ? (
            <>
              <b className="block truncate text-sm font-medium">{job.name}</b>
              {job.status === "error" ? (
                <>
                  <span className="mt-1 block text-[12.5px] font-medium text-bad">{job.failedAt === "link" ? t("editor.tray.linkFailed") : t("editor.upload.failedAt", { p: percentOf(job) })}</span>
                  <span className="mt-2.5 flex gap-2">
                    <button type="button" onClick={() => uploads.retry(job.id)} className={btn("ghost", "sm")}><RotateCcw aria-hidden />{t("common.retry")}</button>
                    <button type="button" onClick={() => uploads.cancel(job.id)} className={btn("plain", "sm")}><X aria-hidden />{t("common.cancel")}</button>
                  </span>
                </>
              ) : (
                <>
                  <span className="mt-1 block text-[12.5px] text-fg-subtle">{t("editor.upload.progress", { loaded: formatMb(job.loaded, i18n.language), total: formatMb(job.total, i18n.language), p: percentOf(job) })}</span>
                  <span role="progressbar" aria-label={job.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentOf(job)} className="mt-2 block h-[5px] overflow-hidden rounded-full bg-soft"><i className="block h-full bg-brand" style={{ width: `${percentOf(job)}%` }} /></span>
                  <button type="button" disabled={job.status === "linking"} title={job.status === "linking" ? t("editor.tray.linking") : undefined} onClick={() => uploads.cancel(job.id)} className={btn("plain", "sm", "mt-2 disabled:cursor-not-allowed disabled:opacity-50")}><X aria-hidden />{t("editor.upload.cancel")}</button>
                </>
              )}
            </>
          ) : url ? (
            <>
              <b className="block truncate text-sm font-medium">{name}</b>
              <span className="mt-1 block text-[12.5px] leading-relaxed text-fg-subtle">{t("editor.intro.videoLive")}</span>
              {locked ? null : (
                <span className="mt-2.5 flex gap-2">
                  <button type="button" onClick={() => pickRef.current?.click()} className={btn("ghost", "sm")}><Upload aria-hidden />{t("editor.intro.replaceVideo")}</button>
                  <button type="button" onClick={() => void remove()} className={btn("plain", "sm")}><Trash2 aria-hidden />{t("editor.intro.removeImage")}</button>
                </span>
              )}
            </>
          ) : (
            <>
              <b className="block text-sm font-medium">{t("editor.intro.videoEmpty")}</b>
              <span className="mt-1 block text-[12.5px] leading-relaxed text-fg-subtle">{t("editor.intro.videoEmptyText")}</span>
              {locked ? null : <button type="button" onClick={() => pickRef.current?.click()} className={btn("ghost", "sm", "mt-2.5")}><Upload aria-hidden />{t("editor.intro.uploadVideo")}</button>}
            </>
          )}
        </div>
      </div>
      {error ? <p role="alert" className="m-0 mt-2.5 text-xs font-medium text-bad">{error}</p> : null}
      {playing && url ? (
        <StudioDialog title={t("editor.intro.video")} closeLabel={t("common.close")} onClose={() => setPlaying(false)} className="w-[800px]">
          <video src={url} controls autoPlay playsInline className="block aspect-video w-full bg-black"><track kind="captions" /></video>
        </StudioDialog>
      ) : null}
    </Card>
  );
}
