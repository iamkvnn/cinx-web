import type { AvatarLook, SeasonKind } from "../look";
import type { SeasonItem } from "../season-layout";
import type { CampusColors } from "../theme";
import type { AreaId } from "../world";

/**
 * The contract of the 2D view. The engine fills it every frame; world2d.ts and people2d.ts draw from it.
 *
 * Coordinates: world units, the same as the 3D world. Screen x grows with world x, screen y grows with world z
 * (north, -z, is up). One world unit is about one avatar's width.
 *
 * Projection: a three-quarter top-down view (as in cosy top-down games). The ground is seen from above; anything
 * standing shows its front face, drawn upward from its base: a point `y` units high appears `y × HEIGHT` units higher
 * on screen than its base. Standing things are depth-sorted by the z of their base, so people walk behind a tree or a
 * building and in front of it. Light comes from the top left; shadows fall down and to the right.
 */

/** How much of an object's height shows on screen, as a share of the same length on the ground. */
export const HEIGHT = 0.8;

/** The camera of the 2D view: the world point at the screen's centre and how many CSS pixels one unit takes. */
export interface FlatCamera {
  x: number;
  z: number;
  scale: number;
  /** The canvas size in CSS pixels. */
  w: number;
  h: number;
}

/** A still thing of the world, recorded where the 3D world builder placed it, so 2D and 3D collide the same. */
export type FlatProp =
  | { kind: "tree"; x: number; z: number; r: number; color: string }
  | { kind: "bush"; x: number; z: number; r: number; color: string }
  | { kind: "rock"; x: number; z: number; r: number; color: string }
  | { kind: "bed"; x: number; z: number; r: number }
  | { kind: "bench"; x: number; z: number; yaw: number }
  | { kind: "lamp"; x: number; z: number }
  | { kind: "planter"; x: number; z: number }
  | { kind: "shelf"; x: number; z: number }
  | { kind: "pole"; x: number; z: number }
  | { kind: "post"; x: number; z: number }
  | { kind: "library" | "cafe"; x: number; z: number; yaw: number }
  | { kind: "clock" | "fountain" | "balloons" | "notice"; x: number; z: number }
  | { kind: "pond"; x: number; z: number; r: number }
  /** A paved walk from (x0, z0) to (x1, z1), `w` wide: the spokes from the Plaza to each zone gate. */
  | { kind: "walk"; x0: number; z0: number; x1: number; z1: number; w: number }
  /** The directory signpost on the Plaza: arrows pointing down the streets to the zones. */
  | { kind: "signpost"; x: number; z: number }
  /** A club's pin board, facing south; only a club's props list it, and it brings its own shadow (the ground is painted once per area). */
  | { kind: "pinboard"; x: number; z: number }
  /** A piece of furniture from the KayKit set (sofa, armchair, coffee-table, rug, floor-lamp, plant-pot, books, chair-padded). */
  | { kind: "furniture"; piece: string; x: number; z: number; yaw: number }
  /** Where a gate stands (its sign and lock come from `FlatState.gates`); for the ground shadow and threshold. */
  | { kind: "gate"; x: number; z: number; yaw: number }
  /** A piece of a season's decor (`season-layout.ts`): a Noel tree, a pot of hoa mai, a star lantern, a banner. */
  | { kind: "season"; item: SeasonItem; x: number; z: number; s: number; tone?: string; text?: string[] }
  /** The area's season, at its centre: lanterns or lights along the bunting, snow at Noel. */
  | { kind: "festive"; season: SeasonKind; x: number; z: number };

/** A gate of the current area, as its sign reads. */
export interface FlatGate {
  id: string;
  x: number;
  z: number;
  /** Yaw of the gate frame: 0 means the opening faces north-south (you walk through along z). */
  yaw: number;
  label: string;
  sub: string;
  locked: boolean;
}

/** A seat: a lecture cushion or a study stool. */
export interface FlatSeat {
  x: number;
  z: number;
  kind: "lecture" | "study";
  taken: boolean;
}

/** One person on screen, the viewer included. */
export interface FlatPerson {
  id: string;
  name: string;
  look: AvatarLook;
  x: number;
  z: number;
  /** The avatar's yaw: it faces (sin facing, cos facing) in world x/z. */
  facing: number;
  moving: boolean;
  sitting: boolean;
  hand: boolean;
  /** The microphone, online only: a badge after the name, and a ring at the feet while speaking. */
  mic?: "off" | "on" | "speaking" | "muted";
  me: boolean;
  /** The last thing said, and seconds since it was said (a bubble lives about 5.5 s). */
  bubble: { text: string; age: number } | null;
  /** The last emote, and seconds since (an emote lives about 2.2 s). */
  emote: { emoji: string; age: number } | null;
}

/** Everything that moves or changes, read once per frame. */
export interface FlatState {
  area: AreaId;
  /** Seconds since the world started, for idle animation. */
  t: number;
  people: FlatPerson[];
  /** Where a click or the map is walking the viewer to. */
  target: { x: number; z: number } | null;
  gates: FlatGate[];
  seats: FlatSeat[];
  quiz: {
    phase: "question" | "reveal";
    /** The right pad (0–3) once revealed. */
    answer: number;
    /** Seconds left in the current phase. */
    left: number;
    question: string;
    index: number;
    total: number;
  };
  lecture: { slide: number; total: number; title: string; bullets: string[] };
  /** The interactive place the viewer stands at, if any: a marker floats over it and the HUD offers its action. */
  hotspot: { id: string; x: number; z: number; label: string } | null;
  /** The words on the world's signs. */
  copy: { zoneTitle: string; zoneSub: string; notice: { title: string; lines: string[] } };
}

/**
 * Something that stands: a tree, a lamp, a building, a person. The view gathers them from world2d and people2d each
 * frame, sorts them by `z` (the base, nearest drawn last) and calls `draw`. `z` is usually the base's world z.
 */
export interface FlatDrawable {
  z: number;
  draw: () => void;
}

/** What a 2D layer is drawn with: the context already scaled for the device pixel ratio, and the camera. */
export interface FlatFrame {
  ctx: CanvasRenderingContext2D;
  cam: FlatCamera;
  colors: CampusColors;
  state: FlatState;
}

/** World point (optionally `y` units above the ground) to CSS pixel. */
export function toScreen(cam: FlatCamera, x: number, z: number, y = 0) {
  return { x: (x - cam.x) * cam.scale + cam.w / 2, y: (z - cam.z - y * HEIGHT) * cam.scale + cam.h / 2 };
}

/** CSS pixel to the world point on the ground. */
export function toWorld(cam: FlatCamera, sx: number, sy: number) {
  return { x: (sx - cam.w / 2) / cam.scale + cam.x, z: (sy - cam.h / 2) / cam.scale + cam.z };
}
