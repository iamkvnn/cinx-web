import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronDown, ChevronUp, Flag, Reply, Send, ThumbsUp, Trash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseQnAApi } from "@/shared/api/endpoints/social-api";
import { cn } from "@/shared/lib/utils";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import type { AnswerDto, QuestionDto } from "@/shared/types";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Textarea } from "@/shared/ui/Field";
import { AiAssistedChip } from "@/shared/ui/learn/AiAssistedChip";
import { Markdown } from "@/shared/ui/Markdown";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { Tooltip } from "@/shared/ui/Tooltip";
import { createAnswerAction, deleteAnswerAction, deleteQuestionAction, upvoteAnswerAction, upvoteQuestionAction } from "../api/social";
import { ago, exactTime } from "../lib/qna-time";
import { Byline, PostAction } from "./qna-bits";

const OLDEST_FIRST = '{"createdAt":"ASC"}';

export type QnaReportTarget = { kind: "question" | "answer"; id: string };

interface QnaThreadProps {
  question: QuestionDto;
  courseId: string;
  currentUserId: string | null;
  compact?: boolean;
  onBack: () => void;
  /** The question as it now stands (a vote, an answer), or null once it is deleted. */
  onQuestion: (q: QuestionDto | null) => void;
  onReport: (target: QnaReportTarget) => void;
}

/** One question with its answers, each answer's replies, and the box to answer. */
export function QnaThread({ question, courseId, currentUserId, compact, onBack, onQuestion, onReport }: QnaThreadProps) {
  const { t, i18n } = useTranslation("player");
  const client = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const answers = useQuery({
    queryKey: ["qna", courseId, "answers", question.id],
    enabled: Boolean(question.id),
    queryFn: async () => (await CourseQnAApi.getAnswersForQuestion(question.id!, { page: 1, size: 50, sort: OLDEST_FIRST })).data ?? [],
  });
  const refresh = () => client.invalidateQueries({ queryKey: ["qna", courseId] });
  const mine = !!currentUserId && question.userId === currentUserId;
  const lang = i18n.language;

  async function upvote() {
    if (!question.id) return;
    const res = await upvoteQuestionAction(question.id);
    if (!res.success) return void addToast(t("qna.failed"), "error");
    onQuestion({ ...question, hasUpvoted: !question.hasUpvoted, upvoteCount: (question.upvoteCount ?? 0) + (question.hasUpvoted ? -1 : 1) });
    void refresh();
  }

  async function remove() {
    if (!question.id || !(await confirm({ title: t("qna.confirmDeleteQ"), message: t("qna.confirmText"), confirmText: t("qna.delete"), cancelText: t("qna.cancel"), type: "danger" }))) return;
    const res = await deleteQuestionAction(question.id);
    if (!res.success) return void addToast(t("qna.failed"), "error");
    onQuestion(null);
    void refresh();
  }

  async function answer(e: FormEvent) {
    e.preventDefault();
    if (!question.id || !text.trim() || busy) return;
    setBusy(true);
    const res = await createAnswerAction({ questionId: question.id, content: text.trim() });
    setBusy(false);
    if (!res.success) return void addToast(t("qna.failed"), "error");
    setText("");
    onQuestion({ ...question, answersCount: (question.answersCount ?? 0) + 1 });
    void refresh();
  }

  const list = answers.data ?? [];
  return (
    <div className={cn("flex flex-col font-learn", compact ? "gap-3" : "gap-4")}>
      <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 self-start"><ArrowLeft aria-hidden />{t("qna.back")}</Button>
      <article className="grid gap-2">
        <Byline user={question.user} fallback={t("qna.anonymous")} when={ago(t, lang, question.createdAt)} title={exactTime(lang, question.createdAt)} compact={compact} />
        <h3 className="m-0 text-lg font-extrabold leading-snug text-fg">{question.title}</h3>
        {question.content ? <p className="m-0 whitespace-pre-line text-base leading-relaxed text-fg-muted">{question.content}</p> : null}
        <div className="-ml-2 flex flex-wrap gap-1">
          <PostAction aria-pressed={Boolean(question.hasUpvoted)} onClick={() => void upvote()}><ThumbsUp aria-hidden />{t("qna.upvote", { n: question.upvoteCount ?? 0 })}</PostAction>
          {mine ? (
            <PostAction onClick={() => void remove()} className="hover:text-bad-strong"><Trash aria-hidden />{t("qna.delete")}</PostAction>
          ) : (
            <PostAction onClick={() => question.id && onReport({ kind: "question", id: question.id })}><Flag aria-hidden />{t("qna.report")}</PostAction>
          )}
        </div>
      </article>

      <h4 className="m-0 border-t border-line pt-3 text-xs font-extrabold uppercase tracking-wide text-fg-subtle">{t("qna.answers", { n: answers.data?.length ?? question.answersCount ?? 0 })}</h4>
      {answers.isPending ? (
        <div className="grid gap-2.5" aria-busy="true">{[0, 1].map((i) => <Skeleton key={i} className="h-24 rounded-md" />)}</div>
      ) : answers.isError ? (
        <LoadFailed text={t("qna.answersError")} retry={t("qna.retry")} onRetry={() => void answers.refetch()} />
      ) : list.length === 0 ? (
        <p className="m-0 text-sm italic text-fg-subtle">{t("qna.noThread")}</p>
      ) : (
        <ol className="m-0 grid list-none gap-2.5 p-0">
          {list.map((a) => (
            <li key={a.id}>
              <AnswerItem answer={a} question={question} courseId={courseId} currentUserId={currentUserId} compact={compact} onReport={onReport} onChanged={() => void refresh()} />
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={(e) => void answer(e)} className="flex items-end gap-2 rounded-md bg-surface p-2 shadow-xs ring-1 ring-line-strong focus-within:ring-2 focus-within:ring-brand/40">
        <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("qna.answerPlaceholder")} aria-label={t("qna.answerPlaceholder")}
          className="min-h-0 flex-1 resize-none bg-transparent px-1.5 py-1 shadow-none focus:ring-0" />
        <Tooltip content={t("qna.answer")}>
          <Button type="submit" variant="tactile" size="icon" aria-label={t("qna.answer")} disabled={!text.trim()} loading={busy}>{busy ? null : <Send aria-hidden />}</Button>
        </Tooltip>
      </form>
    </div>
  );
}

function LoadFailed({ text, retry, onRetry }: { text: string; retry: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-sm font-semibold text-bad-strong">
      {text}
      <Button variant="secondary" size="sm" onClick={onRetry}>{retry}</Button>
    </div>
  );
}

/** One answer: its votes, the asker's "helped me", its replies on request, and a reply box. */
function AnswerItem({ answer: a, question, courseId, currentUserId, compact, onReport, onChanged }: {
  answer: AnswerDto; question: QuestionDto; courseId: string; currentUserId: string | null; compact?: boolean;
  onReport: (target: QnaReportTarget) => void; onChanged: () => void;
}) {
  const { t, i18n } = useTranslation("player");
  const client = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const [showReplies, setShowReplies] = useState(false);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [helped, setHelped] = useState(Boolean(a.markedHelpfulByCurrentUser));
  const lang = i18n.language;
  const mine = !!currentUserId && a.userId === currentUserId;
  // the asker tells who helped; a vote is everyone's
  const asker = !!currentUserId && question.userId === currentUserId && !mine;
  const replies = useQuery({
    queryKey: ["qna", courseId, "replies", a.id],
    enabled: showReplies && Boolean(a.id),
    queryFn: async () => (await CourseQnAApi.getReplies(a.id!, { page: 1, size: 50, sort: OLDEST_FIRST })).data ?? [],
  });
  const count = replies.data?.length ?? a.repliesCount ?? 0;

  async function toggleHelpful() {
    if (!a.id) return;
    const on = !helped;
    setHelped(on);
    try {
      await (on ? CourseQnAApi.markAnswerHelpful(a.id) : CourseQnAApi.unmarkAnswerHelpful(a.id));
    } catch {
      setHelped(!on);
      addToast(t("qna.failed"), "error");
    }
  }

  async function remove(item: AnswerDto) {
    if (!item.id || !(await confirm({ title: t("qna.confirmDeleteA"), message: t("qna.confirmText"), confirmText: t("qna.delete"), cancelText: t("qna.cancel"), type: "danger" }))) return;
    const res = await deleteAnswerAction(item.id);
    if (!res.success) return void addToast(t("qna.failed"), "error");
    onChanged();
  }

  async function reply(e: FormEvent) {
    e.preventDefault();
    if (!question.id || !a.id || !text.trim() || busy) return;
    setBusy(true);
    const res = await createAnswerAction({ questionId: question.id, parentAnswerId: a.id, content: text.trim() });
    setBusy(false);
    if (!res.success) return void addToast(t("qna.failed"), "error");
    setText("");
    setReplying(false);
    setShowReplies(true);
    void client.invalidateQueries({ queryKey: ["qna", courseId, "replies", a.id] });
    onChanged();
  }

  const name = a.user?.name || t("qna.anonymous");
  return (
    <div className={cn("rounded-md p-3.5", a.isInstructorAnswer ? "border-l-4 border-ok bg-ok-subtle" : "bg-surface shadow-xs ring-1 ring-line")}>
      <Byline user={a.user} fallback={t("qna.anonymous")} when={ago(t, lang, a.createdAt)} title={exactTime(lang, a.createdAt)} compact={compact}>
        {a.isInstructorAnswer ? <Badge tone="ok" size="sm">{t("qna.instructor")}</Badge> : null}
        {a.aiAssisted ? <AiAssistedChip /> : null}
      </Byline>
      <div className="mt-1.5 text-base leading-relaxed text-fg-muted [&_p]:!m-0 [&_p]:!text-base [&_p]:!leading-relaxed [&_p]:!text-fg-muted">
        <Markdown text={a.content ?? ""} />
      </div>
      <div className="-ml-2 mt-1.5 flex flex-wrap gap-1">
        <PostAction aria-pressed={Boolean(a.hasUpvoted)} aria-label={t("qna.upvoteLabel")} onClick={() => a.id && void upvoteAnswerAction(a.id).then(onChanged)}><ThumbsUp aria-hidden />{a.upvoteCount ?? 0}</PostAction>
        {asker && (
          <Tooltip content={t("qna.helpfulHint")}>
            <PostAction aria-pressed={helped} onClick={() => void toggleHelpful()} className={cn(helped && "bg-ok-subtle text-ok-strong aria-pressed:text-ok-strong")}><Check aria-hidden />{helped ? t("qna.helpfulOn") : t("qna.helpful")}</PostAction>
          </Tooltip>
        )}
        <PostAction aria-expanded={replying} onClick={() => setReplying((r) => !r)}><Reply aria-hidden />{t("qna.reply")}</PostAction>
        {count > 0 && (
          <PostAction aria-expanded={showReplies} onClick={() => setShowReplies((s) => !s)}>
            {showReplies ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}{showReplies ? t("qna.hideReplies") : t("qna.showReplies", { n: count })}
          </PostAction>
        )}
        <span className="flex-1" />
        {mine ? (
          <PostAction onClick={() => void remove(a)} className="hover:text-bad-strong"><Trash aria-hidden />{t("qna.delete")}</PostAction>
        ) : (
          <PostAction onClick={() => a.id && onReport({ kind: "answer", id: a.id })}><Flag aria-hidden />{t("qna.report")}</PostAction>
        )}
      </div>

      {showReplies && (
        <ol className="m-0 mt-2 grid list-none gap-3 border-l-2 border-line py-1 pl-3">
          {replies.isError ? <li><LoadFailed text={t("qna.repliesError")} retry={t("qna.retry")} onRetry={() => void replies.refetch()} /></li> : null}
          {replies.isPending ? <li><Skeleton className="h-12 rounded-sm" /></li> : (replies.data ?? []).map((r) => (
            <li key={r.id} className="grid gap-1">
              <Byline user={r.user} fallback={t("qna.anonymous")} when={ago(t, lang, r.createdAt)} title={exactTime(lang, r.createdAt)} compact>
                {r.isInstructorAnswer ? <Badge tone="ok" size="sm">{t("qna.instructor")}</Badge> : null}
              </Byline>
              <div className="text-sm leading-relaxed text-fg-muted [&_p]:!m-0 [&_p]:!text-sm [&_p]:!leading-relaxed [&_p]:!text-fg-muted"><Markdown text={r.content ?? ""} /></div>
              <div className="-ml-2 flex gap-1">
                <PostAction aria-pressed={Boolean(r.hasUpvoted)} aria-label={t("qna.upvoteLabel")} onClick={() => r.id && void upvoteAnswerAction(r.id).then(() => replies.refetch())}><ThumbsUp aria-hidden />{r.upvoteCount ?? 0}</PostAction>
                {currentUserId && r.userId === currentUserId ? (
                  <PostAction onClick={() => void remove(r)} className="hover:text-bad-strong"><Trash aria-hidden />{t("qna.delete")}</PostAction>
                ) : (
                  <PostAction onClick={() => r.id && onReport({ kind: "answer", id: r.id })}><Flag aria-hidden />{t("qna.report")}</PostAction>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {replying && (
        <form onSubmit={(e) => void reply(e)} className="mt-2 flex items-end gap-2 rounded-md bg-surface p-1.5 ring-1 ring-line-strong focus-within:ring-2 focus-within:ring-brand/40">
          <Textarea autoFocus rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("qna.replyTo", { name })} aria-label={t("qna.replyTo", { name })}
            className="min-h-0 flex-1 resize-none bg-transparent px-1.5 py-1 text-sm shadow-none focus:ring-0" />
          <Tooltip content={t("qna.replySend")}>
            <Button type="submit" variant="primary" size="iconSm" aria-label={t("qna.replySend")} disabled={!text.trim()} loading={busy}>{busy ? null : <Send aria-hidden />}</Button>
          </Tooltip>
        </form>
      )}
    </div>
  );
}
