import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2, NotebookPen, Pencil, Play, Trash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { clock } from "@/features/catalog/components/course/course-model";
import { LessonNoteApi } from "@/shared/api/endpoints/learning-api";
import { useUndoable } from "@/shared/lib/undo";
import { useToastStore } from "@/shared/stores/toast-store";
import type { LessonNote } from "@/shared/types";
import { Segmented } from "@/shared/ui/Tabs";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { playerKeys } from "../lib/player-data";
import { AskSelection } from "./AskSelection";
import { SwipeRow } from "@/shared/ui/SwipeRow";
import { localeOf } from "@/shared/i18n";

interface LessonNotesProps {
  courseId: string;
  lessonId: string;
  isVideo: boolean;
  /** The video's current second when the note is saved; null for other lesson types */
  position: () => number | null;
  onSeek?: (seconds: number) => void;
  /** The page focuses this with the N key */
  textareaId: string;
  /** The lesson's title, quoted when a selected note is sent to the tutor. */
  lessonTitle?: string;
}

/** Notes on every lesson type (D48, one lesson-note API); video notes keep the time and seek on click. */
export function LessonNotes({ courseId, lessonId, isVideo, position, onSeek, textareaId, lessonTitle = "" }: LessonNotesProps) {
  const { t, i18n } = useTranslation("player");
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const undoable = useUndoable();
  // notes deleted and still on offer to undo: hidden at once, removed for real when the toast ends
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [scope, setScope] = useState<"lesson" | "course">("lesson");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [now, setNow] = useState<number | null>(null);

  const lessonNotes = useQuery({
    queryKey: [...playerKeys.notes(courseId), lessonId],
    queryFn: async ({ signal }) => (await LessonNoteApi.listByLesson(courseId, lessonId, { signal })).data ?? [],
  });
  const courseNotes = useQuery({
    queryKey: [...playerKeys.notes(courseId), "all"],
    queryFn: async ({ signal }) => (await LessonNoteApi.listByCourse(courseId, { signal })).data ?? [],
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: playerKeys.notes(courseId) });
  const visible = (list?: LessonNote[]) => (list ?? []).filter((n) => !pending.has(n.id));
  const lessonList = useMemo(() => visible(lessonNotes.data), [lessonNotes.data, pending]); // eslint-disable-line react-hooks/exhaustive-deps
  const courseList = useMemo(() => visible(courseNotes.data), [courseNotes.data, pending]); // eslint-disable-line react-hooks/exhaustive-deps
  const notes = scope === "lesson" ? lessonList : courseList;
  const query = scope === "lesson" ? lessonNotes : courseNotes;
  const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(localeOf(i18n.language)) : "");

  async function save() {
    const content = text.trim();
    if (!content || saving) return;
    setSaving(true);
    try {
      await LessonNoteApi.create(courseId, lessonId, { content, positionSeconds: isVideo ? position() : null });
      setText("");
      await refresh();
    } catch {
      addToast(t("notes.failed"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function update(note: LessonNote) {
    if (!editing?.text.trim()) return;
    try {
      await LessonNoteApi.update(note.id, { content: editing.text.trim(), positionSeconds: note.positionSeconds ?? null });
      setEditing(null);
      await refresh();
    } catch {
      addToast(t("notes.failed"), "error");
    }
  }

  const setHidden = (id: string, hidden: boolean) => setPending((current) => {
    const next = new Set(current);
    if (hidden) next.add(id); else next.delete(id);
    return next;
  });

  function remove(note: LessonNote) {
    void undoable({
      message: t("notes.deleted"),
      apply: () => setHidden(note.id, true),
      revert: () => setHidden(note.id, false),
      commit: async () => {
        await LessonNoteApi.remove(note.id);
        await refresh();
        setHidden(note.id, false);
      },
      errorMessage: t("common:ux.undoFailed"),
    });
  }

  return (
    <div className="flex flex-col gap-3 font-learn">
      <form
        onSubmit={(e) => { e.preventDefault(); void save(); }}
        onFocus={() => setNow(isVideo ? position() : null)}
        className="flex flex-col gap-2 rounded-[14px] bg-surface p-3 shadow-[0_0_0_1.5px_var(--color-brand-subtle)] transition-shadow duration-base ease-standard focus-within:ring-2 focus-within:ring-brand/40"
      >
        {isVideo ? (
          <span className="inline-flex h-6 items-center gap-1.5 self-start rounded-lg bg-ink px-[9px] text-[11.5px] font-extrabold text-white">
            <Clock aria-hidden className="size-3 text-pop" />{t("notes.at", { t: clock(now ?? position() ?? 0) })}
          </span>
        ) : null}
        <textarea
          id={textareaId}
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("notes.placeholder")}
          aria-label={t("notes.inputLabel")}
          className="min-h-11 resize-none border-0 bg-transparent p-0 text-sm font-medium leading-normal text-fg outline-none focus:shadow-none focus:ring-0"
        />
        <div className="flex justify-end">
          <button type="submit" disabled={!text.trim() || saving} className="tactile inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-3.5 text-[13px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
            {saving ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : null}{t("notes.save")}
          </button>
        </div>
      </form>

      <Segmented
        value={scope}
        onChange={setScope}
        aria-label={t("notes.scope")}
        size="sm"
        className="self-start"
        options={[
          { value: "lesson", label: t("notes.lesson", { n: lessonList.length }) },
          { value: "course", label: t("notes.course", { n: courseList.length }) },
        ]}
      />

      {query.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-surface p-4 text-sm font-semibold text-bad-strong ring-1 ring-line">
          <span className="min-w-0 flex-1">{t("notes.loadError")}</span>
          <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>{t("state.retry")}</Button>
        </div>
      ) : query.isPending ? (
        <Skeleton className="h-14 rounded-md" />
      ) : notes.length === 0 ? (
        <p className="m-0 flex items-center gap-2 rounded-xl bg-surface p-4 text-sm font-semibold text-fg-subtle shadow-[0_0_0_1px_var(--color-line)]">
          <NotebookPen aria-hidden className="size-4" />{t("notes.empty")}
        </p>
      ) : (
        <AskSelection title={lessonTitle} className="grid grid-cols-2 gap-2.5 max-md:grid-cols-1">
          {notes.map((note) => (
            <div key={note.id} className="overflow-hidden rounded-xl shadow-[0_0_0_1px_var(--color-line)]">
            <SwipeRow
              className="px-3 py-2.5 text-[13.5px] font-medium leading-normal"
              leading={[{ label: t("notes.edit"), icon: Pencil, tone: "brand", onAction: () => setEditing({ id: note.id, text: note.content }) }]}
              trailing={[{ label: t("notes.delete"), icon: Trash, tone: "danger", onAction: () => remove(note) }]}
            >
              <div className="mb-1 flex items-center gap-2 text-[11.5px] font-bold text-fg-subtle">
                {typeof note.positionSeconds === "number" && note.lessonId === lessonId ? (
                  <button type="button" onClick={() => onSeek?.(note.positionSeconds!)} aria-label={t("notes.seek", { t: clock(note.positionSeconds) })}
                    className="inline-flex h-6 items-center gap-1 rounded-[7px] bg-brand-subtle px-2 text-[11.5px] font-extrabold text-brand">
                    <Play aria-hidden className="size-[11px]" />{clock(note.positionSeconds)}
                  </button>
                ) : typeof note.positionSeconds === "number" ? (
                  <span className="inline-flex h-[22px] items-center rounded-[7px] bg-soft px-2">{clock(note.positionSeconds)}</span>
                ) : null}
                {note.lessonTitle && note.lessonId !== lessonId ? <span className="min-w-0 truncate">{note.lessonTitle}</span> : null}
                <span>· {date(note.createdAt)}</span>
                {/* touch has no hover: the row's own buttons stay on a phone (a swipe reveals the same two) */}
                <span className="ml-auto flex gap-0.5 pointer-fine:hidden">
                  <button type="button" onClick={() => setEditing({ id: note.id, text: note.content })} aria-label={t("notes.edit")} className="grid size-6 place-items-center rounded-md hover:bg-soft hover:text-fg"><Pencil aria-hidden className="size-3.5" /></button>
                  <button type="button" onClick={() => remove(note)} aria-label={t("notes.delete")} className="grid size-6 place-items-center rounded-md hover:bg-soft hover:text-bad"><Trash aria-hidden className="size-3.5" /></button>
                </span>
              </div>
              {editing?.id === note.id ? (
                <form onSubmit={(e) => { e.preventDefault(); void update(note); }} className="flex flex-col gap-2">
                  <textarea rows={3} value={editing.text} onChange={(e) => setEditing({ id: note.id, text: e.target.value })} aria-label={t("notes.inputLabel")}
                    className="w-full resize-y rounded-lg border-0 bg-canvas p-2 text-sm font-medium shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] outline-none" />
                  <span className="flex justify-end gap-2">
                    <button type="button" onClick={() => setEditing(null)} className="h-8 rounded-lg px-3 text-xs font-bold text-fg-muted hover:bg-soft">{t("notes.cancel")}</button>
                    <button type="submit" className="h-8 rounded-lg bg-brand px-3 text-xs font-extrabold text-on-brand">{t("notes.update")}</button>
                  </span>
                </form>
              ) : (
                <p className="m-0 whitespace-pre-wrap">{note.content}</p>
              )}
            </SwipeRow>
            </div>
          ))}
        </AskSelection>
      )}
      <span className="text-xs font-semibold text-fg-subtle">{t("notes.hint")}</span>
    </div>
  );
}
