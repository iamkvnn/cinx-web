import { useEffectEvent, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { AiLessonBuild } from "@/shared/api/endpoints/ai-build-api";
import { LessonApi } from "@/shared/api/endpoints/course-api";
import type { LessonDraft } from "@/shared/api/endpoints/lesson-draft-api";
import { useEditor } from "../editor/editor-context";
import { studioKeys } from "../lib/studio-keys";
import { DEFAULT_VOICE, knownVoice, planOf, type Scene } from "../lesson-ai/model";
import { ExportDialog, type Destination, type ExportPhase } from "../lesson-ai/ExportDialog";
import type { ExportFormat } from "../lesson-ai/parts";
import { previewView } from "../lesson-ai/preview-view";
import { useAiBuilds, useBuildActions } from "../lesson-ai/queries";
import { useCourseStyle } from "./style/queries";

/**
 * The file an ARTICLE lesson's draft becomes: a reading PDF or slides. Opens the export dialog, starts the build with the
 * instructor's button, follows it, and attaches the file where they chose (the agent never starts or attaches a build).
 */
export function useFileExport({ courseId, lessonId, lessonTitle, draft, scenes, flush }: { courseId: string; lessonId: string; lessonTitle: string; draft: LessonDraft; scenes: Scene[]; flush: () => Promise<void> }) {
  const { t } = useTranslation("studio");
  const { toasts, lessons, refreshCurriculum, refreshReadiness } = useEditor();
  const queryClient = useQueryClient();
  const buildsQuery = useAiBuilds(courseId, lessonId);
  const courseStyle = useCourseStyle(courseId).data;
  const actions = useBuildActions(courseId, lessonId);
  const builds = buildsQuery.data?.builds ?? [];
  const plan = planOf(buildsQuery.data?.allowance);
  const [dialog, setDialog] = useState<ExportFormat | null>(() => (previewView("export-pdf") ? "pdf" : previewView("export-slides") ? "slides" : null));
  const [job, setJob] = useState<{ id: string; format: ExportFormat; destination: Destination } | null>(null);
  const [attach, setAttach] = useState<"idle" | "running" | "failed" | { pptxUrl?: string }>("idle");
  const [startFailed, setStartFailed] = useState(false);
  const attaching = useRef(false);
  const here = lessons.find((lesson) => lesson.id === lessonId);
  const readingLessons = lessons.filter((lesson) => lesson.type === "ARTICLE" && lesson.id !== lessonId).map((lesson) => ({ id: lesson.id, title: lesson.title }));
  const voiceId = knownVoice(draft.voice) ? draft.voice : DEFAULT_VOICE;

  // what attaching changed: the lesson's media, the curriculum, the readiness ring
  const refreshEditor = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: studioKeys.editor(courseId) }), refreshCurriculum()]);
    refreshReadiness();
  };

  const close = () => {
    // closing while a file is being made stops that build; its held credits come back
    if (job && attach === "idle") {
      const running = builds.find((build) => build.id === job.id);
      if (running && (running.status === "QUEUED" || running.status === "RUNNING")) actions.cancel.mutate(running.id);
    }
    setDialog(null);
    setJob(null);
    setAttach("idle");
    setStartFailed(false);
  };

  const confirm = async ({ destination }: { voice: string; destination: Destination }) => {
    if (!dialog) return;
    setStartFailed(false);
    try {
      await flush();
      const build = await actions.start.mutateAsync({ kind: dialog === "slides" ? "SLIDES" : "READING_PDF", draftId: draft.id });
      if (build) setJob({ id: build.id, format: dialog, destination });
    } catch {
      setStartFailed(true);
    }
  };

  const finish = async (build: AiLessonBuild, current: { format: ExportFormat; destination: Destination }) => {
    setAttach("running");
    try {
      let targetLessonId: string | undefined;
      if (current.destination.mode === "existing") targetLessonId = current.destination.lessonId;
      if (current.destination.mode === "new" && here) {
        const created = await LessonApi.createLesson(courseId, here.sectionId, { title: lessonTitle, lessonType: "ARTICLE", isPreview: false });
        targetLessonId = created.data?.id;
      }
      const attached = await actions.attach.mutateAsync({ buildId: build.id, ...(targetLessonId ? { targetLessonId } : {}), ...(current.destination.mode === "this" ? { replace: true } : {}) });
      await refreshEditor();
      if (current.format === "pdf") {
        toasts.push({ text: t("lessonAi.attachedPdf"), tone: "info" });
        close();
      } else setAttach({ pptxUrl: attached?.files.pptxUrl ?? build.files.pptxUrl });
    } catch {
      setAttach("failed");
    }
  };
  const jobBuild = job ? builds.find((build) => build.id === job.id) : undefined;
  const finishLatest = useEffectEvent(() => {
    if (job && jobBuild) void finish(jobBuild, job);
  });
  const jobStatus = jobBuild?.status;
  useEffect(() => {
    if (jobStatus === "READY" && attach === "idle" && !attaching.current) {
      attaching.current = true;
      finishLatest();
    }
    if (!job) attaching.current = false;
  }, [jobStatus, attach, job]);

  const phase: ExportPhase =
    startFailed ? { kind: "failed", reason: "start" }
    : !job ? { kind: "idle" }
    : typeof attach === "object" ? { kind: "done", pptxUrl: attach.pptxUrl }
    : attach === "failed" ? { kind: "failed", reason: "attach" }
    : jobBuild?.status === "FAILED" || jobBuild?.status === "CANCELLED" ? { kind: "failed", reason: "build" }
    : { kind: "working", percent: jobBuild?.percent ?? 0 };

  const node: ReactNode = dialog ? (
    <ExportDialog
      format={dialog}
      lessonTitle={lessonTitle}
      lessonType={draft.lessonType}
      scenes={scenes}
      style={courseStyle?.style}
      lessonSet={draft.layoutSet}
      assets={courseStyle?.assets}
      plan={plan}
      voice={voiceId}
      readingLessons={readingLessons}
      phase={phase}
      busy={actions.start.isPending}
      onShowScene={close}
      onConfirm={(options) => void confirm(options)}
      onClose={close}
      onDone={close}
    />
  ) : null;
  return { plan, open: setDialog, dialog: node };
}
