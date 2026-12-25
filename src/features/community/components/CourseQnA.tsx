import { useEffect, useState, type FormEvent } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Lock, MessageSquare, MessagesSquare, Search, SearchX, ThumbsUp, WifiOff, Flag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { CourseQnAApi } from "@/shared/api/endpoints/social-api";
import { toApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { QuestionDto } from "@/shared/types";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/Button";
import { Chip } from "@/shared/ui/Chip";
import { Input, Select, SelectItem, Textarea } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { LoadMore } from "@/shared/ui/Pagination";
import { Tooltip } from "@/shared/ui/Tooltip";
import { createQuestionAction, upvoteQuestionAction } from "../api/social";
import { ago, exactTime } from "../lib/qna-time";
import { PostAction, QnaReportDialog } from "./qna-bits";
import { QnaThread, type QnaReportTarget } from "./QnaThread";

const PAGE = 10;
// learning ignores shorter titles, so asking earlier would only return nothing
const SIMILAR_MIN_CHARS = 8;
const SORTS = { newest: '{"createdAt":"DESC"}', top: '{"upvoteCount":"DESC"}' } as const;

export interface CourseQnAProps {
  courseId: string;
  /** The lesson the learner is on: the list starts on its questions, and a question is filed under it. */
  lessonId?: string;
  currentUserId: string | null;
  /** The lesson's question count for a tab label; null when the list could not be read. */
  onCount?: (n: number | null) => void;
  /** Denser rows, for a panel beside other work (the campus board). */
  compact?: boolean;
  /** After the viewer posted a question. */
  onAsked?: (question: QuestionDto) => void;
  /** A question named by a link: its thread is shown until `onCloseLinked` drops it. */
  linkedQuestionId?: string;
  onCloseLinked?: () => void;
}

/**
 * A course's Q&A: search, this lesson or the whole course, sort, "awaiting the instructor", ask with similar questions
 * as hints, and a question's thread (answers, their replies, votes, the asker's "helped me", reports).
 */
export function CourseQnA({ courseId, lessonId, currentUserId, onCount, compact, onAsked, linkedQuestionId, onCloseLinked }: CourseQnAProps) {
  const { t, i18n } = useTranslation("player");
  const addToast = useToastStore((s) => s.addToast);
  const [scope, setScope] = useState<"lesson" | "course">(lessonId ? "lesson" : "course");
  const [sort, setSort] = useState<keyof typeof SORTS>("newest");
  const [unanswered, setUnanswered] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(false);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  // the open question belongs to the lesson it was opened on; another lesson starts on the list
  const [open, setOpen] = useState<{ q: QuestionDto; lesson?: string } | null>(null);
  const linked = useQuery({
    queryKey: ["qna", courseId, "question", linkedQuestionId],
    enabled: !!linkedQuestionId,
    queryFn: async () => (await CourseQnAApi.getQuestionById(linkedQuestionId!)).data ?? null,
  });
  const thread = (linkedQuestionId ? linked.data : null) ?? (open && open.lesson === lessonId ? open.q : null);
  const [report, setReport] = useState<QnaReportTarget | null>(null);
  const [similarText, setSimilarText] = useState("");
  const lang = i18n.language;

  useEffect(() => { const id = window.setTimeout(() => setQuery(search.trim()), 300); return () => window.clearTimeout(id); }, [search]);
  useEffect(() => { const id = window.setTimeout(() => setSimilarText(title.trim()), 300); return () => window.clearTimeout(id); }, [title]);

  const scoped = scope === "lesson" && lessonId ? lessonId : undefined;
  const list = useInfiniteQuery({
    queryKey: ["qna", courseId, "list", scoped ?? "all", sort, query, unanswered],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => CourseQnAApi.getQuestions({ courseId, lessonId: scoped, page: pageParam, size: PAGE, query: query || undefined, sort: SORTS[sort], unanswered: unanswered || undefined }),
    getNextPageParam: (last, _all, page) => (page < (last.meta?.totalPages ?? 1) ? page + 1 : undefined),
  });
  const questions = list.data?.pages.flatMap((p) => p.data ?? []) ?? [];
  const total = list.data?.pages[0]?.meta?.totalElements ?? questions.length;
  const filtered = Boolean(query) || unanswered;
  // no count when the list failed (a learner outside the course): the tab must not claim "0"
  useEffect(() => {
    if (list.isError) onCount?.(null);
    else if (list.isSuccess && (scope === "lesson" || !lessonId) && !filtered) onCount?.(total);
  }, [list.isError, list.isSuccess, scope, lessonId, filtered, total, onCount]);

  // questions already asked that read like the title being typed, so the learner can read an answer before posting
  const similar = useQuery({
    queryKey: ["qna", courseId, "similar", lessonId ?? "all", similarText],
    enabled: asking && similarText.length >= SIMILAR_MIN_CHARS,
    queryFn: async ({ signal }) => (await CourseQnAApi.getSimilarQuestions({ courseId, lessonId, text: similarText }, { signal })).data ?? [],
  });
  const suggestions = asking && similarText.length >= SIMILAR_MIN_CHARS ? similar.data ?? [] : [];

  const show = (q: QuestionDto) => setOpen({ q, lesson: lessonId });

  async function ask(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !detail.trim() || busy) return;
    setBusy(true);
    const res = await createQuestionAction({ courseId, lessonId, title: title.trim(), content: detail.trim() });
    setBusy(false);
    if (!res.success) return void addToast(t("qna.failed"), "error");
    setTitle(""); setDetail(""); setAsking(false);
    addToast(title.trim(), "success", t("qna.posted"));
    if (res.data) onAsked?.(res.data);
    await list.refetch();
  }

  async function upvote(q: QuestionDto) {
    if (!q.id) return;
    const res = await upvoteQuestionAction(q.id);
    if (res.success) await list.refetch();
  }

  async function sendReport(reason: string) {
    if (!report) return false;
    try {
      if (report.kind === "question") await CourseQnAApi.reportQuestion(report.id, { reason });
      else await CourseQnAApi.reportAnswer(report.id, { reason });
      addToast(t("qna.reported"), "success");
      setReport(null);
      return true;
    } catch {
      addToast(t("qna.failed"), "error");
      return false;
    }
  }

  const reportDialog = <QnaReportDialog open={!!report} onClose={() => setReport(null)} onSend={sendReport} />;

  if (thread) {
    return (
      <>
        <QnaThread
          key={thread.id}
          question={thread}
          courseId={courseId}
          currentUserId={currentUserId}
          compact={compact}
          onBack={() => { setOpen(null); onCloseLinked?.(); }}
          onQuestion={(q) => {
            setOpen(q ? { q, lesson: lessonId } : null);
            if (!q) onCloseLinked?.(); else if (linkedQuestionId) void linked.refetch();
            void list.refetch();
          }}
          onReport={setReport}
        />
        {reportDialog}
      </>
    );
  }

  // learning refuses Q&A to whoever may not study the course, such as a visitor on a preview lesson
  if (toApiError(list.error)?.code === "NOT_ENROLLED_IN_COURSE") {
    return (
      <StateCard framed icon={<Lock aria-hidden />} title={t("qna.lockedTitle")} text={t("qna.lockedText")}
        actions={<Button asChild variant="tactile"><Link to={`/courses/${courseId}`}>{t("qna.lockedAction")}</Link></Button>} />
    );
  }

  return (
    <div className={cn("flex flex-col font-learn", compact ? "gap-2.5" : "gap-3")}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("qna.search")} aria-label={t("qna.searchLabel")} size={compact ? "sm" : "md"} className="pl-9" />
        </div>
        {lessonId && (
          <span role="group" aria-label={t("qna.scope")} className="flex shrink-0 rounded-md bg-soft p-0.5">
            {(["lesson", "course"] as const).map((k) => (
              <Button key={k} variant="ghost" size="sm" aria-pressed={scope === k} onClick={() => setScope(k)}
                className={cn("h-8 rounded-sm px-3", scope === k && "bg-surface text-fg shadow-xs hover:bg-surface")}>
                {k === "lesson" ? t("qna.lesson") : t("qna.course")}
              </Button>
            ))}
          </span>
        )}
        <Select value={sort} onValueChange={(v) => setSort(v as keyof typeof SORTS)} aria-label={t("qna.sort")} size={compact ? "sm" : "md"} className="w-auto min-w-36">
          <SelectItem value="newest">{t("qna.newest")}</SelectItem>
          <SelectItem value="top">{t("qna.top")}</SelectItem>
        </Select>
        <Tooltip content={t("qna.unansweredHint")}>
          <Chip pressed={unanswered} onClick={() => setUnanswered((u) => !u)} className={compact ? undefined : "h-10"}>{t("qna.unanswered")}</Chip>
        </Tooltip>
      </div>

      {asking ? (
        <form onSubmit={(e) => void ask(e)} className="grid gap-2 rounded-md bg-surface p-3 shadow-xs ring-2 ring-brand-subtle">
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={lessonId ? t("qna.askTitle") : t("qna.askTitleCourse")} aria-label={t("qna.titleLabel")}
            className="bg-transparent px-1 font-bold shadow-none focus:ring-0" />
          {suggestions.length ? (
            <div aria-live="polite" className="grid gap-0.5 rounded-sm bg-canvas p-1.5">
              <small className="px-1.5 pt-0.5 text-xs font-bold text-fg-subtle">{t("qna.similarTitle")}</small>
              {suggestions.map((q) => (
                <Button key={q.id} variant="ghost" onClick={() => show(q)} className="h-auto justify-start gap-2 whitespace-normal px-1.5 py-1.5 text-left font-normal">
                  <MessageSquare aria-hidden className="mt-0.5 self-start text-fg-subtle" />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-base font-bold text-fg">{q.title}</b>
                    <small className="text-xs font-semibold text-fg-subtle">
                      {q.answersCount ? t("qna.answers", { n: q.answersCount }) : t("qna.noAnswers")}
                      {lessonId && q.lessonId === lessonId ? ` · ${t("qna.lesson")}` : ""}
                    </small>
                  </span>
                </Button>
              ))}
            </div>
          ) : null}
          <Textarea rows={3} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={t("qna.askDetail")} aria-label={t("qna.detailLabel")}
            className="min-h-0 resize-y bg-transparent px-1 py-1 shadow-none focus:ring-0" />
          <div className="flex flex-wrap items-center justify-end gap-2">
            {!title.trim() || !detail.trim() ? <small className="mr-auto px-1 text-xs font-semibold text-fg-subtle">{t("qna.postNeeds")}</small> : null}
            <Button variant="secondary" onClick={() => setAsking(false)}>{t("qna.cancel")}</Button>
            <Button type="submit" variant="tactile" disabled={!title.trim() || !detail.trim()} loading={busy}>{t("qna.post")}</Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" onClick={() => setAsking(true)} className="h-auto justify-between gap-3 whitespace-normal py-2 pl-3.5 pr-2 text-left font-normal ring-2 ring-brand-subtle">
          <span className="min-w-0 flex-1 text-base text-fg-subtle">{lessonId ? t("qna.askTitle") : t("qna.askTitleCourse")}</span>
          <span className="tactile inline-flex h-9 shrink-0 items-center rounded-md bg-brand px-3.5 text-sm font-bold text-on-brand">{t("qna.post")}</span>
        </Button>
      )}

      {list.isPending ? (
        <div className="grid gap-3 py-2" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-md" />)}</div>
      ) : list.isError ? (
        <StateCard framed tone="error" icon={<WifiOff aria-hidden />} title={t("qna.loadError")} text={t("qna.loadErrorText")}
          actions={<Button variant="secondary" onClick={() => void list.refetch()}>{t("qna.retry")}</Button>} />
      ) : questions.length === 0 ? (
        filtered ? (
          <StateCard framed icon={<SearchX aria-hidden />} title={t("qna.emptyFiltered")} text={t("qna.emptyFilteredText")}
            actions={<Button variant="secondary" onClick={() => { setSearch(""); setQuery(""); setUnanswered(false); }}>{t("qna.clearFilters")}</Button>} />
        ) : (
          <StateCard framed icon={<MessagesSquare aria-hidden />} title={t("qna.empty")} text={lessonId ? t("qna.emptyText") : t("qna.emptyTextCourse")} />
        )
      ) : (
        <ol className="m-0 flex list-none flex-col p-0">
          {questions.map((q) => {
            const name = q.user?.name || t("qna.anonymous");
            return (
              <li key={q.id} className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-3 border-b border-line px-1", compact ? "py-3" : "py-4")}>
                <Avatar name={name} src={q.user?.avatarUrl} size={compact ? "sm" : "md"} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <b className="truncate font-bold">{currentUserId && q.userId === currentUserId ? t("qna.you") : name}</b>
                    <time title={exactTime(lang, q.createdAt)} className="ml-auto shrink-0 text-xs font-semibold text-fg-subtle">{ago(t, lang, q.createdAt)}</time>
                  </div>
                  <Button variant="link" onClick={() => show(q)} className="mt-1 block h-auto w-full whitespace-normal text-left text-fg no-underline hover:text-brand hover:no-underline">
                    <b className="block text-lg font-bold leading-snug">{q.title}</b>
                    {q.content ? <span className="mt-1 line-clamp-2 text-base font-normal text-fg-muted">{q.content}</span> : null}
                  </Button>
                  <div className="-ml-2 mt-1.5 flex flex-wrap gap-1">
                    <PostAction aria-pressed={Boolean(q.hasUpvoted)} aria-label={t("qna.upvoteLabel")} onClick={() => void upvote(q)}><ThumbsUp aria-hidden />{q.upvoteCount ?? 0}</PostAction>
                    <PostAction onClick={() => show(q)}>
                      <MessageSquare aria-hidden />{q.answersCount ? t("qna.answers", { n: q.answersCount }) : t("qna.noAnswers")}
                    </PostAction>
                    <span className="flex-1" />
                    {currentUserId && q.userId !== currentUserId && q.id ? (
                      <PostAction onClick={() => setReport({ kind: "question", id: q.id! })}><Flag aria-hidden />{t("qna.report")}</PostAction>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {list.hasNextPage ? <LoadMore onClick={() => void list.fetchNextPage()} loading={list.isFetchingNextPage} /> : null}
      {reportDialog}
    </div>
  );
}
