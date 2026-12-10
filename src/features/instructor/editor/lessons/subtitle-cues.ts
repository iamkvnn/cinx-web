import type { SubtitleQualityReport, SubtitleWordConfidenceItem } from "@/shared/types";

/** One cue being edited; `key` stays with the row while its times and text change. */
export interface Cue {
  key: string;
  start: number;
  end: number;
  text: string;
  /** cue settings after the timing ("align:start …"), kept as they were */
  settings: string;
}

export type CueWarning = "CPS_HIGH" | "LINE_TOO_LONG" | "CUE_TOO_SHORT" | "OVERLAP";
export type CueError = "EMPTY_TEXT" | "END_NOT_AFTER_START" | "STARTS_BEFORE_PREVIOUS";

export interface CueIssues {
  warnings: CueWarning[];
  errors: CueError[];
  /** characters per second, for the CPS warning's text */
  cps: number;
}

export type Thresholds = SubtitleQualityReport["thresholds"];

/** The subtitle worker's defaults (subtitle-ai config); a report carries the values it used. */
export const DEFAULT_THRESHOLDS: Thresholds = { maxLineChars: 52, maxLines: 1, maxCps: 20, minSeconds: 1 };
/** Below this the worker counts a recognised word as doubtful. */
export const LOW_CONFIDENCE = 0.5;

const TIMING = /^((?:\d+:)?\d{1,2}:\d{2}\.\d{3})\s+-->\s+((?:\d+:)?\d{1,2}:\d{2}\.\d{3})(.*)$/;
let nextKey = 0;
const newKey = () => `cue-${++nextKey}`;

/** Seconds from "hh:mm:ss.mmm", "mm:ss.mmm" or "ss.mmm"; NaN when it is not a time. */
export function parseTime(value: string): number {
  const match = /^(?:(\d+):)?(?:(\d{1,2}):)?(\d{1,2})(?:[.,](\d{1,3}))?$/.exec(value.trim());
  if (!match) return Number.NaN;
  const [, a, b, s, ms] = match;
  const hours = a !== undefined && b !== undefined ? Number(a) : 0;
  const minutes = b !== undefined ? Number(b) : a !== undefined ? Number(a) : 0;
  if (minutes > 59 || Number(s) > 59) return Number.NaN;
  return hours * 3600 + minutes * 60 + Number(s) + Number((ms ?? "0").padEnd(3, "0")) / 1000;
}

/** "mm:ss.mmm", with hours in front once the video passes one. */
export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  const ms = total % 1000;
  const tail = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
  return h > 0 ? `${h}:${tail}` : tail;
}

function vttTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(total / 3_600_000);
  return `${String(h).padStart(2, "0")}:${formatTime(seconds).split(":").slice(-2).join(":")}`;
}

/** The cues of a WebVTT file; header, NOTE and STYLE blocks and cue ids are not kept. */
export function parseVtt(content: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = content.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.split("\n");
    const at = lines.findIndex((line) => line.includes("-->"));
    if (at < 0) continue;
    const match = TIMING.exec(lines[at].trim());
    if (!match) continue;
    cues.push({
      key: newKey(),
      start: parseTime(match[1]),
      end: parseTime(match[2]),
      text: lines.slice(at + 1).join("\n").trim(),
      settings: match[3].trim(),
    });
  }
  return cues;
}

/** WebVTT with hh:mm:ss.mmm timings, the form learning's validator accepts. */
export function serializeVtt(cues: Cue[]): string {
  const body = cues
    .map((cue) => `${vttTime(cue.start)} --> ${vttTime(cue.end)}${cue.settings ? ` ${cue.settings}` : ""}\n${cue.text.trim()}`)
    .join("\n\n");
  return `WEBVTT\n\n${body}\n`;
}

export function newCueAfter(cues: Cue[], index: number): Cue {
  const previous = cues[index];
  const next = cues[index + 1];
  const start = previous ? previous.end : 0;
  const end = next ? Math.max(start + 0.5, Math.min(next.start, start + 2)) : start + 2;
  return { key: newKey(), start, end, text: "", settings: "" };
}

const chars = (text: string) => [...text].length;

/**
 * The worker's readability rules (subtitle-ai app/services/quality.py) per cue, so warnings follow the edits; plus the
 * errors that block saving.
 */
export function cueIssues(cues: Cue[], limits: Thresholds): CueIssues[] {
  return cues.map((cue, index) => {
    const previous = index > 0 ? cues[index - 1] : undefined;
    const duration = cue.end - cue.start;
    const lines = cue.text.split("\n");
    const visible = chars(cue.text.replaceAll("\n", ""));
    const cps = duration > 0 ? visible / duration : Infinity;
    const warnings: CueWarning[] = [];
    const errors: CueError[] = [];
    if (!cue.text.trim()) errors.push("EMPTY_TEXT");
    if (!(duration > 0)) errors.push("END_NOT_AFTER_START");
    if (previous && cue.start < previous.start) errors.push("STARTS_BEFORE_PREVIOUS");
    if (duration > 0 && cps > limits.maxCps) warnings.push("CPS_HIGH");
    if (lines.length > limits.maxLines || lines.some((line) => chars(line) > limits.maxLineChars)) warnings.push("LINE_TOO_LONG");
    if (duration > 0 && duration < limits.minSeconds) warnings.push("CUE_TOO_SHORT");
    if (previous && cue.start < previous.end) warnings.push("OVERLAP");
    return { warnings, errors, cps };
  });
}

const normalise = (word: string) => word.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

interface TimedWord {
  start: number;
  end: number;
  word: string;
  key: string;
}

/** The ASR's doubtful words, sorted by time; computed once per track. */
export function doubtfulTimeline(words: SubtitleWordConfidenceItem[]): TimedWord[] {
  return words
    .filter((w) => typeof w.probability === "number" && w.probability < LOW_CONFIDENCE && typeof w.start === "number" && typeof w.end === "number" && w.word)
    .map((w) => ({ start: w.start!, end: w.end!, word: w.word!.trim(), key: normalise(w.word!) }))
    .filter((w) => w.key)
    .sort((a, b) => a.start - b.start);
}

/** Per cue, the doubtful words heard inside its time that its text still contains; edited-away words drop out. */
export function doubtfulByCue(cues: Cue[], timeline: TimedWord[]): string[][] {
  return cues.map((cue) => {
    if (!timeline.length) return [];
    let low = 0;
    let high = timeline.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (timeline[mid].start < cue.start - 0.05) low = mid + 1;
      else high = mid;
    }
    const text = new Set(cue.text.split(/\s+/).map(normalise).filter(Boolean));
    const found = new Set<string>();
    for (let i = low; i < timeline.length && timeline[i].start <= cue.end; i++) {
      if (timeline[i].end <= cue.end + 0.05 && text.has(timeline[i].key)) found.add(timeline[i].word);
    }
    return [...found];
  });
}
