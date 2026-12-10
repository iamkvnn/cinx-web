import * as THREE from "three";
import { font, panel, roundRect } from "./labels";
import { bake, balloonCart, birds, bunting, butterflies, cafe, clockTower, island, library, pinBoard, pond, scatter, surface, wind, windy, type Kit } from "./decor";
import type { FlatProp } from "./flat/types";
import { KIT_PIECES, KIT_SIZE, kitInstances, kitPiece, kitReady, type KitPiece } from "./kit";
import { seasonDecor3d } from "./season";
import type { SeasonDecor } from "./season-layout";
import type { CampusTheme } from "./theme";
import { hash, pick, rand, smooth } from "./rand";

export type AreaId = "plaza" | "zone";
export type SpotId = "plaza" | "arena" | "lecture" | "study" | "zone";

export interface Circle { x: number; z: number; r: number }
export interface Place { x: number; z: number; yaw: number }

export interface Gate {
  id: string;
  area: AreaId;
  x: number;
  z: number;
  label: string;
  sub: string;
  locked: boolean;
  yaw: number;
  zoneId?: string;
  to?: { area: AreaId } & Place;
}

export interface Seat extends Place {
  kind: "lecture" | "study";
  table: number;
  taken: boolean;
  /** Height of the seat's top above the floor, so a sitting avatar rests on it. */
  h: number;
}

export interface GateCopy { label: string; sub: string; locked: boolean }
/** One instructor zone's gate on the Plaza: the street of zones grows with the zones a learner can see. */
export interface ZoneGateCopy extends GateCopy { id: string }

/** What the campus says on its signs; the prototype passes it in, the real screen passes i18n and the lobby's data. */
export interface WorldCopy {
  /** Every zone the viewer sees, in gate order: the first `ZONE_LOTS.length` get a gate, the rest only the directory. */
  zones: ZoneGateCopy[];
  back: GateCopy;
  zoneTitle: string;
  zoneSub: string;
  notice: { title: string; lines: string[] };
  /** Names of the interactive places, shown over them when the viewer comes near. */
  labels: { library: string; notice: string; directory: string; board: string };
  /** The festive season the campus dresses up for, with the words on its signs; none between seasons. */
  season?: SeasonDecor | null;
}

/**
 * The Plaza's streets, as in a cosy top-down town: straight, only horizontal or vertical, meeting at right angles, so
 * the 2D view (which draws every gate and building facing south) and the 3D view agree.
 */
export const STREETS = [
  { x0: 0, z0: -16.2, x1: 0, z1: -28 },
  { x0: -24, z0: -28, x1: 24, z1: -28 },
  { x0: 16.2, z0: 0, x1: 37, z1: 0 },
  { x0: -37, z0: 0, x1: -16.2, z1: 0 },
  { x0: 0, z0: 16.2, x1: 0, z1: 28 },
  { x0: -15, z0: 28, x1: 15, z1: 28 },
];
/** Lots for zone gates along the streets, the most visible first; every gate faces south, its street is at `street`. */
export const ZONE_LOTS = [
  { x: 0, z: -32.5, street: -28 }, { x: -9, z: -32.5, street: -28 }, { x: 9, z: -32.5, street: -28 },
  { x: 25, z: -4.5, street: 0 }, { x: -25, z: -4.5, street: 0 },
  { x: -18, z: -32.5, street: -28 }, { x: 18, z: -32.5, street: -28 },
  { x: 0, z: 32.5, street: 28 }, { x: 33, z: -4.5, street: 0 }, { x: -33, z: -4.5, street: 0 },
  { x: -11, z: 32.5, street: 28 }, { x: 11, z: 32.5, street: 28 },
];
export const gateAt = (lot: number) => ({ ...ZONE_LOTS[lot], yaw: 0 });
/** The spot on the street before a lot's gate: where its hotspot is and where a viewer leaving the zone comes out. */
export const beforeGate = (lot: number) => {
  const l = ZONE_LOTS[lot];
  return { x: l.x, z: l.street + Math.sign(l.z - l.street) * 0.8 };
};
/** The directory signpost: every zone, including those without a lot. */
export const SIGNPOST = { x: 8.5, z: 13.5 };

/** Something the viewer can use: walk up to it and press E (or tap). Adding a place is one entry here. */
export interface Hotspot {
  id: string;
  area: AreaId;
  kind: "library" | "notice" | "zone" | "directory" | "board";
  x: number;
  z: number;
  r: number;
  /** The zone a gate leads to and where its gate stands (kind "zone"). */
  zoneId?: string;
  gate?: { x: number; z: number };
}

/** The instructor zone sits far from the Plaza: in the real build it is another room on the server. */
export const ZX = 400;
export const BACK_GATE = { x: ZX, z: 24.2 };
export const ARENA = { x: ZX - 13, z: -3, r: 9.2 };
export const LECTURE = { x: ZX + 13, z: -6 };
export const STUDY = { x: ZX + 12, z: 12 };
/** Where the Plaza's landmarks and every gate stand; the map draws from the same table. */
export const LANDMARKS = {
  fountain: { x: 0, z: 0 },
  library: { x: -24, z: -22 },
  clock: { x: 21, z: -20 },
  cafe: { x: -23, z: 22 },
  pond: { x: 22, z: 22 },
  balloons: { x: 5, z: 20 },
  notice: { x: -8.5, z: 13.5 },
} as const;
/** Where to stand to use each place of the zone (for "walk there" links). */
export const ZONE_SPOTS = {
  arena: { x: ARENA.x, z: ARENA.z + 6 },
  lecture: { x: ZX + 13, z: -4 },
  // in front of the middle table, within a seat's reach, so a quick trip there lets the viewer sit at once
  study: { x: STUDY.x, z: STUDY.z - 2 },
} as const;
/**
 * The community board of every zone and club, west of the walk in from the gate and facing south like everything the 2D
 * view draws, clear of the arena's poles and the planter by the walk; `at` is where to stand to read it.
 */
export const COMMUNITY_BOARD = { x: ZX - 7.5, z: 11, at: { x: ZX - 7.5, z: 12.7 } };
/** The commons' corner posts, as offsets from `STUDY`; the 2D view strings its lights between the same four. */
export const COMMONS_POSTS = [[-9.2, -4.2], [9.2, -4.2], [9.2, 5.4], [-9.2, 5.4]] as const;
/** Which posts a string of lights joins: the far side and the two ends. */
export const COMMONS_SPANS = [[0, 1], [1, 2], [3, 0]] as const;
export const TABLES = [
  { x: STUDY.x - 6.5, z: STUDY.z },
  { x: STUDY.x, z: STUDY.z + 1.5 },
  { x: STUDY.x + 6.5, z: STUDY.z },
];

export interface CampusWorld {
  root: THREE.Group;
  areas: Record<AreaId, THREE.Group>;
  sky: THREE.Mesh | null;
  colliders: Record<AreaId, Circle[]>;
  gates: Gate[];
  seats: Seat[];
  hotspots: Hotspot[];
  /** Repaints the zone's title sign when the viewer enters another zone. */
  setZoneSign: (title: string, sub: string) => void;
  /** Every still thing, where it stands: the 2D view draws the same world from this list. */
  props: Record<AreaId, FlatProp[]>;
  spawn: Record<AreaId, Place>;
  pads: THREE.Mesh[];
  board: (paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => void;
  screen: (paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => void;
  clamp: (area: AreaId, p: THREE.Vector3) => void;
  spotAt: (area: AreaId, x: number, z: number) => SpotId;
  padAt: (x: number, z: number) => number;
  randomPoint: (area: AreaId, spot?: SpotId) => { x: number; z: number };
  update: (t: number) => void;
}

const noise = (x: number, z: number) => {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
};

/** Builds the Plaza and one instructor zone, with what the engine needs to walk, collide and stage activities. */
export function buildWorld(theme: CampusTheme, copy: WorldCopy): CampusWorld {
  const C = theme.colors;
  const root = new THREE.Group();
  const plaza = new THREE.Group();
  const zone = new THREE.Group();
  root.add(plaza, zone);
  const colliders: Record<AreaId, Circle[]> = { plaza: [], zone: [] };
  const animated: ((t: number) => void)[] = [];
  const iso = theme.id === "iso";
  // still scenery is merged into a few meshes once built; whatever moves stays outside it
  const still = { plaza: new THREE.Group(), zone: new THREE.Group() };
  plaza.add(still.plaza);
  zone.add(still.zone);
  const ISLAND = 64;
  const props: Record<AreaId, FlatProp[]> = { plaza: [], zone: [] };
  // KayKit models when the kit has loaded: trees, bushes, rocks and grass are planted as instances, many for a draw
  const hasKit = kitReady();
  const kitOf = (prefix: string) => (hasKit ? KIT_PIECES.filter((k) => k.startsWith(prefix)) : []);
  const kitTrees = kitOf("tree-"), kitBushes = kitOf("bush-"), kitRocks = kitOf("rock-"), kitGrass = kitOf("grass-");
  const planted = new Map<string, { area: AreaId; piece: KitPiece; at: { x: number; z: number; yaw: number; scale: number }[] }>();
  const plant = (area: AreaId, piece: KitPiece, x: number, z: number, scale = 1) => {
    const key = `${area}:${piece}`;
    const bed = planted.get(key) ?? planted.set(key, { area, piece, at: [] }).get(key)!;
    bed.at.push({ x, z, yaw: rand(0, Math.PI * 2), scale });
  };
  const mix = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
  // grass blades a shade off the lawn, so they read as texture, not as weeds
  const blades = [mix(C.grass, C.grassAlt, 0.5), mix(C.grassAlt, "#2f6b3a", 0.18), mix(C.grass, "#ffffff", 0.12), mix(C.grassAlt, "#2f6b3a", 0.3)];

  const put = <T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x = 0, y = 0, z = 0) => {
    o.position.set(x, y, z);
    o.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    parent.add(o);
    return o;
  };
  const mesh = (geo: THREE.BufferGeometry, color: string, emissive = false) => new THREE.Mesh(geo, theme.material(color, emissive));
  const box = (w: number, h: number, d: number, color: string) => mesh(new THREE.BoxGeometry(w, h, d), color);
  const cyl = (rt: number, rb: number, h: number, color: string, seg = 10) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), color);
  const rotate = (x: number, z: number, yaw: number) => ({ x: x * Math.cos(yaw) + z * Math.sin(yaw), z: -x * Math.sin(yaw) + z * Math.cos(yaw) });
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const kit = (area: AreaId): Kit => ({
    theme, put, mesh, box, cyl,
    collide: (x, z, r) => colliders[area].push({ x, z, r }),
    animate: (f) => animated.push(f),
  });
  const clear = (area: AreaId, x: number, z: number, margin: number) => colliders[area].every((c) => Math.hypot(c.x - x, c.z - z) > c.r + margin);

  // ---- ground: rolling hills at the rim (Ghibli) or a faceted lawn on an island in the sea (iso) ------------------
  function ground(parent: THREE.Group, cx: number) {
    const size = iso ? ISLAND * 2 : 280;
    const seg = iso ? 64 : 90;
    const raw = new THREE.PlaneGeometry(size, size, seg, seg);
    raw.rotateX(-Math.PI / 2);
    const geo = iso ? raw.toNonIndexed() : raw;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const a = new THREE.Color(C.grass), b = new THREE.Color(C.grassAlt), tmp = new THREE.Color();
    const light = a.clone().offsetHSL(0.01, 0.04, 0.05), deep = b.clone().offsetHSL(-0.01, 0.05, -0.08);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (iso) {
        // pull the square's corners onto the island's rim; colour each facet from a soft patch noise
        if (r > ISLAND) { pos.setX(i, (x / r) * ISLAND); pos.setZ(i, (z / r) * ISLAND); }
        const f = i - (i % 3);
        const mx = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3, mz = (pos.getZ(f) + pos.getZ(f + 1) + pos.getZ(f + 2)) / 3;
        const n = noise((mx + cx) * 0.07, mz * 0.07);
        tmp.copy(a).lerp(n > 0.5 ? deep : light, Math.abs(n - 0.5) * 1.6).offsetHSL(0, 0, (hash(mx, mz) - 0.5) * 0.025);
      } else {
        const n = noise((x + cx) * 0.06, z * 0.06);
        pos.setY(i, smooth(46, 110, r) * (6 + n * 14) - 0.02);
        tmp.copy(a).lerp(b, smooth(0.35, 0.75, n) * 0.85 + smooth(50, 120, r) * 0.3);
      }
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = theme.material("#ffffff").clone();
    mat.vertexColors = true;
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.position.x = cx;
    parent.add(m);
    if (iso) island(kit(parent === plaza ? "plaza" : "zone"), parent, cx, ISLAND);
  }

  function tree(area: AreaId, x: number, z: number, s = rand(0.8, 1.35)) {
    if (kitTrees.length) {
      const piece = pick(kitTrees);
      plant(area, piece, x, z, s);
      colliders[area].push({ x, z, r: KIT_SIZE[piece].r * s });
      props[area].push({ kind: "tree", x, z, r: KIT_SIZE[piece].r * s, color: pick(C.leaf) });
      return;
    }
    const g = new THREE.Group();
    put(g, cyl(0.16 * s, 0.26 * s, 1.8 * s, C.trunk, 6), 0, 0.9 * s, 0);
    const n = iso ? 1 : 3;
    const crown = C.leaf[Math.floor(Math.random() * C.leaf.length)];
    for (let i = 0; i < n; i++) {
      const r = (iso ? 1.3 : rand(0.9, 1.25)) * s;
      const leaf = new THREE.Mesh(iso ? new THREE.ConeGeometry(r, 2.6 * s, 7) : new THREE.IcosahedronGeometry(r, 0), windy(theme, i ? C.leaf[Math.floor(Math.random() * C.leaf.length)] : crown, 1.6, 5, 0.14));
      leaf.rotation.set(rand(0, 1), rand(0, 3), 0);
      if (iso) leaf.rotation.set(0, rand(0, 3), 0);
      put(g, leaf, iso ? 0 : rand(-0.5, 0.5) * s, (iso ? 2.9 : 2.3 + i * 0.55) * s, iso ? 0 : rand(-0.5, 0.5) * s);
    }
    put(still[area], g, x, 0, z);
    colliders[area].push({ x, z, r: 0.55 * s });
    props[area].push({ kind: "tree", x, z, r: 0.55 * s, color: crown });
  }

  function bench(area: AreaId, x: number, z: number, yaw: number) {
    const g = new THREE.Group();
    put(g, box(1.9, 0.12, 0.55, C.wood), 0, 0.46, 0);
    put(g, box(1.9, 0.45, 0.08, C.wood), 0, 0.8, -0.26);
    for (const lx of [-0.8, 0.8]) put(g, box(0.1, 0.46, 0.5, C.woodDark), lx, 0.23, 0);
    g.rotation.y = yaw;
    put(still[area], g, x, 0, z);
    colliders[area].push({ x, z, r: 0.85 });
    props[area].push({ kind: "bench", x, z, yaw });
  }

  function lamp(area: AreaId, x: number, z: number) {
    const g = new THREE.Group();
    put(g, cyl(0.06, 0.09, 3, C.woodDark, 6), 0, 1.5, 0);
    put(g, mesh(new THREE.BoxGeometry(0.36, 0.42, 0.36), C.lamp, true), 0, 3.15, 0);
    put(g, mesh(new THREE.ConeGeometry(0.34, 0.26, 4), C.woodDark), 0, 3.5, 0).rotation.y = Math.PI / 4;
    put(still[area], g, x, 0, z);
    colliders[area].push({ x, z, r: 0.25 });
    props[area].push({ kind: "lamp", x, z });
  }

  function sign(parent: THREE.Group, w: number, h: number, title: string, sub: string, x: number, y: number, z: number, yaw: number, tone = C.paper) {
    const p = panel(w, h, 160);
    const redraw = (title: string, sub: string) => p.draw((ctx, cw, ch) => {
      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = tone;
      roundRect(ctx, 0, 0, cw, ch, 28);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = font(800, ch * 0.34);
      ctx.fillText(title, cw / 2, sub ? ch * 0.38 : ch / 2, cw - 40);
      if (sub) {
        ctx.font = font(600, ch * 0.2);
        ctx.globalAlpha = 0.72;
        ctx.fillText(sub, cw / 2, ch * 0.72, cw - 40);
        ctx.globalAlpha = 1;
      }
    });
    redraw(title, sub);
    p.mesh.rotation.y = yaw;
    put(parent, p.mesh, x, y, z);
    return { ...p, redraw };
  }

  const gates: Gate[] = [];
  function gate(parent: THREE.Group, area: AreaId, id: string, x: number, z: number, yaw: number, g: GateCopy, to?: Gate["to"], zoneId?: string) {
    const grp = new THREE.Group();
    for (const lx of [-2.3, 2.3]) {
      put(grp, box(0.7, 4.2, 0.7, C.stoneDark), lx, 2.1, 0);
      put(grp, box(0.9, 0.3, 0.9, C.stone), lx, 4.3, 0);
      const w = rotate(lx, 0, yaw);
      colliders[area].push({ x: x + w.x, z: z + w.z, r: 0.55 });
    }
    put(grp, box(5.8, 0.7, 0.9, C.roof), 0, 4.75, 0);
    const portal = new THREE.Mesh(
      new THREE.PlaneGeometry(3.9, 3.9),
      new THREE.MeshBasicMaterial({ color: g.locked ? "#9aa3b5" : C.accent, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
    );
    put(grp, portal, 0, 1.95, 0);
    portal.castShadow = false;
    animated.push((t) => ((portal.material as THREE.MeshBasicMaterial).opacity = (g.locked ? 0.25 : 0.38) + Math.sin(t * 2.2 + x) * 0.12));
    sign(grp, 5.2, 1.3, g.label, g.sub, 0, 6, 0.47, 0, g.locked ? "#e9ecf2" : C.paper);
    sign(grp, 5.2, 1.3, g.label, g.sub, 0, 6, -0.47, Math.PI, g.locked ? "#e9ecf2" : C.paper);
    put(grp, box(0.16, 1.2, 0.16, C.woodDark), -2.3, 5.4, 0);
    put(grp, box(0.16, 1.2, 0.16, C.woodDark), 2.3, 5.4, 0);
    grp.rotation.y = yaw;
    put(parent, grp, x, 0, z);
    gates.push({ id, area, x, z, label: g.label, sub: g.sub, locked: g.locked, yaw, zoneId, to });
    props[area].push({ kind: "gate", x, z, yaw });
  }

  function clouds(parent: THREE.Group, cx: number) {
    if (iso) return;
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const mat = theme.material(C.paper);
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 5; j++) {
        const lobe = new THREE.Mesh(geo, mat);
        const s = rand(3, 6);
        lobe.scale.set(s * 1.3, s * 0.8, s);
        lobe.position.set(j * 4 - 8 + rand(-1, 1), rand(-0.5, 1.5), rand(-2, 2));
        c.add(lobe);
      }
      const a = rand(0, Math.PI * 2), r = rand(70, 140);
      c.position.set(cx + Math.cos(a) * r, rand(42, 62), Math.sin(a) * r);
      const speed = rand(0.4, 0.9);
      const x0 = c.position.x;
      animated.push((t) => (c.position.x = x0 + ((t * speed) % 80) - 40));
      parent.add(c);
    }
  }

  // ---- the Plaza ---------------------------------------------------------------------------------------------------
  const P = still.plaza;
  const kp = kit("plaza");
  ground(plaza, 0);
  clouds(plaza, 0);
  put(P, new THREE.Mesh(new THREE.CylinderGeometry(16, 16.4, 0.16, 48), surface(theme, "cobble", mix(C.stone, C.path, 0.45), mix(C.stone, C.stoneDark, 0.6), [4.5, 4.5])), 0, 0.08, 0);
  const ring = mesh(new THREE.RingGeometry(6.6, 7.3, 48), C.stoneDark);
  ring.rotation.x = -Math.PI / 2;
  put(P, ring, 0, 0.17, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tile = box(0.5, 0.02, 7.8, C.stoneDark);
    tile.rotation.y = a;
    put(P, tile, Math.sin(a) * 11.4, 0.17, Math.cos(a) * 11.4);
  }

  // fountain, with rings spreading on the water
  put(P, cyl(3.3, 3.5, 0.65, C.stoneDark, 14), 0, 0.33, 0);
  const water = cyl(2.95, 2.95, 0.06, C.water, 14);
  put(plaza, water, 0, 0.66, 0);
  put(P, cyl(0.38, 0.5, 1.7, C.stone, 8), 0, 1.4, 0);
  put(P, cyl(1.3, 0.55, 0.4, C.stoneDark, 12), 0, 2.3, 0);
  put(P, cyl(1.15, 1.15, 0.05, C.water, 12), 0, 2.48, 0);
  const spout = new THREE.Group();
  const drop = new THREE.IcosahedronGeometry(0.14, 0);
  for (let i = 0; i < 16; i++) spout.add(new THREE.Mesh(drop, theme.material(C.water, true)));
  put(plaza, spout, 0, 0, 0);
  animated.push((t) =>
    spout.children.forEach((d, i) => {
      const k = ((t * 0.8 + i / 16) % 1);
      const a = (i / 16) * Math.PI * 2;
      d.position.set(Math.cos(a) * (0.2 + k * 1.6), 2.6 + Math.sin(k * Math.PI) * 1.1 - k * 1.9, Math.sin(a) * (0.2 + k * 1.6));
    }),
  );
  const ripples = [0, 1, 2].map(() => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false }));
    r.rotation.x = -Math.PI / 2;
    r.position.y = 0.71;
    plaza.add(r);
    return r;
  });
  animated.push((t) => ripples.forEach((r, i) => {
    const k = (t * 0.4 + i / 3) % 1;
    r.scale.setScalar(1 + k * 1.7);
    (r.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
  }));
  colliders.plaza.push({ x: 0, z: 0, r: 3.6 });
  props.plaza.push({ kind: "fountain", x: 0, z: 0 });

  const lamps: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    bench("plaza", Math.sin(a) * 9.6, Math.cos(a) * 9.6, a + Math.PI);
    lamp("plaza", Math.sin(a) * 14.6, Math.cos(a) * 14.6);
    lamps.push(new THREE.Vector3(Math.sin(a) * 14.6, 3.25, Math.cos(a) * 14.6));
  }
  const flagColors = [...C.pads, C.accent, C.paper];
  bunting(kp, plaza, lamps.map((l, i) => [l, lamps[(i + 1) % lamps.length]]), flagColors);

  // the town's streets, then a lot for each zone along them: a gate facing south and a short walk to its street
  const hotspots: Hotspot[] = [];
  const walks: { x0: number; z0: number; x1: number; z1: number }[] = [];
  const pave = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0), across = x0 === x1;
    // each walk runs half a width past its ends so junctions close without seams
    const path = new THREE.Mesh(
      across ? new THREE.BoxGeometry(3.4, 0.1, len + 3.4) : new THREE.BoxGeometry(len + 3.4, 0.1, 3.4),
      surface(theme, "flag", C.path, C.stoneDark, across ? [1, (len + 3.4) / 3.6] : [(len + 3.4) / 3.6, 1]),
    );
    put(P, path, (x0 + x1) / 2, 0.05, (z0 + z1) / 2);
    walks.push({ x0, z0, x1, z1 });
    props.plaza.push({ kind: "walk", x0, z0, x1, z1, w: 3.4 });
  };
  for (const st of STREETS) pave(st.x0, st.z0, st.x1, st.z1);
  copy.zones.slice(0, ZONE_LOTS.length).forEach((zc, i) => {
    const g = gateAt(i), at = beforeGate(i);
    pave(g.x, g.z, g.x, g.street);
    gate(plaza, "plaza", `zone-${zc.id}`, g.x, g.z, 0, zc, { area: "zone", x: ZX, z: 12, yaw: Math.PI }, zc.id);
    hotspots.push({ id: `zone-${zc.id}`, area: "plaza", kind: "zone", x: at.x, z: at.z, r: 3, zoneId: zc.id, gate: { x: g.x, z: g.z } });
  });
  // keep trees, rocks and tufts off the walks and out of the lots
  const offWalks = (x: number, z: number, m: number) =>
    walks.every((w) => Math.hypot(x - Math.max(Math.min(w.x0, w.x1), Math.min(x, Math.max(w.x0, w.x1))), z - Math.max(Math.min(w.z0, w.z1), Math.min(z, Math.max(w.z0, w.z1)))) > 1.7 + m)
    && ZONE_LOTS.every((l) => Math.hypot(x - l.x, z - l.z) > 3.6 + m);

  // the directory signpost on the south side of the square
  {
    const g = new THREE.Group();
    put(g, cyl(0.12, 0.14, 2.6, C.woodDark, 6), 0, 1.3, 0);
    put(g, cyl(0, 0.36, 0.3, C.roof, 4), 0, 2.75, 0).rotation.y = Math.PI / 4;
    [[0.5, 2.25, C.pads[1]], [-0.6, 1.8, C.pads[3]], [2.2, 1.35, C.accent]].forEach(([yaw, y, edge]) => {
      const arm = new THREE.Group();
      put(arm, box(1.25, 0.34, 0.08, C.paper), 0.55, 0, 0);
      put(arm, box(0.18, 0.34, 0.1, edge as string), 1.18, 0, 0);
      arm.rotation.y = yaw as number;
      put(g, arm, 0, y as number, 0);
    });
    put(P, g, SIGNPOST.x, 0, SIGNPOST.z);
    colliders.plaza.push({ x: SIGNPOST.x, z: SIGNPOST.z, r: 0.5 });
    props.plaza.push({ kind: "signpost", ...SIGNPOST });
    hotspots.push({ id: "directory", area: "plaza", kind: "directory", x: SIGNPOST.x - 0.4, z: SIGNPOST.z - 1.8, r: 2.6 });
  }

  // the campus round the square: library, clock tower, café, the duck pond and a balloon seller
  const L = LANDMARKS;
  // the buildings face south, as the 2D view draws them, so both views share one footprint
  library(kp, P, L.library.x, L.library.z, 0);
  props.plaza.push(
    { kind: "library", ...L.library, yaw: 0 },
    { kind: "clock", ...L.clock },
    { kind: "cafe", ...L.cafe, yaw: 0 },
    { kind: "pond", ...L.pond, r: 5.4 },
    { kind: "balloons", ...L.balloons },
    { kind: "notice", ...L.notice },
  );
  clockTower(kp, plaza, P, L.clock.x, L.clock.z);
  cafe(kp, plaza, P, L.cafe.x, L.cafe.z, 0);
  hotspots.push(
    { id: "library", area: "plaza", kind: "library", x: L.library.x, z: L.library.z + 6, r: 3.2 },
    { id: "notice", area: "plaza", kind: "notice", x: L.notice.x + 1.4, z: L.notice.z - 1.6, r: 2.6 },
  );
  pond(kp, plaza, P, L.pond.x, L.pond.z, 5.4);
  balloonCart(kp, plaza, P, L.balloons.x, L.balloons.z);

  // notice board
  {
    const { x, z } = LANDMARKS.notice, yaw = faceTo(x, z, 0, 0);
    const g = new THREE.Group();
    put(g, box(0.18, 2.6, 0.18, C.woodDark), -1.5, 1.3, 0);
    put(g, box(0.18, 2.6, 0.18, C.woodDark), 1.5, 1.3, 0);
    put(g, box(3.4, 2.1, 0.12, C.wood), 0, 2.0, 0);
    put(g, box(3.6, 0.2, 0.4, C.roof), 0, 3.15, 0);
    const p = panel(3.1, 1.85, 150);
    p.draw((ctx, w, h) => {
      ctx.fillStyle = C.paper;
      roundRect(ctx, 0, 0, w, h, 18);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = font(800, 34);
      ctx.fillText(copy.notice.title, 26, 52);
      ctx.font = font(600, 24);
      copy.notice.lines.forEach((l, i) => {
        ctx.fillStyle = C.pads[i % 4];
        ctx.beginPath();
        ctx.arc(36, 96 + i * 44, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.ink;
        ctx.fillText(l, 56, 104 + i * 44, w - 76);
      });
    });
    put(g, p.mesh, 0, 2.0, 0.07);
    g.rotation.y = yaw;
    put(P, g, x, 0, z);
    colliders.plaza.push({ x, z, r: 1.4 });
  }

  // a ring of bushes and flowers round the square, open where the paths and the south lawn meet it
  const beds: { x: number; z: number }[] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const x = Math.sin(a) * 17.3, z = Math.cos(a) * 17.3;
    // open where a spoke leaves the square and toward the south lawn
    if (!offWalks(x, z, 1) || (Math.abs(x) < 3.2 && z > 0)) continue;
    const br = rand(0.55, 0.8);
    if (kitBushes.length) plant("plaza", pick(kitBushes), x, z, br / 0.7);
    else {
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 0), windy(theme, C.leaf[i % C.leaf.length], 0.4, 1.6, 0.05));
      bush.scale.y = 0.8;
      put(P, bush, x, 0.45, z);
    }
    colliders.plaza.push({ x, z, r: 0.6 });
    props.plaza.push({ kind: "bush", x, z, r: br, color: C.leaf[i % C.leaf.length] });
    if (i % 4 === 1) {
      const bx = Math.sin(a) * 18.8, bz = Math.cos(a) * 18.8;
      beds.push({ x: bx, z: bz });
      put(P, cyl(1.7, 1.8, 0.12, C.soil, 12), bx, 0.06, bz);
      props.plaza.push({ kind: "bed", x: bx, z: bz, r: 1.75 });
    }
  }
  const petals = ["#ffffff", "#f7c948", "#f08fc0", "#ec6a5c", "#b48cf0", "#ff9f6b"];
  scatter(kp, plaza, "flower", 520, petals, () => {
    const home = beds[Math.floor(Math.random() * beds.length)];
    const a = rand(0, Math.PI * 2), d = rand(0, 1.5);
    return { x: home.x + Math.cos(a) * d, z: home.z + Math.sin(a) * d, y: 0.08 };
  });
  scatter(kp, plaza, "tuft", 260, [C.leaf[0], C.leaf[2]], () => {
    const home = beds[Math.floor(Math.random() * beds.length)];
    const a = rand(0, Math.PI * 2), d = rand(0, 1.55);
    return { x: home.x + Math.cos(a) * d, z: home.z + Math.sin(a) * d, y: 0.06 };
  });
  butterflies(kp, plaza, [...beds.filter((_, i) => i % 2 === 0), { x: 22, z: 22 }, { x: 7.5, z: 22 }], ["#fff1a8", "#ffb3d1", "#a8d8ff", "#ffffff", "#ffc56b"]);
  birds(kp, plaza, 0, 0);

  // the season's decor, before the trees so they keep clear of it
  if (copy.season) seasonDecor3d(kp, plaza, "plaza", copy.season, lamps.map((l, i) => [l, lamps[(i + 1) % lamps.length]]), ZX, props.plaza);

  // trees ringing the Plaza, kept off the paths, the buildings and the beds
  for (let i = 0; i < (iso ? 60 : 90); i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(20, iso ? ISLAND - 4 : 58);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!offWalks(x, z, 2.8) || !clear("plaza", x, z, 1.6) || hotspots.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 1.5)) continue;
    tree("plaza", x, z);
  }
  const lawnSpot = () => {
    const a = rand(0, Math.PI * 2), r = rand(17, iso ? ISLAND - 1.5 : 60);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    return offWalks(x, z, 0.4) && clear("plaza", x, z, 0.3) ? { x, z } : null;
  };
  if (kitGrass.length) for (let i = 0; i < 320; i++) { const at = lawnSpot(); if (at) plant("plaza", pick(kitGrass), at.x, at.z, rand(0.8, 1.3)); }
  scatter(kp, plaza, "tuft", kitGrass.length ? 400 : 1000, blades, () => {
    const a = rand(0, Math.PI * 2), r = rand(17, iso ? ISLAND - 1.5 : 60);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    return offWalks(x, z, 0.4) && clear("plaza", x, z, 0.3) ? { x, z } : null;
  });
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2), r = rand(20, iso ? ISLAND - 2 : 55);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!clear("plaza", x, z, 0.8) || !offWalks(x, z, 1)) continue;
    const rr = rand(0.3, 0.75);
    props.plaza.push({ kind: "rock", x, z, r: rr, color: i % 2 ? C.stone : C.stoneDark });
    if (kitRocks.length) {
      plant("plaza", pick(kitRocks), x, z, rr / 0.6);
      continue;
    }
    const rock = mesh(new THREE.IcosahedronGeometry(rr, 0), i % 2 ? C.stone : C.stoneDark);
    rock.scale.y = rand(0.5, 0.8);
    rock.rotation.y = rand(0, 3);
    put(P, rock, x, 0.1, z);
  }

  // ---- the instructor zone ---------------------------------------------------------------------------------------
  const Z = still.zone;
  const kz = kit("zone");
  ground(zone, ZX);
  clouds(zone, ZX);
  put(Z, new THREE.Mesh(new THREE.BoxGeometry(60, 0.3, 48), surface(theme, "plank", mix(C.floor, C.wood, 0.28), mix(C.floorAlt, C.woodDark, 0.35), [10, 14])), ZX, 0.15, 0);
  // hedge walls with an opening for the gate back, round bushes and flowers along their tops
  const hedgeTops: { x0: number; z0: number; x1: number; z1: number }[] = [];
  const hedge = (x: number, z: number, w: number, d: number) => {
    put(Z, box(w, 1, d, C.hedge), x, 0.8, z);
    hedgeTops.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2 });
    const n = Math.floor(Math.max(w, d) / 3.2);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), windy(theme, C.leaf[i % C.leaf.length], 0.8, 2, 0.04));
      put(Z, bush, w > d ? x - w / 2 + t * w : x, 1.35, w > d ? z : z - d / 2 + t * d);
    }
  };
  hedge(ZX, -24.2, 60, 0.8);
  hedge(ZX - 30.2, 0, 0.8, 49);
  hedge(ZX + 30.2, 0, 0.8, 49);
  hedge(ZX - 16.8, 24.2, 26.4, 0.8);
  hedge(ZX + 16.8, 24.2, 26.4, 0.8);
  gate(zone, "zone", "back", BACK_GATE.x, BACK_GATE.z, 0, copy.back, { area: "plaza", x: 0, z: -31, yaw: 0 });
  let zoneSign = { title: copy.zoneTitle, sub: copy.zoneSub };
  const zoneSignPanel = sign(zone, 6, 1.4, copy.zoneTitle, copy.zoneSub, ZX, 7, -23.6, 0);
  // a stone walk from the gate to a round hub with a tree, lamps along it
  put(Z, new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 19), surface(theme, "flag", C.path, C.stoneDark, [1, 5])), ZX, 0.33, 14.5);
  put(Z, new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.07, 32), surface(theme, "cobble", mix(C.stone, C.path, 0.45), mix(C.stone, C.stoneDark, 0.6), [2, 2])), ZX, 0.33, 2.5);
  put(Z, cyl(1.3, 1.4, 0.55, C.stoneDark, 12), ZX, 0.6, 2.5);
  colliders.zone.push({ x: ZX, z: 2.5, r: 1.5 });
  tree("zone", ZX, 2.5, 1.2);
  for (const z of [15, 8.5]) for (const side of [-1, 1]) lamp("zone", ZX + side * 2.5, z);
  for (const x of [ZX - 16, ZX + 16]) {
    const g = new THREE.Group();
    put(g, box(3.6, 3.2, 0.8, C.woodDark), 0, 1.9, 0);
    for (let row = 0; row < 3; row++) {
      put(g, box(3.3, 0.08, 0.7, C.wood), 0, 0.85 + row * 1.0, 0.05);
      let bx = -1.5;
      while (bx < 1.45) {
        const w = rand(0.14, 0.26), h = rand(0.55, 0.8);
        put(g, box(w, h, 0.5, [...C.pads, C.paper, C.accent][Math.floor(rand(0, 6))]), bx + w / 2, 0.9 + row * 1.0 + h / 2, 0.1);
        bx += w + 0.03;
      }
    }
    put(Z, g, x, 0.3, -23.2);
    props.zone.push({ kind: "shelf", x, z: -23.2 });
    colliders.zone.push({ x, z: -23.2, r: 1.9 });
  }
  for (let i = 0; i < (iso ? 44 : 60); i++) {
    const side = i % 4;
    const x = side < 2 ? ZX + rand(-44, 44) : ZX + (side === 2 ? -1 : 1) * rand(34, 46);
    const z = side === 0 ? rand(-44, -28) : side === 1 ? rand(28, 44) : rand(-30, 30);
    if (Math.abs(x - ZX) < 6 && z > 0) continue;
    if (Math.hypot(x - ZX, z) > (iso ? ISLAND - 4 : 70) || !clear("zone", x, z, 1.4)) continue;
    tree("zone", x, z);
  }
  scatter(kz, zone, "flower", 300, ["#ffffff", "#f7c948", "#f08fc0", "#ec6a5c", "#b48cf0"], () => {
    const h = hedgeTops[Math.floor(Math.random() * hedgeTops.length)];
    return { x: rand(h.x0, h.x1), z: rand(h.z0, h.z1), y: 1.2 };
  });
  scatter(kz, zone, "tuft", kitGrass.length ? 300 : 700, blades, () => {
    const x = ZX + rand(-58, 58), z = rand(-58, 58);
    if ((Math.abs(x - ZX) < 31.5 && Math.abs(z) < 25.5) || Math.hypot(x - ZX, z) > (iso ? ISLAND - 1.5 : 70)) return null;
    return clear("zone", x, z, 0.3) ? { x, z } : null;
  });
  birds(kz, zone, ZX, 0);

  // arena: four answer pads around the host's podium, a scoreboard behind
  put(Z, cyl(ARENA.r, ARENA.r + 0.3, 0.3, C.stoneDark, 32), ARENA.x, 0.3, ARENA.z);
  const poles: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = ARENA.x + Math.sin(a) * (ARENA.r + 1), z = ARENA.z + Math.cos(a) * (ARENA.r + 1);
    put(Z, cyl(0.08, 0.1, 3.6, C.woodDark, 6), x, 1.8, z);
    put(Z, mesh(new THREE.IcosahedronGeometry(0.16, 0), C.accent), x, 3.65, z);
    colliders.zone.push({ x, z, r: 0.25 });
    poles.push(new THREE.Vector3(x, 3.45, z));
    props.zone.push({ kind: "pole", x, z });
  }
  bunting(kz, zone, poles.map((p, i) => [p, poles[(i + 1) % poles.length]]), [...C.pads, C.paper]);
  if (copy.season) seasonDecor3d(kz, zone, "zone", copy.season, poles.map((p, i) => [p, poles[(i + 1) % poles.length]]), ZX, props.zone);
  const pads: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.6, 0.14, 12, 1, false, i * (Math.PI / 2) + 0.05, Math.PI / 2 - 0.1), theme.material(C.pads[i]));
    pad.receiveShadow = true;
    pad.position.set(ARENA.x, 0.5, ARENA.z);
    zone.add(pad);
    pads.push(pad);
    const mid = i * (Math.PI / 2) + Math.PI / 4;
    const letter = panel(2.4, 2.4, 100);
    (letter.mesh.material as THREE.MeshLambertMaterial).transparent = true;
    letter.draw((ctx, w, h) => {
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = font(800, h * 0.8);
      ctx.fillText("ABCD"[i], w / 2, h / 2 + 8);
    });
    letter.mesh.rotation.x = -Math.PI / 2;
    letter.mesh.rotation.z = mid + Math.PI;
    letter.mesh.receiveShadow = false;
    letter.mesh.castShadow = false;
    zone.add(letter.mesh);
    letter.mesh.position.set(ARENA.x + Math.sin(mid) * 5.2, 0.6, ARENA.z + Math.cos(mid) * 5.2);
  }
  put(Z, cyl(1.5, 1.6, 0.6, C.stone, 12), ARENA.x, 0.6, ARENA.z);
  const boardP = panel(10, 5, 110, true);
  {
    const g = new THREE.Group();
    put(g, box(0.4, 7.4, 0.4, C.woodDark), -5.4, 3.7, 0);
    put(g, box(0.4, 7.4, 0.4, C.woodDark), 5.4, 3.7, 0);
    put(g, box(11, 5.8, 0.3, C.ink), 0, 4.9, -0.2);
    put(g, boardP.mesh, 0, 4.9, 0);
    put(Z, g, ARENA.x, 0, ARENA.z - 11.5);
    colliders.zone.push({ x: ARENA.x - 5.4, z: ARENA.z - 11.5, r: 0.4 }, { x: ARENA.x + 5.4, z: ARENA.z - 11.5, r: 0.4 });
  }

  // a piece of KayKit furniture: the model when the kit has loaded (3D), always its collider and its 2D prop
  const furnish = (piece: KitPiece, x: number, z: number, yaw = 0, collide = true) => {
    if (hasKit) {
      const o = kitPiece(piece);
      o.rotation.y = yaw;
      put(zone, o, x, 0.3, z);
    }
    if (collide) colliders.zone.push({ x, z, r: KIT_SIZE[piece].r * 0.85 });
    props.zone.push({ kind: "furniture", piece, x, z, yaw });
  };

  // lecture hall: stage, screen, three rows of padded chairs facing it (cushions when the kit is missing)
  const seats: Seat[] = [];
  put(Z, box(14, 0.5, 5, C.wood), LECTURE.x, 0.55, LECTURE.z - 9);
  put(Z, box(12, 7, 0.4, C.wall), LECTURE.x, 3.8, LECTURE.z - 11.6);
  const screenP = panel(10, 5.6, 110, true);
  put(Z, box(10.5, 6.1, 0.2, C.ink), LECTURE.x, 4.2, LECTURE.z - 11.35);
  put(Z, screenP.mesh, LECTURE.x, 4.2, LECTURE.z - 11.2);
  put(Z, box(1, 1.2, 0.6, C.woodDark), LECTURE.x - 4.5, 1.4, LECTURE.z - 8);
  colliders.zone.push({ x: LECTURE.x - 4.5, z: LECTURE.z - 8, r: 0.6 });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const x = LECTURE.x - 5 + col * 2.5, z = LECTURE.z - 3 + row * 2.6;
      if (hasKit) furnish("chair-padded", x, z, Math.PI, false);
      else put(Z, box(1.1, 0.34, 1, row % 2 ? C.roof : C.accent), x, 0.47, z);
      seats.push({ x, z, yaw: Math.PI, kind: "lecture", table: -1, taken: false, h: hasKit ? 0.5 : 0.34 });
    }
  }

  // study corner: round tables with stools and a lamp
  put(Z, cyl(9.5, 9.5, 0.03, C.floorAlt, 28), STUDY.x, 0.32, STUDY.z);
  TABLES.forEach((t, ti) => {
    put(Z, cyl(1.25, 1.25, 0.12, C.wood, 14), t.x, 1.0, t.z);
    put(Z, cyl(0.12, 0.3, 0.7, C.woodDark, 8), t.x, 0.6, t.z);
    put(Z, mesh(new THREE.ConeGeometry(0.22, 0.3, 8), C.lamp, true), t.x + 0.5, 1.35, t.z - 0.3);
    put(Z, cyl(0.03, 0.03, 0.3, C.woodDark, 4), t.x + 0.5, 1.15, t.z - 0.3);
    colliders.zone.push({ x: t.x, z: t.z, r: 1.35 });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const sx = t.x + Math.sin(a) * 1.9, sz = t.z + Math.cos(a) * 1.9;
      put(Z, cyl(0.32, 0.28, 0.5, C.pads[(ti + k) % 4], 10), sx, 0.55, sz);
      seats.push({ x: sx, z: sz, yaw: faceTo(sx, sz, t.x, t.z), kind: "study", table: ti, taken: false, h: 0.5 });
    }
  });
  // the hall's edges: plants by the stage, a lamp at each back corner of the seating
  furnish("plant-pot", LECTURE.x - 6.3, LECTURE.z - 6.2);
  furnish("plant-pot", LECTURE.x + 6.3, LECTURE.z - 6.2);
  furnish("floor-lamp", LECTURE.x - 7.2, LECTURE.z + 3.4);
  furnish("floor-lamp", LECTURE.x + 7.2, LECTURE.z + 3.4);

  // the study commons: a plank deck under string lights, a rug and a study group's things at each table, shelves behind
  {
    const sx = STUDY.x, sz = STUDY.z;
    const deckA = mix(C.wood, "#ffffff", 0.28), deckB = mix(C.wood, "#ffffff", 0.16);
    for (let i = -7; i <= 7; i++) put(Z, box(1.18, 0.05, Math.sqrt(Math.max(0, 81 - (i * 1.2) ** 2)) * 2, i % 2 ? deckA : deckB), sx + i * 1.2, 0.34, sz);
    const onTop = (piece: KitPiece, x: number, y: number, z: number, yaw = 0, s = 1) => {
      if (!hasKit) return;
      const o = kitPiece(piece);
      o.rotation.y = yaw;
      o.scale.setScalar(s);
      put(zone, o, x, y, z);
    };
    TABLES.forEach((t, ti) => {
      put(Z, cyl(3.1, 3.1, 0.03, mix(C.pads[ti % 4], C.paper, 0.72), 28), t.x, 0.38, t.z);
      put(Z, cyl(2.75, 2.75, 0.03, mix(C.pads[ti % 4], C.paper, 0.5), 28), t.x, 0.385, t.z);
      onTop("books", t.x - 0.55, 1.06, t.z + 0.25, 0.6 + ti, 0.8);
      onTop("plant-small", t.x + 0.1, 1.06, t.z + 0.7, 0, 0.9);
      const lap = new THREE.Group();
      put(lap, box(0.52, 0.03, 0.36, C.ink), 0, 0.015, 0);
      const lid = put(lap, box(0.52, 0.34, 0.03, C.ink), 0, 0.18, -0.2);
      lid.rotation.x = -0.25;
      const glow = put(lap, mesh(new THREE.PlaneGeometry(0.46, 0.28), C.screen, true), 0, 0.18, -0.18);
      glow.rotation.x = -0.25;
      lap.rotation.y = 0.5 - ti * 0.9;
      put(zone, lap, t.x + 0.45, 1.06, t.z - 0.45);
      put(Z, cyl(0.07, 0.06, 0.13, C.pads[(ti + 2) % 4], 10), t.x - 0.2, 1.125, t.z - 0.6);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        put(Z, cyl(0.36, 0.36, 0.07, C.paper, 12), t.x + Math.sin(a) * 1.9, 0.83, t.z + Math.cos(a) * 1.9);
      }
    });
    // four posts with lights on three sides: the near side stays open, so no line crosses the people at the tables
    const posts = COMMONS_POSTS.map(([dx, dz]) => {
      put(Z, box(0.28, 4.2, 0.28, C.woodDark), sx + dx, 2.4, sz + dz);
      put(Z, box(0.5, 0.14, 0.5, C.wood), sx + dx, 4.55, sz + dz);
      colliders.zone.push({ x: sx + dx, z: sz + dz, r: 0.3 });
      props.zone.push({ kind: "post", x: sx + dx, z: sz + dz });
      return new THREE.Vector3(sx + dx, 4.5, sz + dz);
    });
    bunting(kz, zone, COMMONS_SPANS.map(([i, j]) => [posts[i], posts[j]]), [C.lamp, C.paper, C.lamp]);
    // shelves and lamps along the far side, where they stand behind the tables in the overview
    for (const dx of [-4.6, -2.9, 2.9, 4.6]) {
      furnish("cabinet", sx + dx, sz - 7.6);
      onTop("books", sx + dx - 0.3, 1.67, sz - 7.6, dx, 0.9);
      onTop(dx < 0 ? "plant-small" : "table-lamp", sx + dx + 0.35, 1.67, sz - 7.6);
    }
    furnish("floor-lamp", sx - 6.3, sz - 6.4);
    furnish("floor-lamp", sx + 6.3, sz - 6.4);
    furnish("plant-pot", sx, sz - 7.7);
    furnish("plant-pot", sx - 8.4, sz + 3.6);
    furnish("plant-pot", sx + 8.4, sz + 3.6);
  }
  // the lounge: a rug, a sofa and two armchairs round a coffee table, a lamp and a plant, for a chat between activities
  {
    const lx = ZX - 21, lz = 15;
    furnish("rug", lx, lz, 0, false);
    furnish("sofa", lx, lz + 2.2, Math.PI);
    furnish("armchair", lx - 2.5, lz, Math.PI / 2);
    furnish("armchair", lx + 2.5, lz, -Math.PI / 2);
    furnish("coffee-table", lx, lz);
    furnish("floor-lamp", lx - 2.4, lz + 2.4);
    furnish("plant-pot", lx + 2.4, lz + 2.4);
  }
  // the community board, in every zone and club
  const CB = COMMUNITY_BOARD;
  put(zone, pinBoard(kz, copy.labels.board), CB.x, 0.3, CB.z);
  colliders.zone.push({ x: CB.x - 0.7, z: CB.z, r: 0.7 }, { x: CB.x + 0.7, z: CB.z, r: 0.7 });
  // centred on the board, so its marker floats over the board and not over the reader's name
  hotspots.push({ id: "board", area: "zone", kind: "board", x: CB.x, z: CB.z, r: 2.9 });
  props.zone.push({ kind: "pinboard", x: CB.x, z: CB.z });
  butterflies(kz, zone, [{ x: STUDY.x, z: STUDY.z + 8 }, { x: ZX - 4, z: 10 }, { x: ZX + 2, z: -19 }, { x: LECTURE.x - 8, z: LECTURE.z }], ["#fff1a8", "#ffb3d1", "#a8d8ff", "#ffc56b"]);
  for (const [x, z] of [[ZX - 27, -21], [ZX + 27, -21], [ZX - 27, 21], [ZX + 27, 21], [ZX + 2, -21], [ZX - 4, 10]]) {
    put(Z, cyl(0.5, 0.38, 0.7, C.roof, 8), x, 0.65, z);
    put(Z, mesh(new THREE.IcosahedronGeometry(0.75, 0), C.leaf[1]), x, 1.5, z);
    colliders.zone.push({ x, z, r: 0.6 });
    props.zone.push({ kind: "planter", x, z });
  }

  planted.forEach(({ area, piece, at }) => (area === "plaza" ? plaza : zone).add(kitInstances(piece, at)));
  bake(still.plaza);
  bake(still.zone);
  // the zone was built on a deck 0.3 high; lower it so avatars, who stand at y 0, stand on the deck
  zone.position.y = -0.3;

  // ---- sky ---------------------------------------------------------------------------------------------------------
  let sky: THREE.Mesh | null = null;
  if (theme.sky) {
    sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: new THREE.Color(theme.sky.top) }, hor: { value: new THREE.Color(theme.sky.horizon) } },
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float k = smoothstep(-0.05, 0.55, vP.y); gl_FragColor = vec4(mix(hor, top, k), 1.0);\n#include <colorspace_fragment>\n}",
      }),
    );
    sky.renderOrder = -1;
    root.add(sky);
  }

  return {
    root,
    areas: { plaza, zone },
    sky,
    colliders,
    gates,
    hotspots,
    setZoneSign(title, sub) {
      if (title === zoneSign.title && sub === zoneSign.sub) return;
      zoneSign = { title, sub };
      zoneSignPanel.redraw(title, sub);
    },
    seats,
    props,
    spawn: { plaza: { x: 0, z: 12.5, yaw: Math.PI }, zone: { x: ZX, z: 12, yaw: Math.PI } },
    pads,
    board: boardP.draw,
    screen: screenP.draw,
    clamp(area, p) {
      if (area === "plaza") {
        const r = Math.hypot(p.x, p.z);
        if (r > 40) p.multiplyScalar(40 / r);
      } else {
        p.x = Math.min(ZX + 29.4, Math.max(ZX - 29.4, p.x));
        p.z = Math.min(23.4, Math.max(-23.4, p.z));
      }
    },
    spotAt(area, x, z) {
      if (area === "plaza") return "plaza";
      if (Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 0.3) return "arena";
      if (Math.abs(x - LECTURE.x) < 7.5 && z > LECTURE.z - 11 && z < LECTURE.z + 4.5) return "lecture";
      if (Math.hypot(x - STUDY.x, z - STUDY.z) < 9.5) return "study";
      return "zone";
    },
    padAt(x, z) {
      const dx = x - ARENA.x, dz = z - ARENA.z;
      const r = Math.hypot(dx, dz);
      if (r < 1.9 || r > 8.6) return -1;
      const a = (Math.atan2(dx, dz) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(a / (Math.PI / 2));
    },
    randomPoint(area, spot) {
      for (let i = 0; i < 40; i++) {
        let x: number, z: number;
        if (area === "plaza") {
          const a = rand(0, Math.PI * 2), r = rand(4.5, 30);
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
        } else if (spot === "arena") {
          const a = rand(0, Math.PI * 2), r = rand(2.2, 8);
          x = ARENA.x + Math.sin(a) * r;
          z = ARENA.z + Math.cos(a) * r;
        } else {
          x = ZX + rand(-27, 27);
          z = rand(-20, 20);
        }
        if (colliders[area].every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 0.8)) return { x, z };
      }
      return area === "plaza" ? { x: 0, z: 8 } : { x: ZX, z: 15 };
    },
    update(t) {
      wind.value = t;
      animated.forEach((f) => f(t));
      water.position.y = 0.66 + Math.sin(t * 2) * 0.01;
    },
  };
}
