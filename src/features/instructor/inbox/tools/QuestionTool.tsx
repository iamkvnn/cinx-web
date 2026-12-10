import { useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowBigUp, MessageCircleQuestionMark, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseQnAApi } from "@/shared/api/endpoints/social-api";
import type { BatchAnswerResult, InstructorLessonQuestion } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { studioKeys, useStudioRefresh } from "../../lib/studio-keys";
import { agoLabel } from "../../lib/studio-format";
import { btn, checkHit } from "../../ui/classes";
import { Avatar } from "../../ui/StudioBits";
import { useLessonQuestions, useMyLessonAnswers } from "../inbox-data";
import { AnswerComposer } from "./AnswerComposer";
import { ToolHeader } from "./ToolHeader";
import type { ToolProps } from "./tool-props";
import { groupTitle } from "../use-count-label";

const box = "size-4 shrink-0 rounded border-[1.5px] border-line-strong text-brand focus:ring-brand/30";

/**
 * Câu hỏi (sg-studio ?q): the unanswered questions of one lesson, most "người cùng hỏi" first. Tick the ones one
 * answer covers and send it once: each question gets its own instructor answer (POST …/answers/batch), each asker
 * is notified. No similarity model: grouping is by lesson and upvotes, the ticks are the teacher's.
 */
export function QuestionTool({ group, now, onFinished }: ToolProps) {
  const { t } = useTranslation("studio");
  const queryClient = useQueryClient();
  const refresh = useStudioRefresh();
  const lessonId = group.targetId;
  const questions = useLessonQuestions(lessonId);
  const past = useMyLessonAnswers(lessonId);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<{ ok: number; n: number; names: string[] } | null>(null);
  const [focusSignal, setFocusSignal] = useState(0);
  const [answeredHere, setAnsweredHere] = useState(0);

  const list = (questions.data ?? []).filter((q) => !q.answered);
  const selected = list.filter((q) => picked.has(q.id));
  const askers = new Set(selected.map((q) => q.userId)).size;
  const lessonTitle = list[0]?.lessonTitle ?? group.title;
  const allPicked = list.length > 0 && selected.length === list.length;

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function send(content: string, aiAssisted: boolean): Promise<BatchAnswerResult> {
    const ids = selected.map((q) => q.id);
    let result: BatchAnswerResult;
    // all-or-nothing on the server (contract § Changes 5): a failure means none was posted
    try {
      result = (await CourseQnAApi.answerBatch({ questionIds: ids, content, aiAssisted })).data ?? { results: [] };
    } catch {
      result = { results: ids.map((questionId) => ({ questionId, answerId: null, ok: false, error: "NETWORK" })) };
    }
    const okIds = new Set(result.results.filter((r) => r.ok).map((r) => r.questionId));
    const failedIds = ids.filter((id) => !okIds.has(id));
    setPicked(new Set(failedIds));
    setFailed(failedIds.length ? { ok: okIds.size, n: ids.length, names: list.filter((q) => failedIds.includes(q.id)).map((q) => q.learnerName) } : null);
    if (okIds.size) {
      setAnsweredHere((n) => n + okIds.size);
      queryClient.setQueryData<InstructorLessonQuestion[]>(studioKeys.questions(lessonId), (old) => old?.filter((q) => !okIds.has(q.id)));
      void queryClient.invalidateQueries({ queryKey: studioKeys.myAnswers(lessonId) });
      void refresh();
      if (list.every((q) => okIds.has(q.id))) onFinished();
    }
    return result;
  }

  const header = (
    <ToolHeader
      kind="QUESTIONS"
      title={groupTitle(group, t)}
      focusKey={group.key}
      subtitle={
        <>
          {group.courseTitle} · {t("questions.unanswered", { n: list.length })} ·{" "}
          <Link to={`/learning/${group.courseId}?lessonId=${lessonId}`} className="font-bold text-brand hover:underline">{t("tool.openLesson")}</Link>
        </>
      }
      progress={{ label: t("tool.progressAnswer", { done: answeredHere, total: answeredHere + list.length }), value: answeredHere / Math.max(1, answeredHere + list.length) }}
    />
  );

  if (questions.isPending) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        {header}
        <div className="grid gap-3.5 p-[22px]">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      </section>
    );
  }
  if (questions.isError) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        {header}
        <StateCard tone="error" icon={<RotateCcw />} title={t("tool.loadError")} actions={<button type="button" onClick={() => void questions.refetch()} className={btn("ghost")}>{t("common.retry")}</button>} />
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      {header}
      <div className="flex min-h-0 flex-1 flex-col max-md:overflow-y-auto">
        <div className="flex flex-col gap-3.5 px-[22px] py-[18px] md:min-h-0 md:flex-1 md:overflow-y-auto">
        {list.length === 0 ? (
          <StateCard icon={<MessageCircleQuestionMark />} title={t("questions.none")} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-medium text-fg-subtle">
              <label className={checkHit}>
                <input
                  type="checkbox"
                  checked={allPicked}
                  onChange={() => setPicked(allPicked ? new Set() : new Set(list.map((q) => q.id)))}
                  aria-label={t("questions.pickAll")}
                  className={box}
                />
              </label>
              <span className="min-w-0">{t("questions.tickHint")}</span>
              <span className="flex-1" />
              <span className="min-w-0 font-bold text-fg-muted">{t("questions.sortUpvotes")}</span>
            </div>
            {list.map((q) => {
              const on = picked.has(q.id);
              const labelId = `q-${q.id}`;
              return (
                <article
                  key={q.id}
                  className={cn(
                    "grid grid-cols-[16px_32px_minmax(0,1fr)] items-start gap-3 rounded-xl md:grid-cols-[16px_32px_minmax(0,1fr)_auto] bg-surface p-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]",
                    on && "bg-[color-mix(in_srgb,var(--color-brand)_4%,var(--color-surface))] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-brand)_45%,var(--color-line))]",
                  )}
                >
                  <label className={cn(checkHit, "mt-1")}><input type="checkbox" checked={on} onChange={() => toggle(q.id)} aria-labelledby={labelId} className={box} /></label>
                  <Avatar src={q.learnerAvatarUrl} name={q.learnerName} size={32} />
                  <div className="min-w-0">
                    <b id={labelId} className="text-sm font-extrabold leading-snug">{q.title}</b>
                    <p className="m-0 mb-1.5 mt-1 whitespace-pre-line text-[13.5px] font-medium leading-relaxed text-fg-muted">{q.content}</p>
                    <small className="text-xs font-medium text-fg-subtle">
                      {q.learnerName} · {agoLabel(q.createdAt, now, t)}
                      {q.upvoteCount ? (
                        <>
                          {" · "}
                          <span className="inline-flex items-center gap-[3px] font-extrabold text-[#6d28d9] [&_svg]:size-[13px]">
                            <ArrowBigUp aria-hidden />
                            {t("questions.sameQuestion", { n: q.upvoteCount })}
                          </span>
                        </>
                      ) : null}
                    </small>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPicked(new Set([q.id]));
                      setFocusSignal((n) => n + 1);
                    }}
                    className={btn("ghost", "sm", "max-md:col-start-3 max-md:justify-self-start")}
                  >
                    {t("questions.answerOne")}
                  </button>
                </article>
              );
            })}
            {failed ? (
              <p role="alert" className="m-0 flex flex-wrap items-center gap-1.5 rounded-[10px] bg-warn-subtle px-3 py-2 text-xs font-bold text-warn-strong">
                {t("questions.partial", { ok: failed.ok, n: failed.n })} · {t("questions.partialNames", { names: failed.names.join(", ") })}
              </p>
            ) : null}
          </>
        )}
        </div>
        {list.length > 0 ? (
          <div className="flex-none px-[22px] pb-[18px] pt-1.5">
            <AnswerComposer
              questionIds={selected.map((q) => q.id)}
              notifyCount={askers}
              pastAnswers={past.data ?? []}
              onSend={send}
              lessonLink={{ courseId: group.courseId, lessonId, title: lessonTitle }}
              now={now}
              focusSignal={focusSignal}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
