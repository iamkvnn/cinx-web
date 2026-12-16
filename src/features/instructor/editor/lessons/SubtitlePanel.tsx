import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Captions, Languages, RefreshCw, Sparkles, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SubtitleTrackApi } from "@/shared/api/endpoints/course-api";
import { toApiError } from "@/shared/api/errors";
import type { SubtitleJobResponse, SubtitleTrackResponse } from "@/shared/types";
import { btn } from "../../ui/classes";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { studioKeys } from "../../lib/studio-keys";
import { useEditor } from "../editor-context";
import { Section } from "./LessonBits";
import { TranslateDialog, UploadSubtitleDialog } from "./SubtitleDialogs";
import { SubtitleStudio } from "./SubtitleStudio";
import { SUBTITLE_LANGS } from "./subtitle-langs";
import { SubtitleTable } from "./SubtitleTable";
import { previewProposal } from "@/shared/config/preview";
import { Tip } from "../ui/Tip";

const RUNNING = new Set(["QUEUED", "PROCESSING"]);

/**
 * Phụ đề (ew-editor ?vid): the tracks with their status, "Tạo bằng AI", "Tải file .vtt", and the translate dialog.
 * An AI track waits for the instructor's review ("Xem và duyệt") before learners see it.
 */
export function SubtitlePanel({ lessonId, tracks, videoUrl, seconds = 0, onChanged }: { lessonId: string; tracks: SubtitleTrackResponse[]; videoUrl: string; seconds?: number; onChanged: () => Promise<void> }) {
  const { t } = useTranslation("studio");
  const { courseId, locked, tracker, toasts } = useEditor();
  const [dialog, setDialog] = useState<"translate" | "upload" | null>(null);
  const [removing, setRemoving] = useState<SubtitleTrackResponse | null>(null);
  // dev preview frames named "open-sub" arrive in the subtitle workspace on the default track
  const [reviewing, setReviewing] = useState<SubtitleTrackResponse | null>(() => (previewProposal("open-sub") ? tracks.find((tr) => tr.isDefault) ?? tracks[0] ?? null : null));

  // jobs are polled every 5 s while one runs; when the last one ends the track list is read again
  const jobs = useQuery({
    queryKey: studioKeys.editorSubtitleJobs(courseId, lessonId),
    queryFn: async () => (await SubtitleTrackApi.getSubtitleJobs(courseId, lessonId)).data ?? [],
    refetchInterval: (query) => ((query.state.data ?? []).some((j) => RUNNING.has(j.status ?? "")) ? 5000 : false),
    staleTime: 0,
    retry: false,
  });
  const running = (jobs.data ?? []).filter((j) => RUNNING.has(j.status ?? ""));
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && running.length === 0) void onChanged();
    wasRunning.current = running.length > 0;
  }, [running.length, onChanged]);

  const ready = tracks.filter((tr) => tr.status === "READY");
  const source = ready.find((tr) => tr.isDefault) ?? ready[0];
  const jobFor = (track: SubtitleTrackResponse): SubtitleJobResponse | undefined => running.find((j) => (j.outputSubtitleId && j.outputSubtitleId === track.id) || j.targetLanguageCode === track.languageCode);
  const orphanJobs = running.filter((j) => !tracks.some((tr) => (j.outputSubtitleId && j.outputSubtitleId === tr.id) || j.targetLanguageCode === tr.languageCode));
  // the newest job per language, shown when it failed and nothing has replaced it since
  const latest = new Map<string, SubtitleJobResponse>();
  for (const j of jobs.data ?? []) if (!latest.has(j.targetLanguageCode ?? "")) latest.set(j.targetLanguageCode ?? "", j);
  const failedJobs = [...latest.values()].filter((j) =>
    j.status === "FAILED" && (j.jobType === "GENERATE_DEFAULT" ? tracks.length === 0 : !tracks.some((tr) => tr.languageCode === j.targetLanguageCode)));
  const awaitingApproval = !source && tracks.some((tr) => tr.status === "REVIEW_REQUIRED");
  const langName = (code?: string) => SUBTITLE_LANGS.find((l) => l.code === code)?.name ?? code ?? "";

  async function generate() {
    try {
      await tracker.track(`subtitle-ai-${lessonId}`, () => SubtitleTrackApi.createDefaultSubtitleJob(courseId, lessonId, {}));
      toasts.push({ text: t("editor.sub.started"), tone: "info" });
      await jobs.refetch();
    } catch (error) {
      const noMinutes = toApiError(error)?.code === "QUOTA_EXCEEDED";
      toasts.push({ text: t(noMinutes ? "editor.sub.skipped.SUBTITLE_NO_MINUTES" : "editor.errors.failed"), tone: "error" });
    }
  }

  // a failed translation is retried for the same language, without the picker
  async function retryTranslation(job: SubtitleJobResponse) {
    if (!source?.id || !job.targetLanguageCode) return setDialog("translate");
    try {
      await tracker.track(`subtitle-translate-${lessonId}`, () => SubtitleTrackApi.createTranslationJobs(courseId, lessonId, { sourceSubtitleId: source.id, targetLanguageCodes: [job.targetLanguageCode!] }));
      toasts.push({ text: t("editor.sub.started"), tone: "info" });
      await jobs.refetch();
    } catch (error) {
      const noMinutes = toApiError(error)?.code === "QUOTA_EXCEEDED";
      toasts.push({ text: t(noMinutes ? "editor.sub.skipped.SUBTITLE_NO_MINUTES" : "editor.errors.failed"), tone: "error" });
    }
  }

  async function makeDefault(track: SubtitleTrackResponse) {
    if (!track.id) return;
    try {
      await tracker.track(`subtitle-default-${lessonId}`, () => SubtitleTrackApi.updateSubtitle(courseId, lessonId, track.id!, { isDefault: true }));
      await onChanged();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error" });
    }
  }

  return (
    <Section
      icon={Captions}
      title={t("editor.sub.title")}
      note={t("editor.sub.count", { count: tracks.length })}
      actions={
        locked ? null : (
          <>
            <Tip label={awaitingApproval ? t("editor.sub.translateNeedsApproval") : source ? t("editor.sub.translateTip") : t("editor.sub.aiTip")}>
              <button
                type="button"
                onClick={() => (source ? setDialog("translate") : void generate())}
                disabled={!source && (running.length > 0 || tracks.length > 0)}
                className={btn("ghost", "sm")}
              >
                {source ? <Languages aria-hidden /> : <Sparkles aria-hidden />}{source ? t("editor.sub.translateAi") : t("editor.sub.ai")}
              </button>
            </Tip>
            <Tip label={t("editor.sub.uploadTip")}>
              <button type="button" onClick={() => setDialog("upload")} className={btn("ghost", "sm")}><Upload aria-hidden />{t("editor.sub.upload")}</button>
            </Tip>
          </>
        )
      }
    >
      {jobs.isError ? (
        <div role="alert" className="mb-2 flex items-center gap-2.5 text-[13px] text-fg-muted">
          {t("editor.lesson.loadFailed")}
          <button type="button" onClick={() => void jobs.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </div>
      ) : null}
      <SubtitleTable
        tracks={tracks}
        failedJobs={failedJobs}
        orphanJobs={orphanJobs}
        locked={locked}
        stateOf={(track) => (jobFor(track) || track.status === "PROCESSING" ? "wait" : track.status === "FAILED" ? "fail" : track.status === "REVIEW_REQUIRED" ? "review" : "ready")}
        jobFor={jobFor}
        langName={langName}
        canRetry={(job) => !(job.jobType === "TRANSLATE" && !source)}
        onOpen={setReviewing}
        onMakeDefault={(track) => void makeDefault(track)}
        onRemove={setRemoving}
        onRetry={(job) => (job.jobType === "TRANSLATE" ? void retryTranslation(job) : void generate())}
      />
      {tracks.length === 0 && orphanJobs.length === 0 && failedJobs.length === 0 ? <p className="m-0 border-t border-line pt-3 text-[13px] text-fg-subtle">{t("editor.sub.none")}</p> : null}
      {awaitingApproval && !locked ? <p className="m-0 border-t border-line pt-3 text-[12.5px] text-fg-muted">{t("editor.sub.translateNeedsApproval")}</p> : null}

      {dialog === "translate" && source ? <TranslateDialog lessonId={lessonId} source={source} tracks={tracks} onStarted={async () => void (await jobs.refetch())} onClose={() => setDialog(null)} /> : null}
      {dialog === "upload" ? <UploadSubtitleDialog lessonId={lessonId} tracks={tracks} onUploaded={onChanged} onClose={() => setDialog(null)} /> : null}
      {reviewing ? <SubtitleStudio lessonId={lessonId} track={reviewing} videoUrl={videoUrl} seconds={seconds} onChanged={onChanged} onClose={() => setReviewing(null)} /> : null}
      {removing ? (
        <ConfirmDialog
          title={t("editor.sub.removeTitle", { name: removing.displayName })}
          confirmLabel={t("editor.sub.removeConfirm")}
          tone="badSolid"
          onConfirm={async () => {
            await SubtitleTrackApi.deleteSubtitle(courseId, lessonId, removing.id!);
            await onChanged();
          }}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </Section>
  );
}
