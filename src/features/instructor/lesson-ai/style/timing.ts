import type { Scene } from "../model";

/**
 * Time inside one scene, for a timed draw: `t` seconds since the scene began, when each narration sentence starts
 * (from the measured audio in a video, from the estimate in a browser preview) and the scene's length.
 */
export interface SceneClock {
  t: number;
  sentences: number[];
  length: number;
}

/** CHARACTERS a code line types per second once its step begins. */
const TYPE_SPEED = 22;

export function sentenceTime(clock: SceneClock, index: number) {
  if (!clock.sentences.length) return 0;
  return clock.sentences[Math.max(0, Math.min(index, clock.sentences.length - 1))];
}

/** A line with no cue is spread over the sentences, so a draft written before cues still moves (BR-AIS-15). */
function spread(index: number, count: number, clock: SceneClock) {
  return Math.floor((index * clock.sentences.length) / Math.max(count, 1));
}

/** When the scene's line `index` (of `count`) comes in: its cue's sentence; a cue set to null means the scene's start. */
export function lineAt(scene: Scene, index: number, count: number, clock: SceneClock) {
  const cues = scene.cues;
  if (cues) {
    const cue = cues[index];
    return typeof cue === "number" ? sentenceTime(clock, cue) : 0;
  }
  return sentenceTime(clock, spread(index, count, clock));
}

/**
 * How much of a code line is typed: from its type step's sentence, or a spread sentence when it has none. `after` is
 * how many characters of earlier lines on the same sentence are typed first, so a walk step's lines come in one by one.
 */
export function typedChars(cue: number | null, line: number, lineCount: number, length: number, clock: SceneClock, after = 0) {
  const start = sentenceTime(clock, cue ?? spread(line, lineCount, clock)) + after / TYPE_SPEED;
  return Math.max(0, Math.min(length, Math.floor((clock.t - start) * TYPE_SPEED)));
}

const ease = (p: number) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 3;

/** A code scene's steps (BR-AIS-16), with a fallback for a scene that has none: each line typed on a spread sentence. */
export function codeSteps(scene: Scene, lineCount: number, lengths: number[] = []) {
  const steps = scene.steps ?? [];
  const typeAt = Array.from({ length: lineCount }, (_, line) => steps.find((step) => step.action === "type" && step.line === line)?.cue ?? null);
  // characters of the earlier lines that share a line's sentence
  const typeAfter = typeAt.map((cue, line) => cue === null ? 0 : typeAt.slice(0, line).reduce<number>((sum, other, at) => sum + (other === cue ? lengths[at] ?? 0 : 0), 0));
  const focuses = steps.filter((step) => step.action === "focus" && step.text).sort((a, b) => a.cue - b.cue);
  const activeFocus = (clock: SceneClock) => {
    let active = -1;
    focuses.forEach((step, at) => { if (clock.t >= sentenceTime(clock, step.cue)) active = at; });
    return active;
  };
  return {
    typeAt,
    typeAfter,
    focusAt(line: number, clock: SceneClock) {
      const at = activeFocus(clock);
      const step = focuses[at];
      if (!step || step.line !== line || !step.text) return null;
      return { text: step.text, label: step.label ?? "", p: ease((clock.t - sentenceTime(clock, step.cue)) / 0.35) };
    },
    notes(clock: SceneClock | undefined) {
      const at = clock ? activeFocus(clock) : -1;
      return focuses.map((step, index) => ({
        text: step.text ?? "", label: step.label ?? "", now: index === at,
        p: clock ? ease((clock.t - sentenceTime(clock, step.cue)) / 0.4) : 1,
      }));
    },
  };
}
