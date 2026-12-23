import { useCallback, useRef, useState, type RefObject } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileVideo, RefreshCw, Video } from "lucide-react";
import { LessonAiEntry } from "../../lesson-ai/LessonAiEntry";
import type { VideoQuestionResponse } from "@/shared/types";
import { useTranslation } from "react-i18next";
import { btn } from "../../ui/classes";
import { mmss } from "../../lib/studio-format";
import { useEditor } from "../editor-context";
import { videoOptions, useVideoQuestions } from "../editor-data";
import type { FlatLesson } from "../editor-model";
import { formatSize } from "../lib/format";
import { useUploadJobs } from "../lib/upload-store";
import { linkVideo } from "./content-links";
import { InVideoQuestions } from "./InVideoQuestions";
import { DropZone, FileCard, PreviewSwitch, Section, TitleField, UploadCard } from "./LessonBits";
import { PrerequisitesSection } from "./PrerequisitesSection";
import { SubtitlePanel } from "./SubtitlePanel";
import { useLessonMeta } from "./use-lesson-meta";
import { InVideoQuestionDialog } from "./InVideoQuestionDialog";
import { VideoPlayer } from "./VideoPlayer";
import { KIND_TINT } from "../ui/kind-tint";
import { studioKeys } from "../../lib/studio-keys";
import { acceptFileTypes, COURSE_VIDEO_TYPES, hasAllowedFileType } from "@/shared/lib/upload-policy";

interface VideoEditorProps {
  lesson: FlatLesson;
  /** the second a review note points at: the player starts there */
  second: number | null;
  playerRef: RefObject<HTMLVideoElement | null>;
}

/** Bài video (ew-editor ?vid0, ?vidup, ?viderr, ?vid): the file, the player with its question markers, questions, subtitles. */
export function VideoEditor({ lesson, second, playerRef }: VideoEditorProps) {
  const { t, i18n } = useTranslation("studio");
  const { courseId, locked, uploads, toasts, refreshReadiness } = useEditor();
  const qc = useQueryClient();
  const meta = useLessonMeta(lesson);
  const video = useQuery(videoOptions(courseId, lesson.id));
  const job = useUploadJobs(uploads).find((j) => j.lessonId === lesson.id && j.kind === "video" && j.status !== "done");
  const data = video.data;
  const questions = useVideoQuestions(courseId, lesson.id, Boolean(data?.videoUrl));
  const [length, setLength] = useState(0);
  const seconds = length || data?.duration || 0;

  const reload = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: studioKeys.editorVideo(courseId, lesson.id) });
  }, [qc, courseId, lesson.id]);

  function pick(file: File) {
    if (!hasAllowedFileType(file.type, COURSE_VIDEO_TYPES)) {
      toasts.push({ text: t("editor.video.badType"), tone: "error" });
      return;
    }
    uploads.start({
      file,
      kind: "video",
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      link: (fileKey) => linkVideo({ courseId, qc, refreshReadiness }, lesson.id, file, fileKey),
    });
  }

  const tracks = (data?.subtitles ?? []).filter((tr) => tr.fileUrl && tr.status === "READY");
  const replaceRef = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState<{ question: VideoQuestionResponse | null; second: number } | null>(null);

  let media;
  if (video.isPending) {
    media = <span aria-busy className="skeleton block aspect-video rounded-xl" />;
  } else if (video.isError) {
    media = (
      <div role="alert" className="flex items-center gap-2.5 rounded-xl px-4 py-6 text-[13.5px] text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)]">
        {t("editor.lesson.loadFailed")}
        <button type="button" onClick={() => void video.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
      </div>
    );
  } else if (data?.videoUrl) {
    // one player with the questions on its scrubber; the file under it
    media = (
      <>
        <div data-lesson-video={lesson.id}>
          <VideoPlayer
            src={data.videoUrl}
            title={lesson.title}
            seconds={data.duration ?? 0}
            tracks={tracks}
            questions={questions.data ?? []}
            playerRef={playerRef}
            locked={locked}
            islandAware
            onLoadedMetadata={(e) => {
              setLength(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0);
              if (second !== null) e.currentTarget.currentTime = Math.min(second, e.currentTarget.duration || second);
            }}
            onQuestion={(question, at) => setAsking({ question, second: at })}
          />
        </div>
        <FileCard
          icon={FileVideo}
          name={data.fileName ?? "video"}
          meta={[data.fileSize ? formatSize(data.fileSize, i18n.language) : null, data.duration ? mmss(data.duration) : null, t("editor.video.uploaded")].filter(Boolean).join(" · ")}
          action={t("editor.video.replace")}
          onAction={() => replaceRef.current?.click()}
          disabled={locked || Boolean(job)}
        />
        <input ref={replaceRef} type="file" accept={acceptFileTypes(COURSE_VIDEO_TYPES)} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ""; }} />
      </>
    );
  } else if (!job) {
    media = <DropZone icon={Video} title={t("editor.video.drop")} hint={t("editor.video.dropHint")} action={t("editor.video.choose")} accept={acceptFileTypes(COURSE_VIDEO_TYPES)} onFile={pick} />;
  }

  return (
    <div>
      <Section title={t("editor.group.video")} note={data?.duration ? mmss(data.duration) : undefined} icon={Video} tone={KIND_TINT.VIDEO} actions={job || !video.isSuccess ? undefined : <LessonAiEntry courseId={courseId} lessonId={lesson.id} lessonTitle={lesson.title} lessonType="VIDEO" hasMedia={Boolean(data?.videoUrl)} aiAssisted={Boolean(data?.aiAssisted)} />}>
        <TitleField value={meta.title} onChange={meta.setTitle} invalid={!meta.valid} />
        {job ? <UploadCard job={job} store={uploads} /> : null}
        {/* the player takes the section's width, and no more height than the window leaves it */}
        <div className="mx-auto grid w-full max-w-[calc((100dvh-20rem)*16/9)] gap-3 [&>*]:mt-0">{media}</div>
        <PreviewSwitch checked={meta.isPreview} onChange={meta.setIsPreview} />
      </Section>
      {data?.videoUrl ? <InVideoQuestions lessonId={lesson.id} playerRef={playerRef} hasVideo /> : null}
      {data?.videoUrl ? <SubtitlePanel lessonId={lesson.id} tracks={data.subtitles ?? []} videoUrl={data.videoUrl} seconds={seconds} onChanged={reload} /> : null}
      <PrerequisitesSection lesson={lesson} />
      {asking ? (
        <InVideoQuestionDialog
          lessonId={lesson.id}
          question={asking.question}
          initialSecond={asking.second}
          playerRef={playerRef}
          onSaved={async () => {
            await qc.invalidateQueries({ queryKey: studioKeys.editorVideoQuestions(courseId, lesson.id) });
            refreshReadiness();
          }}
          onClose={() => setAsking(null)}
        />
      ) : null}
    </div>
  );
}
