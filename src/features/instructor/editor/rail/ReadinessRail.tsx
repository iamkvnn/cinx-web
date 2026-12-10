import { memo, useId } from "react";
import { Flag, RefreshCw, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseLifecycle, CourseReadiness, CourseRole, ReviewNote } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { mmss } from "../../lib/studio-format";
import type { EditorPageKey } from "../editor-model";
import type { CourseFormErrors } from "../lib/course-form";
import { StatusCircle, type CircleState } from "../ui/StatusGlyphs";
import { ReadinessHero } from "./ReadinessHero";
import { buildRail, type RailItem } from "./rail-model";

export type JumpTarget = { page: EditorPageKey } | { lessonId: string; second: number | null } | { firstEmpty: true } | { addChapter: true };

interface ReadinessRailProps {
  readiness: CourseReadiness | null | undefined;
  /** the readiness read is loading or failed: the ring is a skeleton, or a line with a retry */
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  errors: CourseFormErrors;
  /** the non-blocking items */
  nice: { goals: number; hasIntroVideo: boolean };
  role: CourseRole;
  lifecycle: CourseLifecycle;
  notes?: ReviewNote[];
  /** the course-level reason sent with the rejection */
  reason?: string | null;
  onJump: (target: JumpTarget) => void;
  onSubmit: () => void;
  onQueue: () => void;
}

const SUBMIT_LABEL: Partial<Record<CourseLifecycle, string>> = { NEEDS_FIX: "editor.rail.resubmit", LIVE: "editor.submit.update" };

/** The checklist, the non-blocking items, the submit gate and, after a rejection, the review notes. */
/** Memoised for the same reason as the tree: its props change far less often than the shell renders. */
export const ReadinessRail = memo(function ReadinessRail({ readiness, loading, failed, onRetry, errors, nice, role, lifecycle, notes = [], reason, onJump, onSubmit, onQueue }: ReadinessRailProps) {
  const { t } = useTranslation("studio");
  const whyId = useId();
  const items = buildRail(readiness, errors);
  const done = items.filter((i) => i.state === "ok").length;
  const ready = Boolean(readiness?.ready) && items.every((i) => i.state === "ok");
  const locked = lifecycle === "IN_REVIEW" || lifecycle === "ARCHIVED";
  const canSubmit = role === "OWNER" || role === "MANAGER";
  const open = ready && canSubmit && !locked;
  const remaining = items.filter((i) => i.state !== "ok");
  const goalState: CircleState = nice.goals >= 5 ? "ok" : nice.goals > 0 ? "part" : "todo";

  const label = (item: RailItem) => {
    if (item.key === "lessons") {
      if (item.state === "ok") return t("editor.rail.allLessons");
      return item.empty ? t("editor.rail.emptyLessons", { count: item.empty }) : t("editor.rail.noLesson");
    }
    return t(`editor.rail.item.${item.key}`);
  };
  const note = (item: RailItem) => {
    const n = item.note;
    if (!n) return null;
    if (n.key === "ratio") return `${n.ready}/${n.total}`;
    if (n.key === "errors") return t("editor.rail.errors", { count: n.n });
    return t(`editor.rail.note.${n.key}`);
  };
  const reasonLines = remaining.map(label);

  const rowCls = "flex min-h-11 w-full items-center gap-3 rounded-[10px] px-2.5 text-left text-sm font-medium text-fg-muted hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30";

  return (
    <aside aria-label={t("editor.rail.title")} className={cn("min-w-0 max-w-full break-words px-4 pb-24", "pt-1")}>
      {!loading ? <ReadinessHero readiness={readiness} done={done} total={items.length} ready={ready} onOpenLesson={(lessonId) => onJump({ lessonId, second: null })} onQueue={locked ? undefined : onQueue} /> : null}
      <h2 hidden={!loading} className="m-0 mb-1 flex items-center gap-2.5 text-sm font-semibold leading-snug">
        {loading ? (
          <span aria-hidden className="skeleton block size-[38px] rounded-full" />
        ) : (
          <span
            role="img"
            aria-label={t("editor.rail.ringLabel", { done, total: items.length })}
            className="grid size-[38px] shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(var(--color-ok) ${Math.round((done / items.length) * 100)}%, var(--color-line) 0)` }}
          >
            <i className="grid size-7 place-items-center rounded-full bg-surface text-xs font-semibold not-italic">{done}/{items.length}</i>
          </span>
        )}
        {ready ? t("editor.rail.ready") : t("editor.rail.title")}
      </h2>
      <p hidden={!loading} className="m-0 mb-3 text-[12.5px] font-normal leading-snug text-fg-subtle">{ready ? t("editor.rail.readyText") : t("editor.rail.sub")}</p>

      {failed ? (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px] text-fg-muted">
          {t("editor.rail.loadFailed")}
          <button type="button" onClick={onRetry} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </div>
      ) : null}

      <ul className="m-0 list-none p-0">
        {loading ? [0, 1, 2, 3].map((i) => <li key={i} className="px-2.5 py-2.5"><span aria-hidden className="skeleton block h-5 rounded-md" /></li>) : items.filter((it) => it.key !== "lessons" || it.state === "ok").map((item) => (
          <li key={item.key} className="flex items-center">
            <button
              type="button"
              onClick={() => onJump(item.page ? { page: item.page } : item.empty ? { firstEmpty: true } : { addChapter: true })}
              disabled={item.state === "ok" && !item.page}
              className={cn(rowCls, "min-w-0 flex-1")}
            >
              <StatusCircle state={item.state} />
              <span className="min-w-0">{label(item)}</span>
              {note(item) && item.key !== "lessons" ? <b className={cn("ml-auto shrink-0 text-[12.5px] font-medium", item.state === "ok" ? "text-fg-subtle" : "text-warn-strong")}>{note(item)}</b> : null}
              {item.key === "lessons" && item.state === "ok" && note(item) ? <b className="ml-auto shrink-0 text-[12.5px] font-medium text-fg-subtle">{note(item)}</b> : null}
            </button>
            {item.key === "lessons" && item.empty && !locked ? (
              <button type="button" onClick={onQueue} className="ml-1 inline-flex min-h-6 shrink-0 items-center rounded-md px-1.5 py-1 text-xs font-semibold leading-tight text-warn-strong hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30">{t("editor.rail.queue")}</button>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="mx-2.5 mb-1 mt-3.5 text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{t("editor.rail.nice")}</div>
      <ul className="m-0 list-none p-0">
        <li>
          <button type="button" onClick={() => onJump({ page: "intro" })} className={rowCls}>
            <StatusCircle state={goalState} fraction={nice.goals / 5} />
            <span className="min-w-0">{t("editor.rail.goals")}</span>
            {goalState !== "ok" ? <b className="ml-auto text-[12.5px] font-medium text-warn-strong">{nice.goals}/5</b> : null}
          </button>
        </li>
        <li>
          <button type="button" onClick={() => onJump({ page: "intro" })} className={rowCls}>
            <StatusCircle state={nice.hasIntroVideo ? "ok" : "todo"} />
            {t("editor.rail.introVideo")}
          </button>
        </li>
      </ul>

      <div className="relative mt-4 [&:hover>[role=tooltip]]:block [&:focus-within>[role=tooltip]]:block">
        <button
          type="button"
          onClick={() => open && onSubmit()}
          aria-disabled={!open}
          aria-describedby={!open && !locked ? whyId : undefined}
          className={cn(btn(open ? "primary" : "plain", "md", "w-full"), !open && "cursor-not-allowed bg-soft text-fg-subtle hover:bg-soft hover:text-fg-subtle")}
        >
          <Send aria-hidden />
          {t(SUBMIT_LABEL[lifecycle] ?? "editor.rail.submit")}
        </button>
        {!open && !locked && canSubmit ? <p className="m-0 mt-2 text-center text-xs font-medium text-fg-muted">{t("editor.rail.v2.remaining", { count: remaining.length })}</p> : null}
        {!open && !locked ? (
          <div id={whyId} role="tooltip" className="absolute left-0 top-11 z-10 hidden w-[min(260px,100%)] max-w-full rounded-[10px] bg-ink px-3 py-2.5 text-[12.5px] leading-relaxed text-white">
            {!canSubmit ? <b className="font-semibold">{t("editor.rail.ownerOnly")}</b> : (
              <>
                <b className="font-semibold">{t("editor.rail.remaining", { count: remaining.length })}</b>
                <br />
                {reasonLines.join(" · ")}
              </>
            )}
          </div>
        ) : null}
      </div>

      {lifecycle === "NEEDS_FIX" && (notes.length > 0 || reason) ? (
        <>
          <hr className="my-[18px] border-0 border-t border-line" />
          <h2 className="m-0 mb-1.5 text-[13.5px] font-semibold leading-normal">{t("editor.rail.notes")}<span className="ml-1.5 text-xs font-normal text-fg-subtle">{notes.length}</span></h2>
          {reason ? <div className="border-t border-line py-2.5 text-[12.5px] leading-snug"><small className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-fg-muted [&_svg]:size-[13px]"><Flag aria-hidden />{t("editor.rail.reason")}</small>{reason}</div> : null}
          {notes.map((note) => {
            const lesson = note.target === "LESSON" && note.lessonId;
            const page: EditorPageKey | null = note.target === "COVER" ? "intro" : note.target === "DESCRIPTION" ? "info" : note.target === "PRICING" ? "price" : null;
            const where = lesson
              ? [note.sectionTitle, note.lessonTitle, note.videoSecond !== null ? mmss(note.videoSecond) : null].filter(Boolean).join(" · ")
              : t(`editor.rail.target.${note.target}`);
            return (
              <div key={note.id} className="border-t border-line py-2.5 text-[12.5px] leading-snug">
                <small className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-bad-strong [&_svg]:size-[13px]"><Flag aria-hidden />{where}</small>
                {note.content}
                {lesson || page ? (
                  <div>
                    <button type="button" onClick={() => onJump(lesson ? { lessonId: note.lessonId!, second: note.videoSecond } : { page: page! })} className="mt-1 inline-flex min-h-6 items-center text-[12.5px] font-semibold text-brand hover:underline">{t("editor.rail.openHere")}</button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </>
      ) : null}

      <hr className="my-[18px] border-0 border-t border-line" />
      <p className="m-0 text-[12.5px] font-normal leading-relaxed text-fg-muted"><b className="font-semibold text-fg">{t("editor.rail.tipLabel")}</b> {t("editor.rail.tip")}</p>
    </aside>
  );
});
