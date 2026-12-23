import { useEffect, useState, type ReactNode } from "react";
import type { LessonDraft } from "@/shared/api/endpoints/lesson-draft-api";
import { DEFAULT_VOICE, knownVoice, planOf, type Scene } from "../lesson-ai/model";
import { ExportDialog, type Destination, type ExportPhase } from "../lesson-ai/ExportDialog";
import type { ExportFormat } from "../lesson-ai/parts";
import { previewView } from "../lesson-ai/preview-view";
import { useAiBuilds, useBuildActions } from "../lesson-ai/queries";
import { useExportJobs } from "./export-jobs";
import { useCourseStyle } from "./style/queries";
import { useCompanionCourse } from "./use-course";

const KIND = { pdf: "READING_PDF", slides: "SLIDES" } as const;

/**
 * The file an ARTICLE lesson's draft becomes: a reading PDF or slides. Opens the export dialog and starts the build with
 * the instructor's button; `ExportJobs` follows and attaches it, dialog open or not (the agent never does either).
 */
export function useFileExport({ courseId, lessonId, lessonTitle, draft, scenes, flush }: { courseId: string; lessonId: string; lessonTitle: string; draft: LessonDraft; scenes: Scene[]; flush: () => Promise<void> }) {
  const { lessons } = useCompanionCourse(courseId);
  const buildsQuery = useAiBuilds(courseId, lessonId);
  const courseStyle = useCourseStyle(courseId).data;
  const actions = useBuildActions(courseId, lessonId);
  const builds = buildsQuery.data?.builds ?? [];
  const job = useExportJobs((s) => s.jobs[lessonId]);
  const { put, drop } = useExportJobs.getState();
  // buildId: a file already made and never attached, so confirming only chooses where it goes
  const [dialog, setDialog] = useState<{ format: ExportFormat; buildId?: string } | null>(() => (previewView("export-pdf") ? { format: "pdf" } : previewView("export-slides") ? { format: "slides" } : null));
  const [startFailed, setStartFailed] = useState(false);
  const here = lessons.find((lesson) => lesson.id === lessonId);
  const dialogShown = !!dialog;
  useEffect(() => {
    if (!dialogShown) return;
    useExportJobs.getState().show(lessonId);
    return () => useExportJobs.getState().show(null);
  }, [dialogShown, lessonId]);
  const readingLessons = lessons.filter((lesson) => lesson.type === "ARTICLE" && lesson.id !== lessonId).map((lesson) => ({ id: lesson.id, title: lesson.title }));
  const voiceId = knownVoice(draft.voice) ? draft.voice : DEFAULT_VOICE;
  const running = job && (job.state.kind === "working" || job.state.kind === "attaching") ? job : undefined;
  // newest first; an attached file stays reachable, or its PPTX could not be downloaded again
  const made = builds.filter((build) => (build.kind === "READING_PDF" || build.kind === "SLIDES") && build.draftId === draft.id && (build.status === "READY" || build.status === "ATTACHED"));
  const latest = !running && made[0] && draft.version <= made[0].draftVersion ? made[0] : undefined;

  const open = (format: ExportFormat, buildId?: string) => {
    if (job && !running) drop(lessonId);
    setStartFailed(false);
    const file = made.find((build) => build.id === buildId);
    // an attached file cannot be attached again: the dialog opens on its downloads
    if (file?.status === "ATTACHED") {
      const slides = made.find((build) => build.kind === "SLIDES");
      put({ courseId, lessonId, lessonTitle, buildId: file.id, format: file.kind === "SLIDES" ? "slides" : "pdf", destination: { mode: "download" },
        state: { kind: "done", attached: true, pdfUrl: file.files.pdfUrl, pptxUrl: slides?.files.pptxUrl } });
    }
    setDialog({ format: running?.format ?? format, buildId });
  };

  const close = () => {
    if (job && !running) drop(lessonId);
    setDialog(null);
    setStartFailed(false);
  };

  const confirm = async ({ destination }: { voice: string; destination: Destination }) => {
    if (!dialog || dialog.format === "video") return;
    setStartFailed(false);
    try {
      let buildId = dialog.buildId;
      if (!buildId) {
        await flush();
        buildId = (await actions.start.mutateAsync({ kind: KIND[dialog.format], draftId: draft.id }))?.id;
      }
      if (buildId) put({ courseId, lessonId, lessonTitle, buildId, format: dialog.format, destination, sectionId: here?.sectionId, state: { kind: "working" } });
    } catch {
      setStartFailed(true);
    }
  };

  const percent = builds.find((build) => build.id === job?.buildId)?.percent ?? 0;
  const phase: ExportPhase =
    startFailed ? { kind: "failed", reason: "start" }
    : !job ? { kind: "idle" }
    : job.state.kind === "done" ? job.state
    : job.state.kind === "failed" ? { kind: "failed", reason: job.state.reason }
    : { kind: "working", percent };

  const node: ReactNode = dialog ? (
    <ExportDialog
      format={dialog.format}
      courseId={courseId}
      lessonId={lessonId}
      lessonTitle={lessonTitle}
      lessonType={draft.lessonType}
      scenes={scenes}
      style={courseStyle?.style}
      lessonSet={draft.layoutSet}
      assets={courseStyle?.assets}
      plan={planOf(buildsQuery.data?.allowance)}
      voice={voiceId}
      readingLessons={readingLessons}
      phase={phase}
      made={!!dialog.buildId}
      busy={actions.start.isPending}
      onShowScene={close}
      onConfirm={(options) => void confirm(options)}
      onClose={close}
      onDone={close}
    />
  ) : null;
  return {
    plan: planOf(buildsQuery.data?.allowance),
    open,
    dialog: node,
    /** the file in the making, for the foot */
    running: running ? { format: running.format, percent } : null,
    made: latest ? { id: latest.id, format: latest.kind === "SLIDES" ? "slides" as const : "pdf" as const } : null,
  };
}
