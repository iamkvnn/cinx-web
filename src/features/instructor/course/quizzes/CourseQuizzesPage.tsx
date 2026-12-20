import { Link, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { CloudOff, ListChecks, Pencil, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { InstructorCoursesApi } from "@/shared/api/endpoints/instructor-courses-api";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { QuizEssayGrader } from "../../inbox/tools/QuizEssayGrader";
import { studioKeys } from "../../lib/studio-keys";
import { integer } from "../../lib/studio-format";
import { useNow } from "../../lib/use-now";
import { btn } from "../../ui/classes";
import { useCourse } from "../course-context";
import { QUIZ_COLS, QuizTable } from "./QuizTable";

const blank = "grid justify-items-center gap-2.5 px-6 py-16 text-center [&>svg]:size-10 [&>svg]:text-line-strong";

/** Quiz of one course (kz-course ?quiz): one row per quiz in course order; ?quiz=<lessonId> expands one. */
export function CourseQuizzesPage() {
  const { t, i18n } = useTranslation("studio");
  const course = useCourse();
  const [params, setParams] = useSearchParams();
  const open = params.get("quiz");
  const grade = params.get("grade");
  const now = useNow();
  const quizzes = useQuery({
    queryKey: studioKeys.quizzes(course.id),
    queryFn: async ({ signal }) => (await InstructorCoursesApi.quizzes(course.id, { signal })).data ?? [],
    staleTime: 60_000,
    retry: false,
  });
  const list = [...(quizzes.data ?? [])].sort((a, b) => a.position - b.position);

  function toggle(lessonId: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (next.get("quiz") === lessonId) next.delete("quiz");
        else next.set("quiz", lessonId);
        next.delete("grade");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  /** ?quiz=<lessonId>&grade=<sessionId> opens the grader drawer; null closes it. */
  function setGrade(lessonId: string, sessionId: string | null) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("quiz", lessonId);
        if (sessionId) next.set("grade", sessionId);
        else next.delete("grade");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  const grading = grade ? list.find((q) => q.lessonId === open) : undefined;

  let body;
  if (quizzes.isPending) {
    body = (
      <div aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cn(QUIZ_COLS, "min-h-14 border-b border-line")}>
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-8 justify-self-end" />
            <Skeleton className="h-3 w-10 justify-self-end" />
            <Skeleton className="h-3 w-8 justify-self-end" />
            <Skeleton className="h-3 w-10 justify-self-end" />
            <span />
          </div>
        ))}
      </div>
    );
  } else if (quizzes.isError) {
    body = (
      <div role="alert" className={blank}>
        <CloudOff aria-hidden strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("course.quiz.error")}</b>
        <button type="button" onClick={() => void quizzes.refetch()} className={btn("ghost", "md", "mt-1.5")}><RefreshCw aria-hidden />{t("common.retry")}</button>
      </div>
    );
  } else if (!list.length) {
    body = (
      <div className={blank}>
        <ListChecks aria-hidden strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("course.quiz.empty")}</b>
        {course.lifecycle === "LIVE" ? null : <p className="m-0 max-w-md text-sm text-fg-muted">{t("course.quiz.emptyDraft")}</p>}
        <Link to={`/instructor/courses/edit/${course.id}`} className={btn("ghost", "md", "mt-1.5")}><Pencil aria-hidden />{t("course.quiz.emptyText")}</Link>
      </div>
    );
  } else {
    body = <QuizTable courseId={course.id} quizzes={list} open={open} onToggle={toggle} grading={grade} onGrade={(lessonId, sessionId) => setGrade(lessonId, sessionId)} now={now} />;
  }

  return (
    <div className="px-7 pb-10 pt-[18px] max-md:px-4">
      <div className="mb-[18px] flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[22px] font-bold leading-tight">{t("course.quiz.title")}</h1>
        {quizzes.data ? <span className="text-[13px] font-normal text-fg-subtle">{t("course.quiz.sub", { n: integer(list.length, i18n.language), count: list.length })}</span> : null}
      </div>
      {body}
      {grading ? (
        <QuizEssayGrader
          key={grading.lessonId}
          layout="drawer"
          courseId={course.id}
          courseTitle={course.title}
          lessonId={grading.lessonId}
          quizTitle={grading.title}
          expected={grading.pendingEssays}
          now={now}
          sessionId={grade}
          onSessionChange={(sessionId) => setGrade(grading.lessonId, sessionId)}
          onFinished={() => setGrade(grading.lessonId, null)}
          onClose={() => setGrade(grading.lessonId, null)}
        />
      ) : null}
    </div>
  );
}
