import { lazy, memo, Suspense, useRef } from "react";
import { ChevronLeft, ChevronRight, Flag, ListChecks, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReviewNote } from "@/shared/types";
import { btn } from "../../ui/classes";
import { mmss } from "../../lib/studio-format";
import type { FlatLesson } from "../editor-model";
import { ArticleEditor } from "./ArticleEditor";
import { AssignmentEditor } from "./AssignmentEditor";
import { QuizEditor } from "./QuizEditor";
import { VideoEditor } from "./VideoEditor";

// the lab editors bring the code editor and the terminal; the other four lesson kinds never load them
const LabEditor = lazy(() => import("./lab/LabEditor").then((m) => ({ default: m.LabEditor })));

export interface QueueState {
  /** 1-based place of this lesson among the lessons still without content, 0 when it is no longer one of them */
  index: number;
  total: number;
  next: FlatLesson | undefined;
  prev: FlatLesson | undefined;
}

interface LessonEditorProps {
  lesson: FlatLesson;
  /** a review note's second: the player starts there */
  second: number | null;
  notes: ReviewNote[];
  /** "Soạn lần lượt" is on */
  queue: QueueState | null;
  onOpen: (lessonId: string) => void;
}

/** A lesson's centre: review notes, the queue banner and the editor of its type; the "next" island lives in the shell. */
export const LessonEditor = memo(function LessonEditor({ lesson, second, notes, queue, onOpen }: LessonEditorProps) {
  const { t } = useTranslation("studio");
  const playerRef = useRef<HTMLVideoElement>(null);

  return (
    <>
      {notes.map((note) => (
        <div key={note.id} className="mb-[18px] rounded-[10px] bg-bad-subtle px-3.5 py-3 text-[13px] leading-relaxed shadow-[inset_3px_0_0_var(--color-bad)]">
          <small className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-bad [&_svg]:size-[13px]">
            <Flag aria-hidden />
            {t("editor.rail.notes")}{note.videoSecond !== null ? ` · ${mmss(note.videoSecond)}` : ""}
          </small>
          {note.content}
          {lesson.type === "VIDEO" && note.videoSecond !== null ? (
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (playerRef.current) playerRef.current.currentTime = note.videoSecond ?? 0;
                  playerRef.current?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                }}
                className={btn("ghost", "sm")}
              >
                <Play aria-hidden />
                {t("editor.rail.goTo", { time: mmss(note.videoSecond) })}
              </button>
            </div>
          ) : null}
        </div>
      ))}

      {queue ? (
        <div className="mb-[18px] flex items-center gap-3 rounded-[10px] bg-warn-subtle px-3.5 py-2.5 text-[13px] text-warn-strong [&_svg]:size-4">
          <ListChecks aria-hidden />
          <span><b className="font-semibold">{t("editor.queue.title", { i: queue.index || "–", n: queue.total })}</b> · {t("editor.queue.hint")}</span>
          <span className="flex-1" />
          <span className="inline-flex gap-0.5">
            <button type="button" disabled={!queue.prev} onClick={() => queue.prev && onOpen(queue.prev.id)} aria-label={t("editor.queue.prev")} className="grid size-7 place-items-center rounded-[7px] bg-surface/70 hover:bg-surface disabled:opacity-40"><ChevronLeft aria-hidden /></button>
            <button type="button" disabled={!queue.next} onClick={() => queue.next && onOpen(queue.next.id)} aria-label={t("editor.queue.nextLabel")} className="grid size-7 place-items-center rounded-[7px] bg-surface/70 hover:bg-surface disabled:opacity-40"><ChevronRight aria-hidden /></button>
          </span>
        </div>
      ) : null}

      {lesson.type === "VIDEO" ? <VideoEditor key={lesson.id} lesson={lesson} second={second} playerRef={playerRef} /> : null}
      {lesson.type === "ARTICLE" ? <ArticleEditor key={lesson.id} lesson={lesson} /> : null}
      {lesson.type === "QUIZ" ? <QuizEditor key={lesson.id} lesson={lesson} /> : null}
      {lesson.type === "ASSIGNMENT" ? <AssignmentEditor key={lesson.id} lesson={lesson} /> : null}
      {lesson.type === "LAB" ? <Suspense fallback={null}><LabEditor key={lesson.id} lesson={lesson} /></Suspense> : null}

    </>
  );
});
