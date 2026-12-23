import { create } from "zustand";
import type { Destination } from "../lesson-ai/ExportDialog";

/** One file being made for a reading lesson; kept outside the dialog so closing it does not stop the work. */
export interface ExportJob {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  buildId: string;
  format: "pdf" | "slides";
  destination: Destination;
  /** where a new reading lesson goes, read while the lesson was on screen */
  sectionId?: string;
  state: { kind: "working" } | { kind: "attaching" } | { kind: "done"; attached: boolean; pdfUrl?: string; pptxUrl?: string } | { kind: "failed"; reason: "build" | "attach" };
}

type ExportJobs = {
  /** by the lesson the draft belongs to */
  jobs: Record<string, ExportJob>;
  /** the lesson whose export dialog is open: it says the result itself */
  shown: string | null;
  show: (lessonId: string | null) => void;
  put: (job: ExportJob) => void;
  settle: (job: ExportJob, state: ExportJob["state"]) => void;
  drop: (lessonId: string) => void;
};

export const useExportJobs = create<ExportJobs>()((set) => ({
  jobs: {},
  shown: null,
  show: (shown) => set({ shown }),
  put: (job) => set(({ jobs }) => ({ jobs: { ...jobs, [job.lessonId]: job } })),
  // a job replaced meanwhile keeps its own state
  settle: (job, state) => set(({ jobs }) => (jobs[job.lessonId]?.buildId === job.buildId
    ? { jobs: { ...jobs, [job.lessonId]: { ...jobs[job.lessonId]!, state } } } : { jobs })),
  drop: (lessonId) => set(({ jobs }) => {
    const rest = { ...jobs };
    delete rest[lessonId];
    return { jobs: rest };
  }),
}));
