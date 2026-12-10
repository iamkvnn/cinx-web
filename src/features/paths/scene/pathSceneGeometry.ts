/**
 * The road of the path page (D65–D69), as pure numbers: no DOM, seeded, so the same path draws the same way.
 *
 * A true perspective: the road lies on flat ground with a constant width. `u` runs from 0 (at the viewer) to 1 (the
 * horizon) linearly in 1/depth, so lessons spread evenly on screen; the lateral bend is a function of log-depth, so
 * curves ease off with distance. Both edges of the road share each depth, so they can never cross.
 */

export interface SceneStageInput {
  total: number;
  done: number;
  locked?: boolean;
}

export interface SceneInput {
  width: number;
  height: number;
  /** pixels on the left kept free for the overlay UI */
  reservedLeft: number;
  stages: SceneStageInput[];
  /** lessons behind the pin; null = no pin (a draft, the empty road) */
  doneLessons: number | null;
  /** extra lessons on the road when there are no stages (the empty road) */
  placeholderLessons?: number;
  /** At most this many lamps per edge; without it, one every two lessons. */
  maxLamps?: number;
  /** The stages that get a billboard (the key stops of a long path); without it, all. */
  boards?: number[];
}

export type Point = [number, number];

export interface Billboard { index: number; x: number; y: number; k: number; side: -1 | 1; /** false when no free ground was found and it covers something */ free: boolean }
export interface Dot { x: number; y: number; r: number; done: boolean; stageStart: boolean; index: number }
export interface Lamp { baseX: number; baseY: number; headX: number; headY: number; poolX: number; poolRx: number; poolRy: number; width: number; r: number; lit: boolean }
export interface Arch { index: number; x: number; y: number; halfWidth: number; height: number; depth: number }
export interface Tree { x: number; y: number; w: number; h: number; delay: number }
export interface Firefly { x: number; y: number; t: number; delay: number; dx: number }

export interface SceneGeometry {
  horizonY: number;
  vanishX: number;
  road: Point[];
  leftEdge: Point[];
  rightEdge: Point[];
  center: Point[];
  litLeft: Point[];
  litRight: Point[];
  litCenter: Point[];
  litLength: number;
  dots: Dot[];
  lamps: Lamp[];
  arches: Arch[];
  billboards: Billboard[];
  pin: Point | null;
  finish: Point;
  trees: Tree[];
  fireflies: Firefly[];
  hills: [string, string];
}

const U0 = 0.1;
const U1 = 0.8;
const Q_FAR = 1 / 60;
const FOCAL = 165;
const BILLBOARD_WIDTH = 180;

export function buildScene(input: SceneInput): SceneGeometry {
  const { width: W, height: H, reservedLeft: leftUI } = input;
  const yH = 190;
  const yB = H + 34;
  const xV = leftUI + (W - leftUI) * 0.55;
  const Q = (u: number) => 1 - u * (1 - Q_FAR);
  const lateral = (z: number) => 1.25 * z ** 0.8 * Math.sin(2.3 * Math.log(z) - 0.75);
  const Y = (u: number) => yH + (yB - yH) * Q(u);
  const X = (u: number) => xV + FOCAL * lateral(1 / Q(u)) * Q(u);
  const HW = (u: number) => 2 + FOCAL * Q(u);
  const K = (u: number) => 0.5 + 0.5 * Math.min(1, Q(u));
  const rand = seeded(7);

  // the road
  const us: number[] = [];
  for (let u = -0.12; u <= 1.0001; u += 0.005) us.push(u);
  const center: Point[] = us.map((u) => [X(u), Y(u)]);
  const leftEdge: Point[] = us.map((u, i) => [center[i][0] - HW(u), center[i][1]]);
  const rightEdge: Point[] = us.map((u, i) => [center[i][0] + HW(u), center[i][1]]);

  // lessons along it
  const stageTotals = input.stages.map((s) => Math.max(1, s.total));
  const N = stageTotals.reduce((a, b) => a + b, 0) || Math.max(1, input.placeholderLessons ?? 0);
  const du = (U1 - U0) / Math.max(1, N - 1);
  const uL = (j: number) => U0 + j * du;
  const starts: number[] = [];
  stageTotals.forEach((_, i) => starts.push(i ? starts[i - 1] + stageTotals[i - 1] : 0));
  const me = input.doneLessons == null ? null : Math.min(Math.max(0, input.doneLessons), N - 1);
  const uMe = me == null ? -1 : uL(me);

  const within = (u: number) => us.map((v, i) => [v, i] as const).filter(([v]) => v <= u).map(([, i]) => i);
  const litIdx = within(uMe);
  const litCenter = litIdx.map((i) => center[i]);
  const litLength = litCenter.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - litCenter[i - 1][0], p[1] - litCenter[i - 1][1]) : 0), 0);

  const dots: Dot[] = [];
  if (input.stages.length || input.placeholderLessons) {
    for (let j = 0; j < N; j++) {
      if (j === me) continue;
      const u = uL(j);
      const stageStart = starts.includes(j);
      const r = 2.5 + 6 * Q(u);
      dots.push({ x: X(u), y: Y(u), r: stageStart ? r * 1.35 : r, done: me != null && j < me, stageStart, index: j });
    }
  }

  // lamps on both edges every two lessons, or spread so a long path keeps at most maxLamps per edge
  const lamps: Lamp[] = [];
  const lampStep = input.maxLamps ? Math.max(2, Math.ceil(N / input.maxLamps)) : 2;
  for (let j = 1; j < N; j += lampStep) {
    for (const s of [-1, 1] as const) {
      const u = uL(j) - du * 0.5;
      const q = Q(u);
      const baseX = X(u) + s * HW(u) * 1.06;
      const baseY = Y(u);
      const h = 30 + 120 * q;
      lamps.push({
        baseX, baseY,
        headX: baseX - s * (10 * q + 3), headY: baseY - h + 2,
        poolX: X(u) + s * HW(u) * 0.62, poolRx: HW(u) * 0.5, poolRy: HW(u) * 0.09,
        width: 1 + 3 * q, r: 2 + 5 * q, lit: u <= uMe,
      });
    }
  }

  const arches: Arch[] = input.stages.map((_, i) => {
    const u = uL(starts[i]);
    const hw = HW(u) * 1.02;
    return { index: i, x: X(u), y: Y(u), halfWidth: hw, height: hw * 0.78, depth: Q(u) };
  });

  // taken ground: the finish, the pin, the arches' beams; billboards then look for free ground
  const boxes: [number, number, number, number][] = [];
  const finish: Point = [X(0.985), yH - 16];
  boxes.push([finish[0] - 56, yH - 90, finish[0] + 56, yH - 4]);
  const pin: Point | null = me == null ? null : [X(uMe), Y(uMe)];
  if (pin) boxes.push([pin[0] - 46, pin[1] - 96, pin[0] + 46, pin[1] + 10]);
  arches.forEach((a) => boxes.push([a.x - a.halfWidth * 0.7, a.y - a.height - a.halfWidth * 0.34 - 14 * a.depth, a.x + a.halfWidth * 0.7, a.y - a.height + 4]));
  const overlap = (b: number[]) => boxes.reduce((sum, o) => sum + Math.max(0, Math.min(b[2], o[2]) - Math.max(b[0], o[0])) * Math.max(0, Math.min(b[3], o[3]) - Math.max(b[1], o[1])), 0);
  const hit = (b: number[]) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);

  const billboards: Billboard[] = (input.boards ?? input.stages.map((_, i) => i)).map((i) => {
    const u = uL(starts[i]);
    const x0 = X(u);
    const y0 = Y(u);
    const k = K(u);
    const cw = BILLBOARD_WIDTH * k;
    const ch = cw * 0.625 + 18 * k;
    const box = (px: number): [number, number, number, number] => [px - cw / 2 - 8, y0 - ch - 12, px + cw / 2 + 8, y0 + 4];
    let chosen: { x: number; side: -1 | 1 } | null = null;
    let best: { o: number; x: number; side: -1 | 1 } | null = null;
    const preferred: -1 | 1 = i % 2 ? 1 : -1;
    for (const side of [preferred, (-preferred) as -1 | 1]) {
      for (let extra = 0; extra <= 380 && !chosen; extra += 16) {
        const px = x0 + side * (HW(u) + cw / 2 + 14 + extra);
        const b = box(px);
        if (b[0] < leftUI || b[2] > W - 12) continue;
        const o = overlap(b);
        if (!o) chosen = { x: px, side };
        else if (!best || o < best.o) best = { o, x: px, side };
      }
      if (chosen) break;
    }
    // no free ground: the spot that covers the least
    const place = chosen ?? best ?? { x: x0 + preferred * (HW(u) + cw / 2 + 14), side: preferred };
    boxes.push(box(place.x));
    return { index: i, x: place.x, y: y0, k, side: place.side, free: Boolean(chosen) };
  });

  // trees on the free ground beside the road
  const trees: Tree[] = [];
  for (let u = 0.02; u < 0.9; u += 0.038) {
    for (const s of [-1, 1]) {
      const k = K(u);
      const h = 74 * k * (0.8 + rand() * 0.5);
      const w = h * 0.62;
      const x = X(u) + s * (HW(u) * 1.12 + 30 * k + rand() * 150 * k);
      const y = Y(u) + rand() * 6;
      const b = [x - w / 2, y - h, x + w / 2, y];
      if (b[0] < leftUI || b[2] > W - 8 || y > H + 10 || hit(b) || (y - h < 150 && b[0] < 560) || (b[2] > W - 300 && y - h < 80)) continue;
      trees.push({ x, y, w, h, delay: -rand() * 5 });
      boxes.push(b as [number, number, number, number]);
    }
  }

  const fireflies: Firefly[] = Array.from({ length: 16 }, () => ({
    x: leftUI + rand() * (W - leftUI - 20),
    y: yH + 60 + rand() * (H - yH - 60),
    t: 4 + rand() * 4,
    delay: -rand() * 8,
    dx: (rand() - 0.5) * 60,
  }));

  const ridge = (base: number, amp: number, seed: number) => {
    const r = seeded(seed);
    let d = `M0 ${H} L0 ${base}`;
    for (let x = 0; x <= W; x += 40) d += ` L${x} ${(base - r() * amp).toFixed(1)}`;
    return `${d} L${W} ${H} Z`;
  };

  return {
    horizonY: yH,
    vanishX: X(1),
    road: leftEdge.concat([...rightEdge].reverse()),
    leftEdge,
    rightEdge,
    center,
    litLeft: litIdx.map((i) => leftEdge[i]),
    litRight: litIdx.map((i) => rightEdge[i]),
    litCenter,
    litLength,
    dots,
    lamps,
    arches,
    billboards,
    pin,
    finish,
    trees,
    fireflies,
    hills: [ridge(yH + 4, 34, 11), ridge(yH + 10, 18, 29)],
  };
}

export const points = (list: Point[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** Park–Miller: the same seed draws the same trees and fireflies. */
function seeded(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
