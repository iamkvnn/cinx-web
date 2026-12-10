/**
 * Walking round things: a grid over a room marks where an avatar fits between the colliders, A* finds a way across
 * it, and the way is pulled straight wherever nothing stands in between. Built once per room, searched per click.
 */

export interface Circle { x: number; z: number; r: number }
interface Point { x: number; z: number }

export interface WalkGrid {
  cell: number;
  x0: number;
  z0: number;
  w: number;
  h: number;
  /** 1 where an avatar cannot stand. */
  blocked: Uint8Array;
}

/** An avatar's radius plus a little room, so routes do not graze trunks and corners. */
const BODY = 0.6;

export function walkGrid(colliders: Circle[], box: { minX: number; maxX: number; minZ: number; maxZ: number }, inside: (x: number, z: number) => boolean, cell = 0.6): WalkGrid {
  const w = Math.ceil((box.maxX - box.minX) / cell) + 1, h = Math.ceil((box.maxZ - box.minZ) / cell) + 1;
  const blocked = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (!inside(box.minX + i * cell, box.minZ + j * cell)) blocked[j * w + i] = 1;
    }
  }
  for (const c of colliders) {
    const r = c.r + BODY;
    const i0 = Math.max(0, Math.floor((c.x - r - box.minX) / cell)), i1 = Math.min(w - 1, Math.ceil((c.x + r - box.minX) / cell));
    const j0 = Math.max(0, Math.floor((c.z - r - box.minZ) / cell)), j1 = Math.min(h - 1, Math.ceil((c.z + r - box.minZ) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (Math.hypot(box.minX + i * cell - c.x, box.minZ + j * cell - c.z) < r) blocked[j * w + i] = 1;
      }
    }
  }
  return { cell, x0: box.minX, z0: box.minZ, w, h, blocked };
}

const cellOf = (g: WalkGrid, p: Point) => ({ i: Math.round((p.x - g.x0) / g.cell), j: Math.round((p.z - g.z0) / g.cell) });
const free = (g: WalkGrid, i: number, j: number) => i >= 0 && j >= 0 && i < g.w && j < g.h && !g.blocked[j * g.w + i];

/** The nearest free cell to (i, j), searching outward a few rings. */
function nearestFree(g: WalkGrid, i: number, j: number) {
  if (free(g, i, j)) return { i, j };
  for (let d = 1; d < 12; d++) {
    for (let dj = -d; dj <= d; dj++) {
      for (let di = -d; di <= d; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) === d && free(g, i + di, j + dj)) return { i: i + di, j: j + dj };
      }
    }
  }
  return null;
}

/** True when the straight segment crosses only free cells. */
function clear(g: WalkGrid, a: Point, b: Point) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (g.cell * 0.5)));
  for (let s = 1; s <= steps; s++) {
    const c = cellOf(g, { x: a.x + ((b.x - a.x) * s) / steps, z: a.z + ((b.z - a.z) * s) / steps });
    if (!free(g, c.i, c.j)) return false;
  }
  return true;
}

/**
 * Waypoints from `from` to `to` (the last one is `to`, or the nearest reachable point to it), or null when there is
 * no way. A straight line is returned as a single waypoint.
 */
export function findPath(g: WalkGrid, from: Point, to: Point): Point[] | null {
  if (clear(g, from, to)) return [to];
  const s0 = cellOf(g, from), t0 = cellOf(g, to);
  const s = nearestFree(g, s0.i, s0.j), t = nearestFree(g, t0.i, t0.j);
  if (!s || !t) return null;
  const n = g.w * g.h, start = s.j * g.w + s.i, goal = t.j * g.w + t.i;
  const cost = new Float32Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), shut = new Uint8Array(n);
  const heap: number[] = [], prio = new Float32Array(n);
  const push = (k: number) => {
    heap.push(k);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (prio[heap[p]] <= prio[heap[c]]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1, r = l + 1;
        let m = c;
        if (l < heap.length && prio[heap[l]] < prio[heap[m]]) m = l;
        if (r < heap.length && prio[heap[r]] < prio[heap[m]]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };
  const hx = (k: number) => Math.hypot((k % g.w) - t.i, Math.floor(k / g.w) - t.j);
  cost[start] = 0;
  prio[start] = hx(start);
  push(start);
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  let found = false;
  while (heap.length) {
    const k = pop();
    if (k === goal) { found = true; break; }
    if (shut[k]) continue;
    shut[k] = 1;
    const i = k % g.w, j = Math.floor(k / g.w);
    for (const [di, dj, dc] of dirs) {
      const ni = i + di, nj = j + dj;
      // no cutting a corner between two blocked cells
      if (!free(g, ni, nj) || (di && dj && (!free(g, i + di, j) || !free(g, i, j + dj)))) continue;
      const nk = nj * g.w + ni, c = cost[k] + dc;
      if (c < cost[nk]) {
        cost[nk] = c;
        came[nk] = k;
        prio[nk] = c + hx(nk);
        push(nk);
      }
    }
  }
  if (!found) return null;
  const cells: Point[] = [];
  for (let k = goal; k !== -1; k = came[k]) cells.push({ x: g.x0 + (k % g.w) * g.cell, z: g.z0 + Math.floor(k / g.w) * g.cell });
  cells.reverse();
  const end = free(g, t0.i, t0.j) ? to : cells[cells.length - 1];
  cells[cells.length - 1] = end;
  // pull the way straight: keep only the corners a straight walk cannot skip
  const out: Point[] = [];
  let at = from;
  let k = 0;
  while (k < cells.length) {
    let far = k;
    for (let m = cells.length - 1; m > k; m--) {
      if (clear(g, at, cells[m])) { far = m; break; }
    }
    out.push(cells[far]);
    at = cells[far];
    k = far + 1;
  }
  return out;
}
