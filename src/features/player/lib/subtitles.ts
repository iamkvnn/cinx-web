import type { SubtitleTrackResponse } from "@/shared/types/course";

/** Subtitle files (WebVTT and SRT) parsed into cues, for the transcript view. */
export interface Cue {
  start: number;
  end: number;
  text: string;
}

const TIME = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;
const TARGET = /^\S+/;

function seconds(raw: string): number | null {
  const m = TIME.exec(raw);
  if (!m) return null;
  const ms = Number(m[4].padEnd(3, "0"));
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + ms / 1000;
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " ", "&lrm;": "", "&rlm;": "" };

function clean(text: string) {
  return text
    .replace(/<[^<>]*>/g, "")
    .replace(/&(?:amp|lt|gt|quot|nbsp|lrm|rlm|#39);/g, (e) => ENTITIES[e] ?? e)
    .replace(/\{\\an?\d\}/g, "")
    .trim();
}

/** Parses WebVTT or SRT text; unreadable blocks are skipped, so a damaged file still gives its good cues. */
export function parseSubtitles(source: string): Cue[] {
  const blocks = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter((l) => l.length > 0);
    const at = lines.findIndex((l) => l.includes("-->"));
    if (at < 0 || lines[0].startsWith("NOTE") || lines[0].startsWith("STYLE") || lines[0].startsWith("REGION")) continue;
    const cut = lines[at].indexOf("-->");
    const target = TARGET.exec(lines[at].slice(cut + 3).trimStart());
    const start = seconds(lines[at].slice(0, cut).trimEnd());
    const end = target ? seconds(target[0]) : null;
    if (start === null || end === null) continue;
    const text = clean(lines.slice(at + 1).join("\n"));
    if (text) cues.push({ start, end, text });
  }
  return cues.sort((a, b) => a.start - b.start);
}

/** The cue showing at `time`, or null; `hint` is the previous cue index, which makes steady playback O(1). */
export function cueAt(cues: Cue[], time: number, hint = 0): { cue: Cue | null; index: number } {
  const near = cues[hint];
  if (near && time >= near.start && time < near.end) return { cue: near, index: hint };
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = cues[mid];
    if (time < c.start) hi = mid - 1;
    else if (time >= c.end) lo = mid + 1;
    else return { cue: c, index: mid };
  }
  return { cue: null, index: Math.max(0, Math.min(lo, cues.length - 1)) };
}

/** The tracks a learner can read: READY with a file (the same rule the video's captions use). */
export const readableTracks = (tracks?: SubtitleTrackResponse[]) => (tracks ?? []).filter((track) => track.fileUrl && track.status === "READY");
