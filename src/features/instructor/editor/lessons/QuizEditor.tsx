import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ListChecks, LoaderCircle, RefreshCw, Settings2, Sparkles, SquarePen, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PracticePanel } from "@/features/assistant";
import { QuizLessonApi, QuizQuestionApi } from "@/shared/api/endpoints/course-api";
import type { QuizLessonResponse, QuizQuestionResponse } from "@/shared/types";
import { btn } from "../../ui/classes";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { studioKeys } from "../../lib/studio-keys";
import { useCompanionAvailable } from "../../companion/available";
import { useEditor } from "../editor-context";
import { orNull404 } from "../editor-data";
import type { FlatLesson } from "../editor-model";
import { Section, TitleField } from "./LessonBits";
import { PrerequisitesSection } from "./PrerequisitesSection";
import { blankDraft, draftProblems, hasProblems, toCreate, toDraft, toUpdate, type QuestionDraft } from "./quiz-model";
import { QuizSettings } from "./QuizSettings";
import { useLessonMeta } from "./use-lesson-meta";
import { QuizOverview } from "./QuizOverview";
import { QuizStudio, type DraftStatus, type QuizPane } from "./QuizStudio";
import { IconButton, Tip } from "../ui/Tip";
import { KIND_TINT } from "../ui/kind-tint";
import { previewProposal } from "@/shared/config/preview";
import type { QuestionType } from "./quiz-model";

interface QuizData {
  quiz: QuizLessonResponse | null;
  questions: QuizQuestionResponse[];
}

/** What the quiz is when the first question creates it: one question per session, everything else the usual defaults. */
const FIRST_SETTINGS = { numberOfQuestionPerQuizSession: 1, isReviewAllowed: true, isShowAnswersOnReview: true, shuffleQuestions: false, shuffleOptions: false, scoringMode: "HIGHEST" } as const;

const snapshot = (d: QuestionDraft) => JSON.stringify({ t: d.type, x: d.text, s: d.scoring, r: d.reference, w: d.explanation, o: d.options.map((o) => [o.id, o.text, o.correct, o.match]) });

/** The quiz only exists once its first question does (POST needs one); questions are written one at a time, before settings. */
export function QuizEditor({ lesson }: { lesson: FlatLesson }) {
  const { t } = useTranslation("studio");
  const { courseId, locked, tracker, toasts, refreshReadiness } = useEditor();
  const qc = useQueryClient();
  const meta = useLessonMeta(lesson);
  const cozx = useCompanionAvailable();
  const key = studioKeys.editorQuiz(courseId, lesson.id);
  const data = useQuery({
    queryKey: key,
    queryFn: async (): Promise<QuizData> => {
      // both at once; a lesson with no quiz yet answers 404 to each
      const [quiz, list] = await Promise.all([
        orNull404(() => QuizLessonApi.getQuizByLessonId(courseId, lesson.id)),
        orNull404(() => QuizQuestionApi.getQuestions(courseId, lesson.id)),
      ]);
      if (!quiz) return { quiz: null, questions: [] };
      return { quiz, questions: list ?? quiz.questions ?? [] };
    },
    staleTime: 30_000,
    retry: false,
  });
  const [editing, setEditing] = useState<QuestionDraft | null>(null);
  const [tried, setTried] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ n: number; id: string } | null>(null);
  /** unfinished edits about to be thrown away, and whether the workspace closes with them */
  const [discard, setDiscard] = useState<"close" | "draft" | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [studio, setStudio] = useState<QuizPane | null>(null);
  const [cleanSnap, setCleanSnap] = useState("");
  const clean = useRef("");
  const pending = useRef<Promise<boolean> | null>(null);
  const revision = useRef(0);
  const createdQuiz = useRef<{ key: string; snapshot: string } | null>(null);

  const quiz = data.data?.quiz ?? null;
  const questions = (data.data?.questions ?? []).map(toDraft);
  const settled = () => pending.current ?? Promise.resolve();

  // a write answers with the stored question: put it in the cache instead of reading the whole quiz again
  const writeCache = (change: (old: QuizData) => QuizData) => qc.setQueryData<QuizData>(key, (old) => old && change(old));
  const upsert = (question: QuizQuestionResponse, pending = false) =>
    writeCache((old) => ({
      quiz: pending && old.quiz ? { ...old.quiz, hasPendingSync: true } : old.quiz,
      questions: old.questions.some((q) => q.id === question.id) ? old.questions.map((q) => (q.id === question.id ? question : q)) : [...old.questions, question],
    }));

  function open(draft: QuestionDraft) {
    revision.current++;
    clean.current = snapshot(draft);
    setCleanSnap(clean.current);
    setTried(false);
    setEditing(draft);
  }

  /** Writes one question; false when it is incomplete (and says so when asked to) or the server refused. */
  function save(draft: QuestionDraft, explicit: boolean): Promise<boolean> {
    // A simultaneous Save and Next must share the same POST. Newer edits stay open.
    if (pending.current) return pending.current;
    if (hasProblems(draftProblems(draft))) {
      if (explicit) setTried(true);
      return Promise.resolve(false);
    }
    if (draft.id && snapshot(draft) === clean.current) return Promise.resolve(true);
    const sentRevision = revision.current;
    const run = async () => {
      setSavingKey(draft.key);
      try {
        const id = await tracker.track(`quiz-q-${draft.key}`, async () => {
          if (draft.id) {
            const res = await QuizQuestionApi.updateQuestion(courseId, lesson.id, draft.id, toUpdate(draft));
            if (res.data) upsert(res.data, true);
            else await qc.invalidateQueries({ queryKey: key });
            return draft.id;
          }
          if (createdQuiz.current?.key === draft.key || !qc.getQueryData<QuizData>(key)?.quiz) {
            if (createdQuiz.current?.key !== draft.key) {
              await QuizLessonApi.createQuizLesson(courseId, lesson.id, { ...FIRST_SETTINGS, questions: [toCreate(draft)] });
              createdQuiz.current = { key: draft.key, snapshot: snapshot(draft) };
            }
            // the create call answers with nothing: the new question is the last one of the fresh list
            const fresh = (await data.refetch({ throwOnError: true })).data;
            const firstId = fresh?.questions[fresh.questions.length - 1]?.id;
            if (!firstId) throw new Error("Missing first question after quiz creation");
            if (createdQuiz.current.snapshot !== snapshot(draft)) {
              const updated = await QuizQuestionApi.updateQuestion(courseId, lesson.id, firstId, toUpdate(draft));
              if (updated.data) upsert(updated.data, true);
              else await qc.invalidateQueries({ queryKey: key });
            }
            createdQuiz.current = null;
            return firstId;
          }
          const added = (await QuizQuestionApi.addQuestion(courseId, lesson.id, toCreate(draft))).data;
          if (added) upsert(added);
          else await qc.invalidateQueries({ queryKey: key });
          return added?.id;
        });
        if (!id) throw new Error("No saved question id");
        const saved = { ...draft, id };
        clean.current = snapshot(saved);
        setCleanSnap(clean.current);
        setEditing((cur) => (cur && cur.key === draft.key ? { ...cur, id } : cur));
        setFailedKey(null);
        refreshReadiness();
        return revision.current === sentRevision;
      } catch {
        setFailedKey(draft.key);
        setTried(true);
        return false;
      } finally {
        pending.current = null;
        setSavingKey(null);
      }
    };
    const next = Promise.resolve().then(run);
    pending.current = next;
    return next;
  }

  async function duplicate(draft: QuestionDraft): Promise<boolean> {
    try {
      await tracker.track(`quiz-dup-${draft.key}`, async () => {
        const added = (await QuizQuestionApi.addQuestion(courseId, lesson.id, toCreate({ ...draft, id: undefined }))).data;
        if (added) upsert(added);
        else await qc.invalidateQueries({ queryKey: key });
      });
      refreshReadiness();
      return true;
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error" });
      return false;
    }
  }

  async function leave(): Promise<boolean> {
    if (pending.current) return pending.current;
    if (!editing) return true;
    if (!editing.id && !editing.text.trim()) {
      setEditing(null);
      return true;
    }
    if (hasProblems(draftProblems(editing))) {
      setTried(true);
      return false;
    }
    return save(editing, false);
  }
  const latest = () => (qc.getQueryData<QuizData>(key)?.questions ?? []).map(toDraft);
  const studioActions = {
    select: async (q: QuestionDraft) => {
      if (editing && (editing.key === q.key || (editing.id && editing.id === q.id)) && studio === "question") return;
      if (!(await leave())) return;
      open(q);
      setStudio("question");
    },
    add: async (type: QuestionType) => {
      if (!(await leave())) return;
      open(blankDraft(type));
      setStudio("question");
    },
    settings: async () => {
      if (!(await leave())) return;
      setEditing(null);
      setStudio("settings");
    },
    close: async () => {
      const unfinished = editing !== null && hasProblems(draftProblems(editing));
      if (unfinished && snapshot(editing) !== clean.current) {
        setDiscard("close");
        return;
      }
      if (!unfinished && !(await leave())) return;
      setEditing(null);
      setStudio(null);
    },
    save: () => {
      if (editing) void save(editing, true);
    },
    duplicate: async () => {
      if (!editing?.id || !(await leave())) return;
      if (await duplicate(editing)) {
        const list = latest();
        if (list.length) open(list[list.length - 1]);
      }
    },
  };
  // dev preview frames named "open-quiz" arrive in the workspace on the first question
  const opened = useRef(false);
  const firstQuestion = data.data?.questions[0];
  useEffect(() => {
    if (opened.current || !firstQuestion || !previewProposal("open-quiz")) return;
    const id = requestAnimationFrame(() => {
      opened.current = true;
      clean.current = snapshot(toDraft(firstQuestion));
      setCleanSnap(clean.current);
      setEditing(toDraft(firstQuestion));
      setStudio("question");
    });
    return () => cancelAnimationFrame(id);
  }, [firstQuestion]);
  const status: DraftStatus = editing && savingKey === editing.key ? "saving" : editing && failedKey === editing.key ? "failed" : editing && (!editing.id || snapshot(editing) !== cleanSnap) ? "dirty" : "saved";

  async function sync() {
    setSyncing(true);
    try {
      await tracker.track(`quiz-sync-${lesson.id}`, () => QuizLessonApi.syncQuiz(courseId, lesson.id, { triggerRegrade: true, changeReason: "Questions updated in the course editor" }));
      writeCache((old) => ({ ...old, quiz: old.quiz && { ...old.quiz, hasPendingSync: false } }));
      refreshReadiness();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error" });
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div>
      {data.isPending ? <span aria-busy className="skeleton block h-40 rounded-xl" /> : null}
      {data.isError ? (
        <div role="alert" className="flex items-center gap-2.5 text-[13.5px] text-fg-muted">
          {t("editor.lesson.loadFailed")}
          <button type="button" onClick={() => void data.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </div>
      ) : null}

      {data.isSuccess ? (
        <>
          {quiz?.hasPendingSync ? (
            <div role="status" className="mb-[18px] flex items-center gap-3 rounded-[10px] bg-warn-subtle px-3.5 py-3 text-[13px] leading-snug text-warn-strong [&_svg]:size-4 [&_svg]:shrink-0">
              <TriangleAlert aria-hidden />
              <span><b className="font-semibold">{t("editor.quiz.syncTitle")}</b> {t("editor.quiz.syncText")}</span>
              <span className="flex-1" />
              <button type="button" onClick={() => void sync()} disabled={locked || syncing} aria-busy={syncing} className={btn("ghost", "sm")}>
                {syncing ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}
                {t("editor.quiz.sync")}
              </button>
            </div>
          ) : null}

          <Section
            icon={ListChecks}
            tone={KIND_TINT.QUIZ}
            title={t("editor.group.quiz")}
            note={questions.length ? t("editor.quiz.v2.countShort", { count: questions.length }) : undefined}
            actions={
              <>
                {quiz ? <IconButton label={t("editor.quiz.v2.settingsTitle")} icon={Settings2} onClick={() => setStudio("settings")} /> : null}
                <Tip label={t("editor.quiz.v2.openTip")}>
                  <button type="button" onClick={() => (questions.length ? studioActions.select(questions[0]) : studioActions.add("SINGLE_CHOICE"))} className={btn("primary", "sm")}><SquarePen aria-hidden />{t("editor.quiz.v2.open")}</button>
                </Tip>
              </>
            }
          >
            <TitleField value={meta.title} onChange={meta.setTitle} invalid={!meta.valid} />
            <QuizOverview quiz={quiz} questions={questions} locked={locked} onOpen={studioActions.select} onAdd={() => studioActions.add("SINGLE_CHOICE")} onSettings={() => setStudio("settings")} />
          </Section>
          {quiz && cozx && !locked ? (
            <Section icon={Sparkles} title={t("editor.quiz.cozx.title")} note={t("editor.quiz.cozx.note")} defaultOpen={false}>
              <PracticePanel courseId={courseId} quizLessonId={lesson.id} />
            </Section>
          ) : null}
          {studio ? (
            <QuizStudio
              lessonTitle={meta.title}
              questions={questions}
              editing={editing}
              pane={studio}
              settings={quiz && questions.length ? <QuizSettings key={quiz.lessonId ?? lesson.id} lessonId={lesson.id} quiz={quiz} questionCount={questions.length} questionsSettled={settled} /> : <p className="m-0 text-sm text-fg-muted">{t("editor.quiz.v2.settingsAfterFirst")}</p>}
              status={status}
              showProblems={tried}
              locked={locked}
              onChange={(next) => { revision.current++; setEditing(next); }}
              onSelect={studioActions.select}
              onAdd={studioActions.add}
              onSettings={studioActions.settings}
              onSave={studioActions.save}
              onDuplicate={() => void studioActions.duplicate()}
              // the server refuses a delete that leaves fewer questions than one attempt asks
              keptMinimum={quiz?.numberOfQuestionPerQuizSession && questions.length <= quiz.numberOfQuestionPerQuizSession ? quiz.numberOfQuestionPerQuizSession : undefined}
              onRemove={() => {
                if (pending.current) return;
                const i = questions.findIndex((q) => q.id === editing?.id);
                if (editing?.id) setRemoving({ n: i + 1, id: editing.id });
                else if (editing && snapshot(editing) !== clean.current) setDiscard("draft");
                else setEditing(null);
              }}
              onRetry={studioActions.save}
              onClose={studioActions.close}
            />
          ) : null}

        </>
      ) : null}

      <PrerequisitesSection lesson={lesson} />

      {discard ? (
        <ConfirmDialog
          title={t("editor.quiz.q.discardTitle")}
          confirmLabel={t("editor.quiz.q.discardConfirm")}
          tone="badSolid"
          onConfirm={async () => {
            setEditing(null);
            if (discard === "close") setStudio(null);
          }}
          onClose={() => setDiscard(null)}
        >
          <p className="m-0">{t(editing?.id ? "editor.quiz.q.discardEditBody" : "editor.quiz.q.discardNewBody")}</p>
        </ConfirmDialog>
      ) : null}

      {removing ? (
        <ConfirmDialog
          title={t("editor.quiz.q.removeTitle", { n: removing.n })}
          confirmLabel={t("editor.quiz.q.removeConfirm")}
          tone="badSolid"
          onConfirm={async () => {
            await tracker.track(`quiz-del-${removing.id}`, () => QuizQuestionApi.deleteQuestion(courseId, lesson.id, removing.id));
            writeCache((old) => ({ ...old, questions: old.questions.filter((q) => q.id !== removing.id) }));
            refreshReadiness();
            if (studio && editing?.id === removing.id) {
              const list = latest();
              const next = list[Math.min(removing.n - 1, list.length - 1)];
              if (next) open(next);
              else setEditing(null);
            }
          }}
          onClose={() => setRemoving(null)}
        >
          <p className="m-0">{t("editor.quiz.q.removeBody")}</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
