import type { TFunction } from "i18next";
import type { AreaId, WorldCopy } from "../scene/world";
import { ARENA, BACK_GATE, beforeGate, COMMUNITY_BOARD, gateAt, LANDMARKS, LECTURE, SIGNPOST, STUDY, ZONE_LOTS, ZONE_SPOTS, ZX } from "../scene/world";

export type PlaceKind = "gate" | "fountain" | "library" | "clock" | "cafe" | "pond" | "balloons" | "notice" | "directory" | "arena" | "lecture" | "study";

/** A place on the map: where it is, where to stand to use it, and how far round it counts as "there". */
export interface MapPlace {
  id: string;
  kind: PlaceKind;
  label: string;
  sub?: string;
  locked?: boolean;
  x: number;
  z: number;
  go: { x: number; z: number };
  r: number;
}

/** A point `d` in front of (x, z), toward the Plaza's middle: the spot before a building's door. */
const front = (x: number, z: number, d: number) => {
  const l = Math.hypot(x, z) || 1;
  return { x: x - (x / l) * d, z: z - (z / l) * d };
};

/** The places of an area; a zone or club has its community board (drawn as a notice board on the map). */
export function placesOf(area: AreaId, copy: WorldCopy, t: TFunction): MapPlace[] {
  const zoneGates = copy.zones.slice(0, ZONE_LOTS.length).map((zc, i): MapPlace => {
    const g = gateAt(i);
    return { id: `zone-${zc.id}`, kind: "gate", label: zc.label, sub: zc.locked ? zc.sub : undefined, locked: zc.locked, x: g.x, z: g.z, go: beforeGate(i), r: 5 };
  });
  const L = LANDMARKS;
  const mark = (kind: Exclude<PlaceKind, "gate" | "directory" | "arena" | "lecture" | "study">, go: { x: number; z: number }, r: number): MapPlace =>
    ({ id: kind, kind, label: t(`campus:hud.landmarks.${kind}`), ...L[kind], go, r });
  if (area === "plaza") {
    return [
      ...zoneGates,
      mark("fountain", { x: 0, z: 5.5 }, 10),
      mark("library", { x: L.library.x, z: L.library.z + 6 }, 8),
      mark("clock", front(L.clock.x, L.clock.z, 4), 6),
      mark("cafe", { x: L.cafe.x, z: L.cafe.z + 4.4 }, 8),
      mark("pond", front(L.pond.x, L.pond.z, 7.5), 8),
      mark("balloons", { x: L.balloons.x, z: L.balloons.z - 2 }, 4),
      mark("notice", front(L.notice.x, L.notice.z, 2), 4),
      { id: "directory", kind: "directory", label: t("campus:hud.landmarks.directory"), ...SIGNPOST, go: { x: SIGNPOST.x - 0.4, z: SIGNPOST.z - 1.8 }, r: 4 },
    ];
  }
  return [
    { id: "arena", kind: "arena", label: t("campus:hud.spots.arena"), x: ARENA.x, z: ARENA.z, go: ZONE_SPOTS.arena, r: ARENA.r + 1 },
    { id: "lecture", kind: "lecture", label: t("campus:hud.spots.lecture"), x: LECTURE.x, z: LECTURE.z - 4, go: ZONE_SPOTS.lecture, r: 8 },
    { id: "study", kind: "study", label: t("campus:hud.spots.study"), x: STUDY.x, z: STUDY.z, go: ZONE_SPOTS.study, r: 9.5 },
    { id: "back", kind: "gate", label: copy.back.label, x: BACK_GATE.x, z: BACK_GATE.z, go: BACK_GATE, r: 6 },
    { id: "board", kind: "notice", label: t("campus:hud.board"), x: COMMUNITY_BOARD.x, z: COMMUNITY_BOARD.z, go: COMMUNITY_BOARD.at, r: 3 },
  ];
}

/** How many other people stand at each place: each counts once, at the nearest place whose round they are in. */
export function crowdAt(places: MapPlace[], dots: { x: number; z: number; me: boolean }[]) {
  const counts = new Map<string, number>();
  for (const d of dots) {
    if (d.me) continue;
    let best: MapPlace | null = null, bd = Infinity;
    for (const p of places) {
      const dist = Math.hypot(p.x - d.x, p.z - d.z);
      if (dist < p.r && dist < bd) { best = p; bd = dist; }
    }
    if (best) counts.set(best.id, (counts.get(best.id) ?? 0) + 1);
  }
  return counts;
}

/** The piece of world the map frames, and how to keep a picked point walkable. */
export function mapFrame(area: AreaId) {
  return area === "plaza" ? { cx: 0, cz: 0, r: 46 } : { cx: ZX, cz: 0, r: 36 };
}

export function walkable(area: AreaId, x: number, z: number) {
  if (area === "plaza") {
    const r = Math.hypot(x, z);
    return r > 39 ? { x: (x / r) * 39, z: (z / r) * 39 } : { x, z };
  }
  return { x: Math.min(ZX + 29, Math.max(ZX - 29, x)), z: Math.min(23, Math.max(-23, z)) };
}

/** Where a world point appears on a map of `size` px turned by `camYaw`: for anchoring the choice next to a listed place. */
export function mapPoint(area: AreaId, camYaw: number, size: number, x: number, z: number) {
  const { cx, cz, r } = mapFrame(area);
  const unit = size / (r * 2), dx = x - cx, dz = z - cz, c = Math.cos(camYaw), s = Math.sin(camYaw);
  return { x: size / 2 + (dx * c - dz * s) * unit, y: size / 2 + (dx * s + dz * c) * unit };
}
