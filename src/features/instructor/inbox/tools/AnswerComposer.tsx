import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link as LinkIcon, LoaderCircle, RotateCcw, Send, WandSparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQnaDraft } from "@/features/assistant/instructor/useQnaDraft";
import { useSuggestionOutcome } from "@/features/assistant";
import { selectCanUseInstructorAssistant, useAuthStore } from "@/features/auth";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import type { BatchAnswerResult, InstructorPastAnswer, QnaDraftPayload, Suggestion } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Field, Select, SelectItem } from "@/shared/ui/Field";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { agoLabel, mmss, parseMmss } from "../../lib/studio-format";
import { btn, chip, field } from "../../ui/classes";
import { Kbd } from "../../ui/StudioBits";
import { useKeptState } from "./use-kept-state";
import { BackgroundDraft } from "./BackgroundDraft";
import { TemplatePopover } from "./Templates";

interface AnswerComposerProps {
  /** one: "Trả lời riêng"; several: "Trả lời chung n câu" */
  questionIds: string[];
  /** askers only (the existing CourseAnswerCreatedEvent) */
  notifyCount: number;
  /** the teacher's answers in the lesson */
  pastAnswers: InstructorPastAnswer[];
  /** per-question result; aiAssisted when the assistant's draft went into the text */
  onSend: (content: string, aiAssisted: boolean) => Promise<BatchAnswerResult>;
  /** where "Chèn link tới bài / giây video" points */
  lessonLink: { courseId: string; lessonId: string; title: string };
  now: number;
  /** bumped by "Trả lời riêng": moves focus into the composer */
  focusSignal?: number;
}

/**
 * The sticky composer of the questions tool (sg-studio .comp): one answer for the ticked questions, each asker
 * getting it inside their own question. Reuse an old answer, insert a link to the lesson (and second), a template.
 */
export function AnswerComposer({ questionIds, notifyCount, pastAnswers, onSend, lessonLink, now, focusSignal = 0 }: AnswerComposerProps) {
  const { t } = useTranslation("studio");
  const [text, setText] = useKeptState(`answer:${lessonLink.lessonId}`, "");
  // the assistant's draft went into this answer; cleared with the text
  const [usedDraft, setUsedDraft] = useState(false);
  const [sending, setSending] = useState(false);
  const [reuseOpen, setReuseOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [at, setAt] = useState("");
  const [linkLessonId, setLinkLessonId] = useState(lessonLink.lessonId);
  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const n = questionIds.length;
  const canAskAssistant = useAuthStore(selectCanUseInstructorAssistant);
  const qna = useQnaDraft();
  // the background draft that went into this answer, to report whether it was sent as is or edited
  const [background, setBackground] = useState<{ id: string; answer: string } | null>(null);
  const backgroundOutcome = useSuggestionOutcome("QNA_DRAFT", questionIds[0] ?? "");
  const curriculum = useQuery({
    queryKey: ["studio", "qna-link-lessons", lessonLink.courseId],
    queryFn: async () => (await CourseApi.getReadableCurriculum(lessonLink.courseId)).data ?? null,
    enabled: linkOpen,
    staleTime: 60_000,
    retry: false,
  });
  const lessons = (curriculum.data?.sections ?? []).flatMap((section) =>
    (section.lessons ?? []).filter((lesson) => Boolean(lesson.id)).map((lesson) => ({
      id: lesson.id!,
      title: lesson.title || lessonLink.title,
      type: lesson.lessonType,
      section: section.title ?? "",
    })),
  );
  const currentLessonListed = lessons.some((lesson) => lesson.id === lessonLink.lessonId);
  const linkLessons = currentLessonListed
    ? lessons
    : [{ id: lessonLink.lessonId, title: lessonLink.title, type: undefined, section: "" }, ...lessons];
  const selectedLesson = linkLessons.find((lesson) => lesson.id === linkLessonId) ?? linkLessons[0];
  const selectedIsVideo = selectedLesson?.type === "VIDEO";

  useEffect(() => setLinkLessonId(lessonLink.lessonId), [lessonLink.lessonId]);

  useEffect(() => {
    if (focusSignal) localRef.current?.focus();
  }, [focusSignal]);
  // lift the floating assistant launcher above the composer so it does not cover "Gửi" (globals.css --fab-bottom)
  useEffect(() => {
    document.body.dataset.fabLift = "";
    return () => { delete document.body.dataset.fabLift; };
  }, []);

  function insert(content: string) {
    const el = localRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + content + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + content.length, start + content.length);
    });
  }

  function insertLink() {
    const seconds = at.trim() ? parseMmss(at) : null;
    const target = selectedLesson ?? { id: lessonLink.lessonId, title: lessonLink.title };
    const href = `/learning/${encodeURIComponent(lessonLink.courseId)}?lessonId=${encodeURIComponent(target.id)}${selectedIsVideo && seconds !== null ? `&t=${seconds}` : ""}`;
    const label = selectedIsVideo && seconds !== null ? `${target.title} · ${mmss(seconds)}` : target.title;
    insert(`[${label}](${href})`);
    setAt("");
    setLinkOpen(false);
  }

  // the draft replaces an empty box and is appended to one the instructor already started
  async function aiDraft() {
    const answer = await qna.draft(t("questions.aiDraftAsk"), { courseId: lessonLink.courseId, lessonId: lessonLink.lessonId, questionId: questionIds[0] });
    if (answer) {
      setText((current) => (current.trim() ? `${current.trimEnd()}\n\n${answer}` : answer));
      setUsedDraft(true);
      requestAnimationFrame(() => localRef.current?.focus());
    }
  }

  function takeBackground(suggestion: Suggestion<QnaDraftPayload>) {
    const answer = suggestion.payload?.answer ?? "";
    setText((current) => (current.trim() ? `${current.trimEnd()}\n\n${answer}` : answer));
    setUsedDraft(true);
    setBackground({ id: suggestion.id, answer });
    requestAnimationFrame(() => localRef.current?.focus());
  }

  async function send() {
    if (!n || !text.trim() || sending) return;
    setSending(true);
    try {
      const result = await onSend(text.trim(), usedDraft);
      if (result.results.every((r) => r.ok)) {
        if (background) {
          backgroundOutcome.mutate({ id: background.id, outcome: text.trim() === background.answer.trim() ? "ACCEPTED" : "EDITED" });
          setBackground(null);
        }
        setText("");
        setUsedDraft(false);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-2.5 rounded-xl bg-surface p-3.5 shadow-[inset_0_0_0_1.5px_var(--color-brand),0_-12px_30px_-18px_rgba(20,20,40,.3)]">
      <div aria-live="polite">
        <b className="text-sm font-extrabold">{n === 0 ? t("questions.pickFirst") : n === 1 ? t("questions.answerOne") : t("questions.answerTogether", { n })}</b>
        {n ? <span className="mt-0.5 block text-xs font-medium text-fg-subtle">{t("questions.composerHint", { n: notifyCount })}</span> : null}
      </div>
      {canAskAssistant && n === 1 && !background ? <BackgroundDraft questionId={questionIds[0]} onUse={takeBackground} /> : null}
      <textarea
        ref={localRef}
        value={text}
        rows={3}
        maxLength={10000}
        onChange={(e) => {
          setText(e.target.value);
          if (!e.target.value.trim()) setUsedDraft(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void send();
          }
        }}
        aria-label={t("questions.answerLabel")}
        placeholder={t("questions.placeholder")}
        className={cn(field, "min-h-16 resize-y")}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        {canAskAssistant && n === 1 ? (
          <button type="button" onClick={() => void aiDraft()} disabled={qna.drafting} className={chip(false, "h-[30px]")}>
            {qna.drafting ? <LoaderCircle aria-hidden className="animate-spin" /> : <WandSparkles aria-hidden />}
            {qna.drafting ? t("questions.aiDrafting") : t("questions.aiDraft")}
          </button>
        ) : null}
        {qna.error ? <small role="alert" className="w-full text-xs font-bold text-bad">{t(`questions.aiDraftError.${qna.error}`, { defaultValue: t("questions.aiDraftError.default") })}</small> : null}
        {qna.note ? <small role="status" className="w-full text-xs font-semibold text-fg-muted">{qna.note}</small> : null}
        <Popover open={reuseOpen} onOpenChange={setReuseOpen}>
          <PopoverTrigger className={chip(reuseOpen, "h-[30px]")} disabled={!pastAnswers.length}>
            <RotateCcw aria-hidden />
            {t("questions.reuse")}
            {pastAnswers.length ? <b className="text-brand">{pastAnswers.length}</b> : null}
          </PopoverTrigger>
          <PopoverContent side="top" className="w-[380px] max-w-[calc(100vw-24px)] rounded-xl border-line p-2 font-learn shadow-[0_18px_50px_-12px_rgba(20,20,40,.28)]">
            <div className="mx-1.5 mb-1 mt-1 flex justify-between text-[11px] font-extrabold uppercase tracking-[.06em] text-fg-subtle">
              {t("questions.reuseTitle", { lesson: lessonLink.title })}
              <span>{pastAnswers.length}</span>
            </div>
            <div className="max-h-72 overflow-y-auto scrollbar-thin">
              {pastAnswers.map((a) => (
                <button
                  key={a.answerId}
                  type="button"
                  onClick={() => {
                    insert(a.content);
                    setReuseOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2.5 rounded-lg p-2 text-left hover:bg-soft"
                >
                  <span className="min-w-0">
                    <b className="block truncate text-[13px] font-bold">{a.questionTitle}</b>
                    <small className="text-[11.5px] font-medium text-fg-subtle">
                      {agoLabel(a.createdAt, now, t)}
                      {a.helpfulCount ? ` · ${t("questions.helpful", { n: a.helpfulCount })}` : ""}
                    </small>
                  </span>
                  <em className="text-xs font-extrabold not-italic text-brand">{t("questions.insert")}</em>
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        <Popover open={linkOpen} onOpenChange={setLinkOpen}>
          <PopoverTrigger className={chip(linkOpen, "h-[30px]")}>
            <LinkIcon aria-hidden />
            {t("questions.insertLink")}
          </PopoverTrigger>
          <PopoverContent side="top" className="w-[340px] max-w-[calc(100vw-24px)] rounded-xl border-line p-3 font-learn">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                insertLink();
              }}
              className="grid gap-2"
            >
              <Field label={t("questions.linkLesson")}>
                <Select
                  value={selectedLesson?.id ?? lessonLink.lessonId}
                  onValueChange={(value) => { setLinkLessonId(value); setAt(""); }}
                  aria-label={t("questions.linkLesson")}
                  size="sm"
                  className="h-9"
                >
                  {linkLessons.map((lesson) => (
                    <SelectItem key={lesson.id} value={lesson.id}>
                      {lesson.section ? `${lesson.section} · ` : ""}{lesson.title}{lesson.type === "VIDEO" ? ` · ${t("questions.linkVideo")}` : ""}
                    </SelectItem>
                  ))}
                </Select>
              </Field>
              {selectedIsVideo ? (
                <label className="grid gap-1 text-xs font-bold text-fg-muted">
                  {t("questions.linkSecond")}
                  <input value={at} onChange={(e) => setAt(e.target.value)} placeholder="03:10" inputMode="numeric" className={cn(field, "h-8 py-1")} />
                </label>
              ) : null}
              {curriculum.isPending ? <small className="text-[11.5px] font-medium text-fg-subtle">{t("questions.linkLessonsLoading")}</small> : null}
              {curriculum.isError ? <small role="status" className="text-[11.5px] font-medium text-fg-subtle">{t("questions.linkLessonsUnavailable")}</small> : null}
              <small className="text-[11.5px] font-medium text-fg-subtle">{t("questions.linkHint")}</small>
              {selectedIsVideo ? <small className="text-[11.5px] font-medium text-fg-subtle">{t("questions.linkTimeHint")}</small> : null}
              <button type="submit" disabled={Boolean(at.trim()) && parseMmss(at) === null} className={btn("primary", "sm", "justify-self-end")}>{t("questions.insert")}</button>
            </form>
          </PopoverContent>
        </Popover>
        <TemplatePopover kind="QNA" current={text} onInsert={insert} />
        <span className="flex-1" />
        <span className="inline-flex items-center gap-1 max-sm:hidden"><Kbd>⌘</Kbd><Kbd>↵</Kbd></span>
        <button type="button" onClick={() => void send()} disabled={!n || !text.trim() || sending} aria-busy={sending} className={btn("primary")}>
          {sending ? <LoaderCircle aria-hidden className="animate-spin" /> : <Send aria-hidden />}
          {t("questions.send", { n: notifyCount })}
        </button>
      </div>
    </div>
  );
}
