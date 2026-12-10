import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, LoaderCircle, Play, Plus, RefreshCw, Replace, Search, ShieldCheck, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SubtitleTrackApi } from "@/shared/api/endpoints/course-api";
import type { SubtitleTrackResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { StudioDialog } from "../../ui/StudioDialog";
import { studioKeys } from "../../lib/studio-keys";
import { useEditor } from "../editor-context";
import { cueIssues, DEFAULT_THRESHOLDS, doubtfulByCue, doubtfulTimeline, formatTime, newCueAfter, parseTime, parseVtt, serializeVtt, type Cue } from "./subtitle-cues";
import { Switch } from "../ui/fields";
import { VideoPlayer } from "./VideoPlayer";

interface SubtitleStudioProps {
  lessonId: string;
  track: SubtitleTrackResponse;
  videoUrl: string;
  seconds: number;
  onChanged: () => Promise<void>;
  onClose: () => void;
}

type Filter = "all" | "check" | "errors";
const SHIFTS = [-0.5, -0.1, 0.1, 0.5];

/**
 * The subtitle workspace: the player shows the line being edited, the lines follow playback, and the
 * tools a whole track needs (filter, find and replace, shift every timing) sit under the player. Save writes the
 * track at once; an AI track awaiting review is approved from here.
 */
export function SubtitleStudio(props: SubtitleStudioProps) {
  const { t } = useTranslation("studio");
  const { courseId } = useEditor();
  const { lessonId, track, onClose } = props;
  const content = useQuery({
    queryKey: studioKeys.editorSubtitleContent(courseId, lessonId, track.id ?? ""),
    queryFn: async () => (await SubtitleTrackApi.getSubtitleContent(courseId, lessonId, track.id!)).data?.content ?? "",
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const title = t("editor.sub.studio.title", { name: track.displayName ?? track.languageCode });
  if (content.data === undefined) {
    return (
      <StudioDialog title={title} closeLabel={t("common.close")} onClose={onClose} className="w-full max-w-7xl">
        {content.isError ? (
          <div role="alert" className="flex items-center gap-2.5 px-5 py-6 text-sm text-fg-muted">
            {t("editor.sub.loadFailed")}
            <button type="button" onClick={() => void content.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
          </div>
        ) : (
          <span aria-busy className="skeleton m-5 block h-96 rounded-md" />
        )}
      </StudioDialog>
    );
  }
  return <Workspace {...props} initial={content.data} title={title} />;
}

function Workspace({ lessonId, track, videoUrl, seconds, onChanged, onClose, initial, title }: SubtitleStudioProps & { initial: string; title: string }) {
  const { t } = useTranslation("studio");
  const { courseId, locked, tracker, toasts } = useEditor();
  const reviewing = track.status === "REVIEW_REQUIRED";
  const limits = track.qualityReport?.thresholds ?? DEFAULT_THRESHOLDS;
  const [cues, setCues] = useState<Cue[]>(() => parseVtt(initial));
  const [baseline, setBaseline] = useState(() => serializeVtt(parseVtt(initial)));
  const [now, setNow] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [follow, setFollow] = useState(true);
  const [busy, setBusy] = useState<"save" | "approve" | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const playerRef = useRef<HTMLVideoElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  // the dialog focuses its first field (find), which would scroll the panes down on open: start at the top
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      rootRef.current?.scrollTo({ top: 0 });
      toolsRef.current?.scrollTo({ top: 0 });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const words = useQuery({
    queryKey: studioKeys.editorSubtitleWords(courseId, lessonId, track.id ?? ""),
    queryFn: async () => (await SubtitleTrackApi.getSubtitleWordConfidence(courseId, lessonId, track.id!)).data?.words ?? [],
    enabled: Boolean(track.wordConfidenceFileKey),
    staleTime: Infinity,
    retry: false,
  });
  const timeline = useMemo(() => doubtfulTimeline(words.data ?? []), [words.data]);
  const serialized = useMemo(() => serializeVtt(cues), [cues]);
  const dirty = serialized !== baseline;
  const issues = useMemo(() => cueIssues(cues, limits), [cues, limits]);
  const doubtful = useMemo(() => doubtfulByCue(cues, timeline), [cues, timeline]);
  const errorRows = issues.filter((i) => i.errors.length).length;
  const checkRows = issues.filter((i, n) => i.warnings.some((w) => w !== "LINE_TOO_LONG") || doubtful[n]?.length).length;
  const active = cues.findIndex((cue) => cue.start <= now && now < cue.end);
  const readOnly = locked || busy !== null;
  const needle = find.trim().toLocaleLowerCase();
  const matches = needle ? cues.reduce((n, c) => n + c.text.toLocaleLowerCase().split(needle).length - 1, 0) : 0;

  const change = useCallback((index: number, patch: Partial<Cue>) => setCues((list) => list.map((cue, i) => (i === index ? { ...cue, ...patch } : cue))), []);
  const seek = (s: number) => {
    const v = playerRef.current;
    if (v) v.currentTime = s;
    setNow(s);
  };

  // the list follows playback, scrolling only its own box
  useEffect(() => {
    if (!follow || active < 0) return;
    const list = listRef.current;
    // while a line is being typed, the list stays where the instructor put it
    if (list?.contains(document.activeElement)) return;
    const row = list?.querySelector<HTMLElement>(`[data-cue="${active}"]`);
    if (!list || !row) return;
    const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    if (top < list.scrollTop || top > list.scrollTop + list.clientHeight - row.offsetHeight) list.scrollTo({ top: top - list.clientHeight / 3, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [active, follow]);

  async function save() {
    if (errorRows || !dirty || busy) return;
    setBusy("save");
    try {
      await tracker.track(`subtitle-content-${track.id}`, () => SubtitleTrackApi.updateSubtitleContent(courseId, lessonId, track.id!, { content: serialized }));
      setBaseline(serialized);
      await onChanged();
      toasts.push({ text: t("editor.sub.review.saved"), tone: "info" });
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  async function approve() {
    if (errorRows || busy) return;
    setBusy("approve");
    try {
      await tracker.track(`subtitle-approve-${track.id}`, async () => {
        if (dirty) await SubtitleTrackApi.updateSubtitleContent(courseId, lessonId, track.id!, { content: serialized });
        await SubtitleTrackApi.approveSubtitle(courseId, lessonId, track.id!);
      });
      await onChanged();
      toasts.push({ text: t("editor.sub.review.approved"), tone: "info" });
      onClose();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error" });
      setBusy(null);
    }
  }

  const close = () => (busy ? undefined : dirty ? setConfirmDiscard(true) : onClose());
  const shown = cues
    .map((cue, index) => ({ cue, index }))
    .filter(({ index }) => (filter === "errors" ? issues[index].errors.length : filter === "check" ? issues[index].warnings.some((w) => w !== "LINE_TOO_LONG") || doubtful[index]?.length : true));
  const changes = dirty ? cues.filter((c, i) => serializeVtt([c]) !== serializeVtt(parseVtt(baseline).slice(i, i + 1))).length : 0;

  return (
    <StudioDialog
      title={title}
      subtitle={reviewing ? t("editor.sub.review.subtitle") : t("editor.sub.review.editSubtitle")}
      closeLabel={t("common.close")}
      onClose={close}
      initialFocus="[role=radio][aria-checked=true]"
      className="flex h-[calc(100dvh-2rem)] w-full max-w-7xl flex-col overflow-hidden"
      footer={
        <>
          <span role="status" className="mr-auto inline-flex items-center gap-2 self-center text-sm font-medium text-fg-muted">
            {errorRows ? <><CircleAlert aria-hidden className="size-4 text-bad" /><span className="text-bad-strong">{t("editor.sub.review.blocked", { count: errorRows })}</span></> : dirty ? t("editor.sub.studio.unsaved", { count: Math.max(1, changes) }) : t("editor.sub.studio.clean")}
          </span>
          {dirty && !readOnly ? <button type="button" onClick={() => setCues(parseVtt(baseline))} className={btn("ghost")}><Undo2 aria-hidden />{t("editor.sub.studio.revert")}</button> : null}
          <button type="button" onClick={close} disabled={busy !== null} className={btn("ghost")}>{t("common.close")}</button>
          {locked ? null : (
            <button type="button" onClick={() => void save()} disabled={!dirty || errorRows > 0 || busy !== null} aria-busy={busy === "save"} className={btn(reviewing ? "ghost" : "primary")}>
              {busy === "save" ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}
              {t("editor.sub.review.save")}
            </button>
          )}
          {reviewing && !locked ? (
            <button type="button" onClick={() => void approve()} disabled={errorRows > 0 || busy !== null} aria-busy={busy === "approve"} className={btn("ok")}>
              {busy === "approve" ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <ShieldCheck aria-hidden />}
              {t("editor.sub.review.approve")}
            </button>
          ) : null}
        </>
      }
    >
      <div
        role="presentation"
        ref={rootRef}
        className="group/studio grid min-h-0 flex-1 grid-cols-5 bg-canvas max-lg:block max-lg:overflow-y-auto max-sm:scroll-pt-80 max-sm:has-[ol_textarea:focus]:scroll-pt-4 max-lg:[@media(max-height:640px)]:scroll-pt-4"
        onFocus={(e) => {
          // on a phone this box scrolls: a field half under the footer (or under the pinned player) is brought fully in
          const root = rootRef.current;
          if (!root || root.scrollHeight <= root.clientHeight + 1) return;
          const r = (e.target as HTMLElement).getBoundingClientRect();
          const c = root.getBoundingClientRect();
          const top = c.top + (Number.parseFloat(getComputedStyle(root).scrollPaddingTop) || 0);
          if (r.bottom > c.bottom - 8) root.scrollTop += r.bottom - c.bottom + 16;
          else if (r.top < top) root.scrollTop -= top - r.top + 8;
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.code === "KeyS") {
            e.preventDefault();
            void save();
          }
        }}
      >
        <div ref={toolsRef} className="col-span-2 min-h-0 overflow-y-auto p-5 scrollbar-thin max-lg:contents">
          {/* on a phone the player stays in view while the lines scroll under it */}
          <div className="max-sm:sticky max-sm:top-0 max-sm:z-sticky max-lg:bg-canvas max-sm:group-has-[ol_textarea:focus]/studio:static max-lg:[@media(max-height:640px)]:static max-lg:px-5 max-lg:pb-3 max-lg:pt-4 max-lg:shadow-xs">
          <VideoPlayer
            src={videoUrl}
            title={title}
            seconds={seconds}
            tracks={[]}
            questions={[]}
            playerRef={playerRef}
            locked
            overlayText={active >= 0 ? cues[active].text : ""}
            onTime={setNow}
            onLoadedMetadata={() => undefined}
            onQuestion={() => undefined}
          />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-1 rounded-md bg-soft p-1 max-lg:mx-5" role="radiogroup" aria-label={t("editor.sub.studio.filter")}>
            {(["all", "check", "errors"] as const).map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={filter === f}
                onClick={() => setFilter(f)}
                className={cn("flex h-9 items-center justify-center gap-1.5 rounded-sm text-sm font-semibold transition-colors duration-fast", filter === f ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}
              >
                {t(`editor.sub.studio.show.${f}`)}
                <span className={cn("text-xs tabular-nums", f === "errors" && errorRows ? "text-bad-strong" : f === "check" && checkRows ? "font-bold text-fg" : "text-fg-subtle")}>{f === "all" ? cues.length : f === "check" ? checkRows : errorRows}</span>
              </button>
            ))}
          </div>

          <section aria-label={t("editor.sub.studio.findTitle")} className="mt-4 rounded-md bg-surface p-4 ring-1 ring-line max-lg:mx-5">
            <h3 className="m-0 mb-3 flex items-center gap-2 text-sm font-bold"><Search aria-hidden className="size-4 text-fg-subtle" />{t("editor.sub.studio.findTitle")}</h3>
            <div className="grid gap-2">
              <input value={find} onChange={(e) => setFind(e.target.value)} placeholder={t("editor.sub.studio.find")} aria-label={t("editor.sub.studio.find")} className="h-9 rounded-ctl border-0 bg-surface px-3 text-sm ring-1 ring-line-strong placeholder:text-fg-subtle focus:ring-2 focus:ring-brand/50" />
              <div className="flex gap-2">
                <input value={replace} onChange={(e) => setReplace(e.target.value)} placeholder={t("editor.sub.studio.replace")} aria-label={t("editor.sub.studio.replace")} className="h-9 min-w-0 flex-1 rounded-ctl border-0 bg-surface px-3 text-sm ring-1 ring-line-strong placeholder:text-fg-subtle focus:ring-2 focus:ring-brand/50" />
                <button
                  type="button"
                  disabled={!matches || readOnly}
                  onClick={() => {
                    const re = new RegExp(find.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
                    setCues((list) => list.map((c) => ({ ...c, text: c.text.replace(re, replace) })));
                  }}
                  className={btn("ghost", "md", "h-9")}
                >
                  <Replace aria-hidden />
                  {t("editor.sub.studio.replaceAll", { count: matches })}
                </button>
              </div>
            </div>
          </section>

          <section aria-label={t("editor.sub.studio.shiftTitle")} className="mt-3 rounded-md bg-surface p-4 ring-1 ring-line max-lg:mx-5 max-lg:mb-5">
            <h3 className="m-0 mb-1 text-sm font-bold">{t("editor.sub.studio.shiftTitle")}</h3>
            <p className="m-0 mb-3 text-xs text-fg-muted">{t("editor.sub.studio.shiftHint")}</p>
            <div className="grid grid-cols-4 gap-2">
              {SHIFTS.map((d) => (
                <button key={d} type="button" disabled={readOnly} onClick={() => setCues((list) => list.map((c) => ({ ...c, start: Math.max(0, c.start + d), end: Math.max(0.1, c.end + d) })))} className={btn("ghost", "sm", "tabular-nums")}>
                  {d > 0 ? "+" : "−"}{Math.abs(d).toFixed(1)}s
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="col-span-3 flex min-h-0 flex-col border-l border-line bg-surface max-lg:border-l-0 max-lg:border-t">
          <div className="flex min-h-12 items-center gap-3 border-b border-line px-5">
            <b className="text-sm font-bold">{t("editor.sub.review.lines", { count: cues.length })}</b>
            <span className="flex-1" />
            <Switch id="sub-follow" checked={follow} onChange={setFollow} label={t("editor.sub.studio.follow")} />
          </div>
          <ol ref={listRef} className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-2 scrollbar-thin max-lg:overflow-visible">
            {shown.map(({ cue, index }) => {
              const issue = issues[index];
              const hit = needle && cue.text.toLocaleLowerCase().includes(needle);
              return (
                <li
                  key={cue.key}
                  data-cue={index}
                  className={cn(
                    "group grid grid-cols-12 gap-3 rounded-md px-3 py-2.5 transition-colors duration-fast",
                    index === active ? "relative bg-brand-subtle/40 before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-brand" : "hover:bg-canvas",
                    issue.errors.length ? "ring-1 ring-bad/40" : null,
                  )}
                >
                  <div className="col-span-1 flex flex-col items-center gap-1 pt-1">
                    <span className="text-xs font-bold tabular-nums text-fg-subtle">{index + 1}</span>
                    <button type="button" onClick={() => { seek(cue.start); void playerRef.current?.play().catch(() => undefined); }} aria-label={t("editor.sub.review.seek", { n: index + 1 })} className="grid size-8 place-items-center rounded-sm text-fg-muted hover:bg-surface hover:text-brand [&_svg]:size-4"><Play aria-hidden /></button>
                  </div>
                  <div className="col-span-10 min-w-0">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs tabular-nums">
                      <TimeChip label={t("editor.sub.review.start", { n: index + 1 })} value={cue.start} readOnly={readOnly} onChange={(v) => change(index, { start: v })} />
                      <span aria-hidden className="text-fg-subtle">→</span>
                      <TimeChip label={t("editor.sub.review.end", { n: index + 1 })} value={cue.end} readOnly={readOnly} onChange={(v) => change(index, { end: v })} />
                      <span className="text-fg-subtle">{(cue.end - cue.start).toFixed(1)}s</span>
                    </div>
                    <textarea
                      value={cue.text}
                      readOnly={readOnly}
                      rows={1}
                      onChange={(e) => change(index, { text: e.target.value })}
                      onFocus={() => seek(cue.start)}
                      aria-label={t("editor.sub.review.text", { n: index + 1 })}
                      className={cn("block w-full resize-none overflow-hidden rounded-sm border-0 bg-transparent field-sizing-content px-2 py-1.5 text-base leading-snug text-fg transition-shadow duration-fast hover:bg-surface hover:ring-1 hover:ring-line focus:bg-surface focus:ring-2 focus:ring-brand/40", hit && "bg-pop-subtle")}
                    />
                    {issue.errors.length || issue.warnings.length || doubtful[index]?.length ? (
                      <ul className="m-0 mt-1.5 flex list-none flex-wrap gap-1.5 p-0">
                        {issue.errors.map((e) => <li key={e} className="rounded-md bg-bad-subtle px-1.5 py-0.5 text-xs font-semibold text-bad-strong">{t(`editor.sub.review.error.${e}`)}</li>)}
                        {issue.warnings.filter((w) => w === "LINE_TOO_LONG").map((w) => <li key={w} className="px-0.5 py-0.5 text-xs text-fg-subtle">{t("editor.sub.studio.length", { n: cue.text.replaceAll("\n", "").length, max: limits.maxLineChars })}</li>)}
                        {issue.warnings.filter((w) => w !== "LINE_TOO_LONG").map((w) => <li key={w} className="rounded-md bg-warn-subtle px-1.5 py-0.5 text-xs font-semibold text-warn-strong">{t(`editor.sub.review.warn.${w}`, { cps: issue.cps.toFixed(0), max: w === "CPS_HIGH" ? limits.maxCps : limits.maxLineChars, min: limits.minSeconds })}</li>)}
                        {doubtful[index]?.length ? <li className="rounded-md bg-soft px-1.5 py-0.5 text-xs font-semibold text-fg-muted">{t("editor.sub.review.doubtful", { words: doubtful[index].join(", ") })}</li> : null}
                      </ul>
                    ) : null}
                  </div>
                  {readOnly ? <span /> : (
                    <div className="invisible col-span-1 flex flex-col items-center gap-1 pt-1 opacity-0 transition-[opacity,visibility] duration-fast group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 [@media(hover:none)]:visible [@media(hover:none)]:opacity-100">
                      <button type="button" onClick={() => setCues((list) => [...list.slice(0, index + 1), newCueAfter(list, index), ...list.slice(index + 1)])} aria-label={t("editor.sub.review.addCue", { n: index + 1 })} title={t("editor.sub.review.addCue", { n: index + 1 })} className="grid size-8 place-items-center rounded-sm text-fg-muted hover:bg-surface hover:text-brand [&_svg]:size-4"><Plus aria-hidden /></button>
                      <button type="button" onClick={() => setCues((list) => list.filter((_, i) => i !== index))} aria-label={t("editor.sub.review.removeCue", { n: index + 1 })} title={t("editor.sub.review.removeCue", { n: index + 1 })} className="grid size-8 place-items-center rounded-sm text-fg-muted hover:bg-bad-subtle hover:text-bad-strong [&_svg]:size-4"><Trash2 aria-hidden /></button>
                    </div>
                  )}
                </li>
              );
            })}
            {shown.length === 0 ? <li className="px-4 py-8 text-center text-sm text-fg-subtle">{t("editor.sub.review.noIssues")}</li> : null}
          </ol>
        </div>
      </div>

      {confirmDiscard ? (
        <ConfirmDialog title={t("editor.sub.review.discardTitle")} confirmLabel={t("editor.sub.review.discard")} tone="badSolid" onConfirm={async () => onClose()} onClose={() => setConfirmDiscard(false)} />
      ) : null}
    </StudioDialog>
  );
}

/** A cue's start or end: reads like a chip, edits like a field, and nudges by a tenth of a second with ↑ and ↓. */
function TimeChip({ label, value, readOnly, onChange }: { label: string; value: number; readOnly: boolean; onChange: (seconds: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? formatTime(value);
  return (
    <input
      value={shown}
      readOnly={readOnly}
      aria-label={label}
      onFocus={() => setDraft(formatTime(value))}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const parsed = draft === null ? Number.NaN : parseTime(draft);
        if (Number.isFinite(parsed)) onChange(parsed);
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.code === "ArrowUp" || e.code === "ArrowDown") {
          e.preventDefault();
          const next = Math.max(0, value + (e.code === "ArrowUp" ? 0.1 : -0.1));
          onChange(next);
          setDraft(formatTime(next));
        } else if (e.code === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="h-7 w-26 rounded-sm border-0 bg-surface px-2 text-center text-xs font-medium tabular-nums text-fg-muted ring-1 ring-line transition-shadow duration-fast hover:ring-line-strong focus:text-fg focus:ring-2 focus:ring-brand/50"
    />
  );
}
