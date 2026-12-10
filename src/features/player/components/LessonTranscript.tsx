import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { clock } from "@/features/catalog/components/course/course-model";
import { cn } from "@/shared/lib/utils";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import type { SubtitleTrackResponse } from "@/shared/types/course";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { parseSubtitles } from "../lib/subtitles";
import { AskSelection } from "./AskSelection";

// after the learner scrolls the list by hand, the active line stops pulling it back for this long
const HOLD_MS = 5000;

interface LessonTranscriptProps {
  tracks: SubtitleTrackResponse[];
  /** The video's current second, or null when no video is playing. */
  time: () => number | null;
  /** Absent when there is no video to seek. */
  onSeek?: (seconds: number) => void;
  lessonTitle: string;
}

/** The subtitle cues as a list: the line being spoken is highlighted and kept in view, a tap on a line seeks the video there. */
export function LessonTranscript({ tracks, time, onSeek, lessonTitle }: LessonTranscriptProps) {
  const { t } = useTranslation("player");
  const reduced = useReducedMotion();
  const track = tracks.find((tr) => tr.isDefault) ?? tracks[0];
  const url = track?.fileUrl;
  const listRef = useRef<HTMLOListElement>(null);
  const heldUntil = useRef(0);
  const [now, setNow] = useState<number | null>(null);

  const cues = useQuery({
    queryKey: ["player", "transcript", url],
    enabled: Boolean(url),
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const res = await fetch(url!, { signal });
      if (!res.ok) throw new Error(`transcript ${res.status}`);
      return parseSubtitles(await res.text());
    },
  });
  const list = useMemo(() => cues.data ?? [], [cues.data]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(time()), 400);
    return () => window.clearInterval(id);
  }, [time]);

  // the last cue that has started: the line stays lit through the gap before the next one
  const active = useMemo(() => {
    if (now === null) return -1;
    let found = -1;
    for (let i = 0; i < list.length && list[i].start <= now; i += 1) found = i;
    return found;
  }, [list, now]);

  useEffect(() => {
    const box = listRef.current;
    const row = box?.children[active] as HTMLElement | undefined;
    if (!box || !row || Date.now() < heldUntil.current) return;
    box.scrollTo({ top: row.offsetTop - box.clientHeight / 2 + row.offsetHeight / 2, behavior: reduced ? "auto" : "smooth" });
  }, [active, reduced]);

  if (cues.isPending) {
    return <div aria-busy className="grid gap-2" role="status" aria-label={t("transcript.loading")}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 rounded-md" />)}</div>;
  }
  if (cues.isError) {
    return (
      <div role="alert" className="flex items-center gap-3 rounded-xl bg-surface p-4 text-sm font-semibold text-fg-muted">
        <ScrollText aria-hidden className="size-4 shrink-0" />
        <span className="flex-1">{t("transcript.failed")}</span>
        <button type="button" onClick={() => void cues.refetch()} className="font-extrabold text-brand hover:underline">{t("transcript.retry")}</button>
      </div>
    );
  }

  const hold = () => { heldUntil.current = Date.now() + HOLD_MS; };
  return (
    <AskSelection title={lessonTitle}>
      <ol
        ref={listRef}
        aria-label={t("transcript.label")}
        onWheel={hold}
        onTouchMove={hold}
        onPointerDown={hold}
        className="relative m-0 max-h-[360px] list-none overflow-y-auto overscroll-contain rounded-xl bg-surface p-0 scrollbar-thin"
      >
        {list.map((cue, i) => {
          const on = i === active;
          return (
            <li key={`${cue.start}-${i}`} aria-current={on ? "true" : undefined} className="relative [&:not(:first-child)]:before:absolute [&:not(:first-child)]:before:inset-x-3 [&:not(:first-child)]:before:top-0 [&:not(:first-child)]:before:h-px [&:not(:first-child)]:before:bg-line">
              {/* a div, not a button: text inside a button cannot be selected, and a selection is how a learner asks CozX */}
              <div
                role="presentation"
                onClick={() => { if (onSeek && !window.getSelection()?.toString()) onSeek(cue.start); }}
                className={cn("flex items-start gap-3 px-3 py-2.5 transition-colors duration-fast ease-standard", on ? "bg-brand-subtle" : onSeek && "cursor-pointer hover:bg-soft")}
              >
                {onSeek ? (
                  <button type="button" onClick={(event) => { event.stopPropagation(); onSeek(cue.start); }} aria-label={t("transcript.seek", { t: clock(cue.start) })} className={cn("mt-0.5 w-11 shrink-0 rounded-sm text-left text-xs font-extrabold tabular-nums hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", on ? "text-brand" : "text-fg-subtle")}>{clock(cue.start)}</button>
                ) : (
                  <span className={cn("mt-0.5 w-11 shrink-0 text-xs font-extrabold tabular-nums", on ? "text-brand" : "text-fg-subtle")}>{clock(cue.start)}</span>
                )}
                <span className={cn("min-w-0 flex-1 text-sm leading-normal", on ? "font-bold text-fg" : "font-medium text-fg-muted")}>{cue.text}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </AskSelection>
  );
}
