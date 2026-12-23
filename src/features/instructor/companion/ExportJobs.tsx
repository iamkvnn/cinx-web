import { useEffect, useEffectEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { AiLessonBuild } from "@/shared/api/endpoints/ai-build-api";
import { LessonApi } from "@/shared/api/endpoints/course-api";
import { studioKeys } from "../lib/studio-keys";
import { useAiBuilds, useBuildActions } from "../lesson-ai/queries";
import { useExportJobs, type ExportJob } from "./export-jobs";
import { useCompanionCourse } from "./use-course";

/** Follows every file being made and attaches it where the instructor chose, on whatever page they are by then. */
export function ExportJobs() {
  const jobs = useExportJobs((s) => s.jobs);
  return Object.values(jobs).map((job) => <Follow key={job.buildId} job={job} />);
}

function Follow({ job }: { job: ExportJob }) {
  const { t } = useTranslation("studio");
  const { courseId, lessonId, buildId } = job;
  const { toast, refreshCurriculum, refreshReadiness } = useCompanionCourse(courseId);
  const queryClient = useQueryClient();
  const build = useAiBuilds(courseId, lessonId, true, buildId).data?.builds.find((item) => item.id === buildId);
  const actions = useBuildActions(courseId, lessonId);
  const settle = useExportJobs((s) => s.settle);

  const say = (text: string, tone: "info" | "error") => {
    if (useExportJobs.getState().shown !== lessonId) toast(text, tone);
  };

  const attach = async (ready: AiLessonBuild) => {
    // read from the store: a second effect run must not attach twice
    if (useExportJobs.getState().jobs[lessonId]?.state.kind !== "working") return;
    if (job.destination.mode === "download") {
      say(t("lessonAi.fileReady"), "info");
      settle(job, { kind: "done", attached: false, pdfUrl: ready.files.pdfUrl, pptxUrl: ready.files.pptxUrl });
      return;
    }
    settle(job, { kind: "attaching" });
    try {
      let targetLessonId: string | undefined;
      if (job.destination.mode === "existing") targetLessonId = job.destination.lessonId;
      if (job.destination.mode === "new" && job.sectionId) {
        const created = await LessonApi.createLesson(courseId, job.sectionId, { title: job.lessonTitle, lessonType: "ARTICLE", isPreview: false });
        targetLessonId = created.data?.id;
      }
      const attached = await actions.attach.mutateAsync({ buildId, ...(targetLessonId ? { targetLessonId } : {}), ...("replace" in job.destination && job.destination.replace ? { replace: true } : {}) });
      // what attaching changed: the lesson's media, the curriculum, the readiness ring
      await Promise.all([queryClient.invalidateQueries({ queryKey: studioKeys.editor(courseId) }), refreshCurriculum()]);
      refreshReadiness();
      say(t(job.format === "pdf" ? "lessonAi.attachedPdf" : "lessonAi.attachedSlides"), "info");
      settle(job, { kind: "done", attached: true, pdfUrl: attached?.files.pdfUrl ?? ready.files.pdfUrl, pptxUrl: attached?.files.pptxUrl ?? ready.files.pptxUrl });
    } catch {
      say(t("lessonAi.attachFailed"), "error");
      settle(job, { kind: "failed", reason: "attach" });
    }
  };

  const follow = useEffectEvent(() => {
    if (!build || job.state.kind !== "working") return;
    if (build.status === "READY") void attach(build);
    else if (build.status === "FAILED" || build.status === "CANCELLED") settle(job, { kind: "failed", reason: "build" });
  });
  const status = build?.status;
  useEffect(() => follow(), [status]);
  return null;
}
