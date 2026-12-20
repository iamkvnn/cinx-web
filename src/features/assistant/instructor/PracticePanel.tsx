import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader, WandSparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { InstructorCoursesApi } from "@/shared/api/endpoints/instructor-courses-api";
import type { PendingAction, PracticeJob } from "@/shared/types";
import { Select, SelectItem } from "@/shared/ui/Field";
import { InstructorActionCard } from "./InstructorActionCard";

/** Practice questions for a quiz: start a job, then approve, edit or dismiss each question as it arrives. */
export function PracticePanel({ courseId, quizLessonId: fixedQuiz }: { courseId: string; quizLessonId?: string }) {
  const { t } = useTranslation("assistant");
  const { t: ts } = useTranslation("studio");
  const queryClient = useQueryClient();
  const [picked, setQuizLessonId] = useState("");
  const quizLessonId = fixedQuiz ?? picked;
  const [count, setCount] = useState(5);
  const [topic, setTopic] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const quizzes = useQuery({
    queryKey: ["instructor", "course", courseId, "quizzes"],
    queryFn: async ({ signal }) => (await InstructorCoursesApi.quizzes(courseId, { signal })).data ?? [],
    enabled: !fixedQuiz,
  });
  const jobsKey = ["assistant", "practice-jobs", courseId];
  const jobs = useQuery({
    queryKey: jobsKey,
    queryFn: ({ signal }) => AssistantApi.practiceJobs(courseId, { signal }),
    refetchInterval: (q) => (q.state.data?.items.some((j) => j.status === "QUEUED" || j.status === "RUNNING") ? 4000 : false),
  });
  const latest = jobs.data?.items[0];

  async function start() {
    if (!quizLessonId) return;
    setError(null);
    setStarting(true);
    try {
      await AssistantApi.startPracticeJob(courseId, { quizLessonId, count, topic: topic.trim() || null });
      await queryClient.invalidateQueries({ queryKey: jobsKey });
    } catch (e) {
      const code = toApiError(e)?.code;
      setError(code === "QUOTA_EXCEEDED" ? t("instructor.practice.noCredits") : t("instructor.failed"));
    } finally {
      setStarting(false);
    }
  }

  return (
    <section aria-label={t("instructor.practice.title")} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <p className="m-0 text-xs font-semibold leading-snug text-fg-muted">{t("instructor.practice.hint")}</p>
      {!fixedQuiz && quizzes.isError ? (
        <div role="alert" className="flex items-center justify-between gap-2 text-xs font-bold text-bad">
          {ts("practiceLoad.quizzesError")}
          <button type="button" onClick={() => void quizzes.refetch()} className="shrink-0 text-brand hover:underline">{ts("common.retry")}</button>
        </div>
      ) : null}
      {fixedQuiz ? null : <label className="flex flex-col gap-1 text-xs font-bold text-fg-subtle">{t("instructor.practice.quiz")}
        <Select value={quizLessonId} onValueChange={setQuizLessonId} aria-label={t("instructor.practice.quiz")} placeholder={quizzes.isPending ? t("instructor.practice.loadingQuizzes") : t("instructor.practice.pickQuiz")} className="rounded-xl px-2 text-sm font-semibold shadow-none ring-1 ring-inset ring-line-strong">
          {(quizzes.data ?? []).map((q) => <SelectItem key={q.lessonId} value={q.lessonId}>{q.title}</SelectItem>)}
        </Select>
      </label>}
      <span className="flex gap-2">
        <label className="flex w-24 flex-col gap-1 text-xs font-bold text-fg-subtle">{t("instructor.practice.count")}
          <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
            className="h-10 rounded-xl bg-surface px-2 text-[13px] font-semibold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]" />
        </label>
        <label className="flex flex-1 flex-col gap-1 text-xs font-bold text-fg-subtle">{t("instructor.practice.topic")}
          <input value={topic} maxLength={300} placeholder={t("instructor.practice.topicPlaceholder")} onChange={(e) => setTopic(e.target.value)}
            className="h-10 rounded-xl bg-surface px-2 text-[13px] font-semibold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]" />
        </label>
      </span>
      <button type="button" disabled={!quizLessonId || starting} onClick={() => void start()}
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand text-[13px] font-extrabold text-on-brand disabled:opacity-60">
        {starting ? <Loader aria-hidden className="size-4 animate-spin" /> : <WandSparkles aria-hidden className="size-4" />}{t("instructor.practice.start")}
      </button>
      {error ? <small role="alert" className="text-xs font-bold text-bad">{error}</small> : null}
      {latest ? <JobQueue key={latest.id} job={latest} /> : null}
    </section>
  );
}

function JobQueue({ job }: { job: PracticeJob }) {
  const { t } = useTranslation("assistant");
  const running = job.status === "QUEUED" || job.status === "RUNNING";
  const queue = useQuery({
    queryKey: ["assistant", "practice-queue", job.sessionId],
    queryFn: ({ signal }) => AssistantApi.pendingActions({ sessionId: job.sessionId, status: "PENDING" }, { signal }),
    refetchInterval: running ? 4000 : false,
  });
  // the queue lists only PENDING; a decided card stays so its outcome, a failure above all, remains on screen
  const [decided, setDecided] = useState<PendingAction<unknown>[]>([]);
  const pending = queue.data?.items ?? [];
  const items = [...pending, ...decided.filter((d) => !pending.some((p) => p.id === d.id))]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="flex flex-col gap-1">
      <small role="status" className="text-xs font-bold text-fg-subtle">
        {running ? t("instructor.practice.running", { produced: job.produced, requested: job.requested })
          : t(`instructor.practice.status.${job.status}`, { produced: job.produced, requested: job.requested })}
      </small>
      {items.map((action) => <InstructorActionCard key={action.id} action={action} onDecided={() => setDecided((list) => [...list, action])} />)}
    </div>
  );
}
