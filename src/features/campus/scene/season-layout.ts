import type { SeasonKind } from "./look";

/**
 * Where a season's decor stands, shared by the 3D world (`season.ts`) and the 2D view (`flat/season2d.ts`), so both
 * renderers collide the same. No three.js here.
 */

/** The words on a season's signs, from i18n; only Tết and exam season carry signs. */
export interface SeasonDecor {
  kind: SeasonKind;
  /** Tết's câu đối: the banner across the top, then the left and the right scroll. */
  couplet?: [string, string, string];
  /** Exam season's countdown board: title, days left, cheer. */
  board?: [string, string, string];
  /** Exam season's four pole banners, short words. */
  banners?: [string, string, string, string];
}

export type SeasonItem =
  | "xmas-tree" | "snowman"
  | "mai-tree" | "couplet" | "blossom-pot"
  | "lion" | "drum" | "star-pole"
  | "countdown" | "banner-pole" | "pencil" | "books";

/** One piece of decor: where it stands, its size, tint and words, and the circles avatars may not walk into. */
export interface SeasonSpot {
  item: SeasonItem;
  x: number;
  z: number;
  /** Scale, 1 for the Plaza's centrepiece. */
  s: number;
  /** Blossom colour of a pot ("mai" yellow, "peach" pink), or a banner's colour index. */
  tone?: string;
  text?: string[];
  hits: { x: number; z: number; r: number }[];
}

/** North of the fountain, facing the spawn: the centrepiece of every season. */
const CENTRE = { x: 0, z: -10 };
/** Pairs where the north and south streets leave the square. */
const NORTH = [-3.1, 3.1].map((x) => ({ x, z: -15 }));
const SOUTH = [-3.1, 3.1].map((x) => ({ x, z: 15 }));
/** In a zone, either side of its title sign on the north hedge (x relative to the zone's centre). */
const ZONE_PAIR = [-5, 5].map((x) => ({ x, z: -21.4 }));

const spot = (item: SeasonItem, x: number, z: number, s: number, r: number, extra: Partial<SeasonSpot> = {}): SeasonSpot =>
  ({ item, x, z, s, hits: r ? [{ x, z, r: r * s }] : [], ...extra });

/** The decor of a season in the Plaza or a zone (`zx` is the zone's centre x). */
export function seasonSpots(d: SeasonDecor, area: "plaza" | "zone", zx: number): SeasonSpot[] {
  const C = CENTRE;
  if (area === "zone") {
    const item: SeasonItem = { noel: "xmas-tree", tet: "blossom-pot", "trung-thu": "star-pole", exam: "banner-pole" }[d.kind] as SeasonItem;
    return ZONE_PAIR.map((p, i) => {
      if (d.kind === "noel") return spot(item, zx + p.x, p.z, 0.55, 2);
      if (d.kind === "tet") return spot(item, zx + p.x, p.z, 0.75, 0.95, { tone: "mai" });
      if (d.kind === "exam") return spot(item, zx + p.x, p.z, 1, 0.3, { tone: String(i), text: [d.banners?.[i * 3] ?? ""] });
      return spot(item, zx + p.x, p.z, 1, 0.3, { tone: String(i) });
    });
  }
  switch (d.kind) {
    case "noel":
      return [spot("xmas-tree", C.x, C.z, 1.25, 2), spot("snowman", -5.2, 21.5, 1, 0.8)];
    case "tet":
      return [
        spot("mai-tree", C.x, C.z - 0.3, 1, 1.25, { tone: "mai" }),
        { ...spot("couplet", C.x, C.z, 1, 0, { text: d.couplet ? [...d.couplet] : ["", "", ""] }), hits: [-2.7, 2.7].map((dx) => ({ x: C.x + dx, z: C.z, r: 0.35 })) },
        ...NORTH.map((p) => spot("blossom-pot", p.x, p.z, 0.8, 0.95, { tone: "peach" })),
        ...SOUTH.map((p) => spot("blossom-pot", p.x, p.z, 0.8, 0.95, { tone: "mai" })),
      ];
    case "trung-thu":
      return [
        spot("lion", C.x, C.z - 0.6, 1.5, 1.3),
        spot("drum", C.x + 3, C.z - 1.3, 1.2, 0.9),
        ...[...NORTH, ...SOUTH].map((p, i) => spot("star-pole", p.x, p.z, 1, 0.3, { tone: String(i % 2) })),
      ];
    case "exam":
      return [
        { ...spot("countdown", C.x, C.z, 1, 0, { text: d.board ? [...d.board] : ["", "", ""] }), hits: [-1.8, 0, 1.8].map((dx) => ({ x: C.x + dx, z: C.z, r: 0.4 })) },
        spot("books", C.x + 3, C.z + 0.6, 1, 0.7),
        spot("pencil", C.x - 3, C.z + 0.4, 1, 0.45),
        ...[...NORTH, ...SOUTH].map((p, i) => spot("banner-pole", p.x, p.z, 1, 0.3, { tone: String(i % 2), text: [d.banners?.[i] ?? ""] })),
      ];
  }
}

/** Days from `now` to the exam, which takes the last two days of exam season's window (`endsAt` is exclusive). */
export function daysToExam(endsAt: string, now: Date) {
  const examStart = new Date(endsAt).getTime() - 2 * 86_400_000;
  return Math.max(0, Math.ceil((examStart - now.getTime()) / 86_400_000));
}
