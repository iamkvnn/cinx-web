import type { AiBuildAllowance, AiLessonBuild } from "@/shared/api/endpoints/ai-build-api";
import type { LessonDraft, Scene, SceneChanges, SceneContent, SceneKind, SceneOp } from "@/shared/api/endpoints/lesson-draft-api";
import { localeOf } from "@/shared/i18n";

export type { LessonDraft, Scene, SceneKind, SceneSource } from "@/shared/api/endpoints/lesson-draft-api";

/** A scene as the views draw it: the server's scene plus the agent's mark from the last turn. */
export type ViewScene = Scene & { changed?: boolean };

/** The VieNeu preset voices the render worker offers (`render` › `src/tts/voices.ts`), in order; the first is the default. */
export const VOICE_PRESETS = [
  { id: "vieneu-mai-anh", region: "north", gender: "female" },
  { id: "vieneu-minh-quan", region: "north", gender: "male" },
  { id: "vieneu-ngoc-huyen", region: "north", gender: "female" },
  { id: "vieneu-quang-son", region: "central", gender: "male" },
  { id: "vieneu-thai-son", region: "south", gender: "male" },
] as const;

export const DEFAULT_VOICE: string = VOICE_PRESETS[0].id;
/** The instructor's own recorded voice, as the build request names it (BR-AIC-11). */
export const OWN_VOICE = "own";

/** A voice id the draft or a build may carry; anything else falls back to the default. */
export const knownVoice = (id: string | null | undefined): id is string => !!id && (id === OWN_VOICE || VOICE_PRESETS.some((voice) => voice.id === id));

export const KINDS: SceneKind[] = ["title", "bullets", "code", "compare", "takeaway"];

/** What the plan lets this lesson's owner do, as the toolbar and the export dialogs read it. */
export interface PlanAllowance {
  /** false until the plan view has loaded or when it failed: nothing is locked and the server decides */
  known: boolean;
  slides: boolean;
  video: boolean;
  minutesLeft: number;
  minutesTotal: number;
  maxVideoMinutes: number;
  /** ISO timestamp the minutes come back, or null */
  resetsAt: string | null;
}

export function planOf(allowance: AiBuildAllowance | undefined): PlanAllowance {
  if (!allowance) return { known: false, slides: true, video: true, minutesLeft: 0, minutesTotal: 0, maxVideoMinutes: 0, resetsAt: null };
  return {
    known: true,
    slides: allowance.slidesAllowed,
    video: allowance.videoAllowed,
    minutesLeft: allowance.videoMinutesLeft ?? 0,
    minutesTotal: allowance.videoMinutesTotal ?? 0,
    maxVideoMinutes: allowance.maxVideoMinutes ?? 0,
    resetsAt: allowance.resetsAt,
  };
}

export function totalSeconds(scenes: Scene[]) {
  return scenes.reduce((sum, scene) => sum + scene.seconds, 0);
}

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
}

/** "dd/MM" of the day minutes come back. */
export function shortDay(iso: string | null, language: string) {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(localeOf(language), { day: "2-digit", month: "2-digit" }).format(date);
}

/** AI scenes with nothing to point back to (BR-AIC-09). */
export const isUnsourced = (scene: Scene) => scene.origin === "ai" && scene.sources.length === 0;

// the server's estimate (`estimate_seconds`): spoken Vietnamese at about 150 words a minute, never under 4 s
export function estimateSeconds(narration: string) {
  const words = narration.split(/\s+/).filter(Boolean).length;
  return Math.max(4, Math.round(words / 2.5));
}

/** The scene redrawn as another kind from the text it has, as the server does it (`reshape`): nothing is invented. */
export function reshape<T extends SceneContent>(scene: T): T {
  const lines = scene.lines.filter(Boolean);
  const next = { ...scene };
  if (next.kind === "compare" && (next.columns?.length ?? 0) !== 2) {
    const half = Math.ceil(lines.length / 2);
    next.columns = [{ title: "", items: lines.slice(0, half).slice(0, 6) }, { title: "", items: lines.slice(half).slice(0, 6) }];
  }
  if (next.kind === "code" && !(next.code ?? "").trim()) next.code = lines.join("\n") || "…";
  return next;
}

/** The lines a scene shows whatever its kind, to carry them over to another one. */
export function textOf(scene: SceneContent): string[] {
  if (scene.lines.length) return scene.lines;
  return scene.code?.split("\n").filter(Boolean) ?? scene.columns?.flatMap((column) => column.items) ?? [];
}

export function blankContent(heading: string, line: string): SceneContent {
  return { kind: "bullets", heading, lines: [line], code: null, columns: null, narration: "" };
}

/** The scenes after the operations, as the server will compute them, so an edit shows before it is saved. */
export function applyOps(scenes: Scene[], ops: SceneOp[]): Scene[] {
  let result = scenes;
  for (const op of ops) {
    if (op.op === "update") {
      const { op: _op, sceneId, ...changes } = op;
      result = result.map((scene) => {
        if (scene.id !== sceneId) return scene;
        const merged = { ...scene, ...(changes as SceneChanges), origin: "instructor" as const };
        return { ...reshape(merged), seconds: estimateSeconds(merged.narration) };
      });
    } else if (op.op === "insert") {
      const id = op.sceneId ?? `n${Math.random().toString(36).slice(2, 10)}`;
      const scene: Scene = { ...op.scene, id, seconds: estimateSeconds(op.scene.narration), sources: [], origin: "instructor" };
      result = [...result.slice(0, op.index), scene, ...result.slice(op.index)];
    } else if (op.op === "delete") {
      result = result.length > 1 ? result.filter((scene) => scene.id !== op.sceneId) : result;
    } else {
      const from = result.findIndex((scene) => scene.id === op.sceneId);
      if (from < 0) continue;
      const next = [...result];
      const [scene] = next.splice(from, 1);
      next.splice(Math.min(op.index, next.length), 0, scene);
      result = next;
    }
  }
  return result;
}

/** Update operations on one scene are one operation: the later fields win. */
export function pushOp(queue: SceneOp[], op: SceneOp): SceneOp[] {
  const last = queue[queue.length - 1];
  if (last?.op === "update" && op.op === "update" && last.sceneId === op.sceneId) return [...queue.slice(0, -1), { ...last, ...op }];
  return [...queue, op];
}

export type BuildView =
  | { state: "running"; build: AiLessonBuild }
  | { state: "failed"; build: AiLessonBuild }
  | { state: "ready"; build: AiLessonBuild }
  | { state: "stale"; build: AiLessonBuild };

const ACTIVE = new Set(["QUEUED", "RUNNING"]);
export const isActive = (build: AiLessonBuild) => ACTIVE.has(build.status);

/**
 * The lesson's one video build for the bar: a running one, else the newest that failed or is ready. A build the
 * instructor attached or cancelled leaves no bar. A ready build the script has outgrown is stale.
 */
export function videoBuildView(builds: AiLessonBuild[], draft: LessonDraft | undefined): BuildView | null {
  const newest = builds.find((build) => build.kind === "VIDEO");
  if (!newest) return null;
  if (isActive(newest)) return { state: "running", build: newest };
  if (newest.status === "FAILED") return { state: "failed", build: newest };
  if (newest.status === "READY") return { state: draft && draft.version > newest.draftVersion ? "stale" : "ready", build: newest };
  return null;
}

/** The minutes the build holds for the parts already built when cancelled now. */
export function chargedIfCancelled(build: AiLessonBuild) {
  return Math.ceil((build.estimatedSeconds * (build.percent / 100)) / 60);
}

/** The scene a running build is on, from its percent. */
export function sceneOfBuild(build: AiLessonBuild, total: number) {
  return Math.min(total, Math.max(1, Math.ceil((build.percent / 100) * total)));
}
