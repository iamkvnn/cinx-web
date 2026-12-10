import { useState, type RefObject } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MessageCircleQuestion, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { VideoQuestionApi } from "@/shared/api/endpoints/course-api";
import type { VideoQuestionResponse } from "@/shared/types";
import { btn } from "../../ui/classes";
import { mmss } from "../../lib/studio-format";
import { studioKeys } from "../../lib/studio-keys";
import { useVideoQuestions } from "../editor-data";
import { useEditor } from "../editor-context";
import { InVideoQuestionDialog } from "./InVideoQuestionDialog";
import { Section } from "./LessonBits";
import { IconButton, Tip } from "../ui/Tip";

interface InVideoQuestionsProps {
  lessonId: string;
  playerRef: RefObject<HTMLVideoElement | null>;
  /** the video's questions are drawn as markers by the player: they come from this same query */
  hasVideo: boolean;
}

/** Câu hỏi trong video: time, text, type, edit and delete on hover; the dialog adds and edits (ew-editor ?vq). */
export function InVideoQuestions({ lessonId, playerRef, hasVideo }: InVideoQuestionsProps) {
  const { t } = useTranslation("studio");
  const { courseId, locked, tracker, toasts, refreshReadiness } = useEditor();
  const qc = useQueryClient();
  const key = studioKeys.editorVideoQuestions(courseId, lessonId);
  const list = useVideoQuestions(courseId, lessonId, hasVideo);
  const [editing, setEditing] = useState<{ question: VideoQuestionResponse | null; second: number } | null>(null);
  const openNew = () => setEditing({ question: null, second: Math.floor(playerRef.current?.currentTime ?? 0) });
  const questions = [...(list.data ?? [])].sort((a, b) => (a.timestampSeconds ?? 0) - (b.timestampSeconds ?? 0));

  async function remove(question: VideoQuestionResponse) {
    if (!question.id) return;
    try {
      await tracker.track(`vq-${question.id}`, () => VideoQuestionApi.deleteQuestion(courseId, lessonId, question.id!));
      await qc.invalidateQueries({ queryKey: key });
      refreshReadiness();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error", action: { label: t("common.retry"), onClick: () => void remove(question) } });
    }
  }

  return (
    <Section
      icon={MessageCircleQuestion}
      title={t("editor.vq.title")}
      note={t("editor.vq.count", { count: questions.length })}
      actions={locked ? null : <Tip label={t("editor.vq.addTip")}><button type="button" onClick={openNew} disabled={!hasVideo} className={btn("ghost", "sm")}><Plus aria-hidden />{t("editor.vq.add")}</button></Tip>}
    >
      {list.isError ? (
        <div role="alert" className="flex items-center gap-2.5 text-[13px] text-fg-muted">
          {t("editor.lesson.loadFailed")}
          <button type="button" onClick={() => void list.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </div>
      ) : list.isPending && hasVideo ? (
        <div aria-busy className="grid gap-2">{[0, 1].map((i) => <span key={i} className="skeleton block h-11 rounded-lg" />)}</div>
      ) : (
        <ul className="m-0 list-none p-0">
          {questions.map((q) => (
            <li key={q.id} className="grid min-h-14 grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 border-t border-line transition-colors duration-fast first:border-t-0 hover:bg-canvas/60">
              <Tip label={t("editor.vq.seekTip")}>
                <button type="button" onClick={() => { if (playerRef.current) playerRef.current.currentTime = q.timestampSeconds ?? 0; }} className="h-7 justify-self-start rounded-sm px-1.5 text-sm font-semibold tabular-nums text-brand hover:bg-brand-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{mmss(q.timestampSeconds ?? 0)}</button>
              </Tip>
              <span className="min-w-0">
                <span className="block truncate text-sm">{q.questionText}</span>
                <span className="block text-xs text-fg-subtle">{t(q.questionType === "MULTI_CHOICE" ? "editor.vq.rowMulti" : "editor.vq.rowSingle", { count: q.options?.length ?? 0 })}</span>
              </span>
              {locked ? <span /> : (
                <span className="flex gap-0.5">
                  <IconButton label={t("editor.vq.edit", { text: q.questionText })} icon={Pencil} onClick={() => setEditing({ question: q, second: q.timestampSeconds ?? 0 })} />
                  <IconButton label={t("editor.vq.remove", { text: q.questionText })} icon={Trash2} tone="bad" onClick={() => void remove(q)} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <InVideoQuestionDialog
          lessonId={lessonId}
          question={editing.question}
          initialSecond={editing.second}
          playerRef={playerRef}
          onSaved={async () => {
            await qc.invalidateQueries({ queryKey: key });
            refreshReadiness();
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </Section>
  );
}
