import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTexture, font, panel, roundRect } from "./labels";
import type { CampusTheme } from "./theme";
import { pick, rand } from "./rand";

/** What the decor needs from the world builder: its shape helpers, the colliders and the per-frame list. */
export interface Kit {
  theme: CampusTheme;
  put: <T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x?: number, y?: number, z?: number) => T;
  mesh: (geo: THREE.BufferGeometry, color: string, emissive?: boolean) => THREE.Mesh;
  box: (w: number, h: number, d: number, color: string) => THREE.Mesh;
  cyl: (rt: number, rb: number, h: number, color: string, seg?: number) => THREE.Mesh;
  collide: (x: number, z: number, r: number) => void;
  animate: (f: (t: number) => void) => void;
}

const num = (n: number) => n.toFixed(3);

/** One clock for every leaf and blade that sways; the world sets it each frame. */
export const wind = { value: 0 };

const windCache = new WeakMap<CampusTheme, Map<string, THREE.Material>>();

/**
 * The theme's flat material for `color`, swaying with the wind between heights `from` and `to`. `local` reads the
 * height in the instance's own space (grass tufts), otherwise in the world's (baked tree crowns).
 */
export function windy(theme: CampusTheme, color: string, from: number, to: number, amp: number, local = false) {
  const cache = windCache.get(theme) ?? windCache.set(theme, new Map()).get(theme)!;
  const key = `wind${color}${from}${to}${amp}${local}`;
  let m = cache.get(key);
  if (m) return m;
  m = theme.material(color).clone();
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = `uniform float uWind;\n${s.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec4 wpos = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wpos = instanceMatrix * wpos;
      #endif
      wpos = modelMatrix * wpos;
      float sway = smoothstep(${num(from)}, ${num(to)}, ${local ? "position.y" : "wpos.y"}) * ${num(amp)};
      transformed.x += sin(uWind * 1.7 + wpos.x * 0.35 + wpos.z * 0.2) * sway;
      transformed.z += cos(uWind * 1.3 + wpos.z * 0.3 + wpos.x * 0.1) * sway * 0.6;`,
    );
  };
  m.customProgramCacheKey = () => key;
  cache.set(key, m);
  return m;
}

/** Merges a group's still, opaque, untextured meshes into one mesh per material: a forest for a handful of draws. */
export function bake(group: THREE.Group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const taken: THREE.Mesh[] = [];
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || Array.isArray(o.material)) return;
    const mat = o.material as THREE.Material & { map?: THREE.Texture | null };
    if (mat.map || mat.transparent) return;
    let g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    const list = byMat.get(mat) ?? byMat.set(mat, []).get(mat)!;
    list.push(g);
    taken.push(o);
  });
  taken.forEach((m) => m.removeFromParent());
  byMat.forEach((geos, mat) => {
    const merged = mergeGeometries(geos);
    if (!merged) return;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  });
}

/** A tiled surface painted once on a canvas: cobbles for the Plaza, sand flags for paths, planks for a zone. */
export function surface(theme: CampusTheme, kind: "cobble" | "flag" | "plank", base: string, joint: string, repeat: [number, number]) {
  const c = canvasTexture(256, 256);
  c.draw((ctx, w, h) => {
    ctx.fillStyle = joint;
    ctx.fillRect(0, 0, w, h);
    const tint = new THREE.Color();
    const tile = (x: number, y: number, tw: number, th: number, r: number) => {
      tint.set(base).offsetHSL(0, 0, rand(-0.035, 0.03));
      ctx.fillStyle = `#${tint.getHexString()}`;
      ctx.beginPath();
      ctx.roundRect(x, y, tw, th, r);
      ctx.fill();
    };
    if (kind === "plank") {
      for (let row = 0; row < 8; row++) {
        const off = (row % 2) * 64 + (row % 3) * 21;
        for (let x = -off; x < w; x += 128) tile(x + 1.5, row * 32 + 1.5, 125, 29, 3);
      }
    } else {
      const rows = kind === "cobble" ? 8 : 4, cols = kind === "cobble" ? 6 : 3;
      const th = h / rows, tw = w / cols;
      for (let row = 0; row < rows; row++) {
        const off = (row % 2) * tw * 0.5;
        for (let col = -1; col <= cols; col++) tile(col * tw + off + 2.5, row * th + 2.5, tw - 5, th - 5, kind === "cobble" ? 9 : 5);
      }
    }
  });
  c.texture.wrapS = c.texture.wrapT = THREE.RepeatWrapping;
  c.texture.repeat.set(...repeat);
  c.texture.anisotropy = 2;
  const m = theme.material("#ffffff").clone() as THREE.MeshLambertMaterial;
  m.map = c.texture;
  return m;
}

/** The iso diorama: the lawn stands on an island of layered earth in a calm sea, with foam and two sailboats. */
export function island(k: Kit, parent: THREE.Group, cx: number, R: number) {
  const C = k.theme.colors;
  const jag = (geo: THREE.CylinderGeometry, keepTop: boolean) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const top = geo.parameters.height / 2;
    for (let i = 0; i < p.count; i++) {
      if (keepTop && p.getY(i) > top - 0.01) continue;
      const s = 1 + Math.sin(i * 12.9898) * 0.035;
      p.setX(i, p.getX(i) * s);
      p.setZ(i, p.getZ(i) * s);
      p.setY(i, p.getY(i) + Math.cos(i * 7.233) * 0.25);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const cliff = new THREE.Mesh(jag(new THREE.CylinderGeometry(R, R - 2.2, 3, 60, 2, true), true), k.theme.material(C.soil));
  cliff.position.set(cx, -1.5, 0);
  cliff.receiveShadow = true;
  const under = new THREE.Mesh(jag(new THREE.CylinderGeometry(R - 2.2, R - 7, 3, 60, 1, true), false), k.theme.material(C.soilDark));
  under.position.set(cx, -4.4, 0);
  parent.add(cliff, under);

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), k.theme.material(C.sea));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(cx, -2.2, 0);
  parent.add(sea);
  const foam = (inner: number, outer: number, opacity: number) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 90), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(cx, -2.15, 0);
    parent.add(m);
    return m;
  };
  foam(R - 1.6, R + 0.5, 0.6);
  const swell = foam(R + 0.6, R + 1.3, 0.4);
  k.animate((t) => {
    const p = (t * 0.25) % 1;
    swell.scale.setScalar(1 + p * 0.07);
    (swell.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - p);
  });

  for (let i = 0; i < 2; i++) {
    const boat = new THREE.Group();
    k.put(boat, k.box(1.6, 0.5, 4, C.wood), 0, 0.25, 0);
    k.put(boat, k.box(1.7, 0.18, 4.1, C.woodDark), 0, 0.55, 0);
    k.put(boat, k.cyl(0.07, 0.07, 3.6, C.woodDark, 5), 0, 2.3, 0.3);
    const sail = k.mesh(new THREE.ConeGeometry(1.3, 3, 3), i ? C.paper : C.roof);
    sail.scale.set(0.12, 1, 1);
    k.put(boat, sail, 0, 2.4, -0.4);
    parent.add(boat);
    const r = R + 12 + i * 7, speed = (i ? -1 : 1) * 0.035, a0 = i * 2.4;
    k.animate((t) => {
      const a = a0 + t * speed;
      boat.position.set(cx + Math.cos(a) * r, -2.2 + Math.sin(t * 1.4 + i) * 0.08, Math.sin(a) * r);
      boat.rotation.y = Math.atan2(-Math.sin(a) * speed, Math.cos(a) * speed);
      boat.rotation.z = Math.sin(t * 1.1 + i) * 0.06;
    });
  }
}

/** Grass tufts or flowers, many at once as one instanced mesh; `spot` returns where each goes or null to skip. */
export function scatter(k: Kit, parent: THREE.Group, kind: "tuft" | "flower", count: number, colors: readonly string[], spot: () => { x: number; z: number; y?: number } | null) {
  const geo = kind === "tuft" ? new THREE.ConeGeometry(0.08, 0.6, 3).translate(0, 0.3, 0) : new THREE.IcosahedronGeometry(0.11, 0);
  const mat = kind === "tuft" ? windy(k.theme, "#ffffff", 0, 0.6, 0.09, true) : k.theme.material("#ffffff");
  const im = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let n = 0;
  for (let i = 0; i < count * 3 && n < count; i++) {
    const at = spot();
    if (!at) continue;
    const blades = kind === "tuft" ? 3 : 1;
    for (let b = 0; b < blades && n < count; b++) {
      e.set(kind === "tuft" ? rand(-0.35, 0.35) : 0, rand(0, 6.3), kind === "tuft" ? rand(-0.35, 0.35) : 0);
      q.setFromEuler(e);
      const sc = kind === "tuft" ? rand(0.6, 1.3) : rand(0.8, 1.3);
      s.set(sc, sc, sc);
      p.set(at.x + rand(-0.15, 0.15), (at.y ?? 0) + (kind === "flower" ? 0.16 : 0), at.z + rand(-0.15, 0.15));
      im.setMatrixAt(n, m.compose(p, q, s));
      im.setColorAt(n, c.set(pick(colors)));
      n++;
    }
  }
  im.count = n;
  im.castShadow = false;
  im.receiveShadow = true;
  parent.add(im);
  return im;
}

/**
 * Bunting: little flags on strings sagging between posts, fluttering, with a bulb between every other flag that
 * glows in the golden light.
 */
export function bunting(k: Kit, parent: THREE.Group, spans: [THREE.Vector3, THREE.Vector3][], palette: readonly string[]) {
  const C = k.theme.colors;
  type Flag = { p: THREE.Vector3; yaw: number; phase: number };
  const flags: Flag[] = [], bulbs: THREE.Vector3[] = [], line: number[] = [];
  const at = (a: THREE.Vector3, b: THREE.Vector3, t: number, sag: number) => new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));
  for (const [a, b] of spans) {
    const len = a.distanceTo(b), sag = Math.min(0.9, len * 0.06);
    const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
    for (let i = 0; i < 16; i++) line.push(...at(a, b, i / 16, sag).toArray(), ...at(a, b, (i + 1) / 16, sag).toArray());
    const n = Math.max(3, Math.round(len / 0.62));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      flags.push({ p: at(a, b, t, sag), yaw, phase: Math.random() * 6 });
      if (i % 2) bulbs.push(at(a, b, t + 0.5 / n, sag).add(new THREE.Vector3(0, -0.05, 0)));
    }
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(line, 3));
  parent.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: C.woodDark })));

  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.Float32BufferAttribute([-0.19, 0, 0, 0.19, 0, 0, 0, -0.46, 0], 3));
  tri.computeVertexNormals();
  const fm = k.theme.material("#ffffff").clone();
  fm.side = THREE.DoubleSide;
  const im = new THREE.InstancedMesh(tri, fm, flags.length);
  im.castShadow = true;
  const c = new THREE.Color();
  flags.forEach((_, i) => im.setColorAt(i, c.set(palette[i % palette.length])));
  parent.add(im);

  const bm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.08, 0), k.theme.material(C.lamp, true), bulbs.length);
  const m = new THREE.Matrix4();
  bulbs.forEach((p, i) => bm.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
  parent.add(bm);

  const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), qx = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
  k.animate((t) => {
    if (!parent.visible) return;
    flags.forEach((f, i) => {
      qy.setFromAxisAngle(Y, f.yaw);
      qx.setFromAxisAngle(X, Math.sin(t * 2.6 + f.phase) * 0.35 + 0.1);
      im.setMatrixAt(i, m.compose(f.p, q.multiplyQuaternions(qy, qx), one));
    });
    im.instanceMatrix.needsUpdate = true;
  });
}

/** Three small flocks wheeling high over the area, wings beating. */
export function birds(k: Kit, parent: THREE.Group, cx: number, cz: number) {
  // pale gulls read as birds from above; dark ones read as stray marks on the ground
  const gull = "#fbf8f0", tip = "#8a8aa0";
  for (let f = 0; f < 3; f++) {
    const flock = new THREE.Group();
    const wings: THREE.Object3D[] = [];
    [[0, 0], [-1.3, -1.1], [1.3, -1.1], [-2.6, -2.2], [2.6, -2.2]].slice(0, 3 + f).forEach(([x, z]) => {
      const bird = new THREE.Group();
      k.put(bird, k.box(0.22, 0.16, 0.6, gull), 0, 0, 0);
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.x = side * 0.1;
        const w = k.box(0.8, 0.04, 0.3, gull);
        w.position.x = side * 0.4;
        const end = k.box(0.22, 0.05, 0.3, tip);
        end.position.x = side * 0.9;
        pivot.add(w, end);
        pivot.userData.side = side;
        bird.add(pivot);
        wings.push(pivot);
      }
      bird.position.set(x, rand(-0.3, 0.3), z);
      flock.add(bird);
    });
    flock.traverse((o) => (o.castShadow = false));
    parent.add(flock);
    const r = rand(20, 32), h = rand(13, 18), speed = (f % 2 ? -1 : 1) * rand(0.07, 0.11), a0 = rand(0, 6.3);
    k.animate((t) => {
      if (!parent.visible) return;
      const a = a0 + t * speed;
      flock.position.set(cx + Math.cos(a) * r, h + Math.sin(t * 0.4 + f) * 1.2, cz + Math.sin(a) * r);
      flock.rotation.y = Math.atan2(-Math.sin(a) * speed, Math.cos(a) * speed);
      wings.forEach((w, i) => (w.rotation.z = w.userData.side * Math.sin(t * 9 + i * 0.7) * 0.65));
    });
  }
}

/** Butterflies fluttering over flower beds. */
export function butterflies(k: Kit, parent: THREE.Group, homes: { x: number; z: number }[], colors: readonly string[]) {
  homes.forEach((home, i) => {
    const b = new THREE.Group();
    const color = colors[i % colors.length];
    const wings = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      const w = k.mesh(new THREE.BoxGeometry(0.24, 0.015, 0.2), color);
      w.position.x = side * 0.12;
      pivot.add(w);
      pivot.userData.side = side;
      b.add(pivot);
      return pivot;
    });
    parent.add(b);
    const p = rand(0, 6.3), s = rand(0.7, 1.2);
    k.animate((t) => {
      if (!parent.visible) return;
      const x = home.x + Math.sin(t * 0.6 * s + p) * 2.2, z = home.z + Math.cos(t * 0.45 * s + p * 1.3) * 2.2;
      b.rotation.y = Math.atan2(x - b.position.x, z - b.position.z) || b.rotation.y;
      b.position.set(x, 0.9 + Math.sin(t * 2.3 + p) * 0.35, z);
      wings.forEach((w) => (w.rotation.z = w.userData.side * (0.25 + Math.abs(Math.sin(t * 15 + p)) * 1.1)));
    });
  });
}

/** A pond with stones round it, lily pads, reeds and three ducks paddling in slow circles. */
export function pond(k: Kit, parent: THREE.Group, still: THREE.Group, x: number, z: number, r: number) {
  const C = k.theme.colors;
  k.put(still, k.cyl(r + 0.5, r + 0.6, 0.1, C.stoneDark, 26), x, 0.05, z);
  const water = k.put(parent, k.cyl(r, r, 0.08, C.water, 26), x, 0.1, z);
  water.castShadow = false;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rand(-0.1, 0.1);
    const s = k.mesh(new THREE.IcosahedronGeometry(rand(0.35, 0.6), 0), i % 3 ? C.stone : C.stoneDark);
    s.scale.y = 0.6;
    k.put(still, s, x + Math.cos(a) * (r + 0.4), 0.15, z + Math.sin(a) * (r + 0.4));
  }
  for (let i = 0; i < 6; i++) {
    const a = rand(0, 6.3), d = rand(1.2, r - 0.8);
    k.put(still, k.cyl(0.42, 0.42, 0.04, C.leaf[2], 9), x + Math.cos(a) * d, 0.16, z + Math.sin(a) * d);
  }
  for (let i = 0; i < 12; i++) {
    const a = rand(0, 6.3);
    const reed = k.mesh(new THREE.ConeGeometry(0.05, rand(0.9, 1.5), 3), C.leaf[i % C.leaf.length]);
    k.put(still, reed, x + Math.cos(a) * (r - 0.3), 0.6, z + Math.sin(a) * (r - 0.3));
  }
  for (let i = 0; i < 3; i++) {
    const duck = new THREE.Group();
    const body = k.mesh(new THREE.IcosahedronGeometry(0.3, 1), "#fffaf0");
    body.scale.set(0.9, 0.7, 1.3);
    k.put(duck, body, 0, 0.12, 0);
    k.put(duck, k.mesh(new THREE.IcosahedronGeometry(0.17, 1), i ? "#fffaf0" : "#3f8f5a"), 0, 0.42, 0.28);
    const beak = k.mesh(new THREE.ConeGeometry(0.06, 0.18, 4), "#f29a3a");
    beak.rotation.x = Math.PI / 2;
    k.put(duck, beak, 0, 0.4, 0.48);
    parent.add(duck);
    const dr = rand(1.4, r - 1.2), speed = (i % 2 ? -1 : 1) * rand(0.12, 0.2), a0 = i * 2.1;
    k.animate((t) => {
      if (!parent.visible) return;
      const a = a0 + t * speed;
      duck.position.set(x + Math.cos(a) * dr, 0.08 + Math.sin(t * 2 + i) * 0.03, z + Math.sin(a) * dr);
      duck.rotation.y = Math.atan2(-Math.sin(a) * speed, Math.cos(a) * speed);
    });
  }
  k.collide(x, z, r + 0.6);
}

/** A triangular roof (a prism), apex up, running along z. */
function prism(k: Kit, w: number, h: number, d: number, color: string) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return k.mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), color);
}

/** The library: a columned front under a pediment, lit windows, broad steps. */
export function library(k: Kit, still: THREE.Group, x: number, z: number, yaw: number) {
  const C = k.theme.colors;
  const g = new THREE.Group();
  k.put(g, k.box(10.4, 0.5, 7.6, C.stoneDark), 0, 0.25, 0);
  k.put(g, k.box(4.4, 0.25, 1.4, C.stone), 0, 0.12, 4.4);
  k.put(g, k.box(9.2, 4.4, 5.6, C.wall), 0, 2.7, -0.7);
  for (const cx of [-3.9, -1.3, 1.3, 3.9]) {
    k.put(g, k.cyl(0.3, 0.34, 4, C.stone, 8), cx, 2.5, 3.1);
    k.put(g, k.box(0.8, 0.2, 0.8, C.stoneDark), cx, 0.6, 3.1);
  }
  k.put(g, k.box(10, 0.55, 7.2, C.stone), 0, 4.95, 0);
  k.put(g, prism(k, 10.2, 2, 7.4, C.roof), 0, 5.2, 0);
  k.put(g, k.box(1.6, 2.6, 0.1, C.woodDark), 0, 1.8, 2.12);
  for (const wx of [-2.6, 2.6]) k.put(g, k.mesh(new THREE.BoxGeometry(1.3, 1.6, 0.1), C.lamp, true), wx, 2.6, 2.12);
  for (const wx of [-4.62, 4.62]) for (const wz of [-2.4, 0.6]) k.put(g, k.mesh(new THREE.BoxGeometry(0.1, 1.5, 1.1), C.lamp, true), wx, 2.7, wz);
  g.rotation.y = yaw;
  k.put(still, g, x, 0, z);
  // a 3 × 2 grid of circles fills the rectangular footprint
  for (const lx of [-2.6, 0, 2.6]) for (const lz of [-1.3, 1.3]) {
    const p = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    k.collide(x + p.x, z + p.z, 2.7);
  }
}

/** The clock tower, its four faces showing the viewer's own time, a bell under a pointed roof. */
export function clockTower(k: Kit, parent: THREE.Group, still: THREE.Group, x: number, z: number) {
  const C = k.theme.colors;
  const g = new THREE.Group();
  k.put(g, k.box(4, 0.6, 4, C.stoneDark), 0, 0.3, 0);
  k.put(g, k.box(3.2, 8.4, 3.2, C.wall), 0, 4.8, 0);
  for (const y of [2.2, 8.9]) k.put(g, k.box(3.5, 0.32, 3.5, C.stone), 0, y, 0);
  for (const [px, pz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) k.put(g, k.box(0.4, 2, 0.4, C.stone), px, 10.05, pz);
  k.put(g, k.box(3.5, 0.3, 3.5, C.stoneDark), 0, 11.2, 0);
  k.put(g, k.cyl(0.35, 0.6, 0.8, C.accent, 10), 0, 10.2, 0);
  const roof = k.cyl(0, 2.7, 3, C.roof, 4);
  roof.rotation.y = Math.PI / 4;
  k.put(g, roof, 0, 12.85, 0);
  k.put(g, k.mesh(new THREE.BoxGeometry(0.9, 1.2, 0.1), C.lamp, true), 0, 3.6, 1.61);
  k.put(still, g, x, 0, z);

  const face = panel(2.3, 2.3, 110);
  const mat = face.mesh.material as THREE.MeshLambertMaterial;
  mat.transparent = true;
  let shown = -1;
  const draw = () => face.draw((ctx, w, h) => {
    const r = w / 2 - 6, cx = w / 2, cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = C.paper;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.lineWidth = i % 3 ? 5 : 9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * r * 0.78, cy - Math.cos(a) * r * 0.78);
      ctx.lineTo(cx + Math.sin(a) * r * 0.9, cy - Math.cos(a) * r * 0.9);
      ctx.stroke();
    }
    const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    const hand = (a: number, len: number, wd: number) => {
      ctx.lineWidth = wd;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len);
      ctx.stroke();
    };
    hand(((mins % 720) / 720) * Math.PI * 2, r * 0.5, 12);
    hand(((mins % 60) / 60) * Math.PI * 2, r * 0.72, 8);
    ctx.fillStyle = C.roof;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const m = face.mesh.clone();
    m.rotation.y = a;
    m.position.set(x + Math.sin(a) * 1.62, 6.6, z + Math.cos(a) * 1.62);
    parent.add(m);
  }
  k.animate(() => {
    const m = new Date().getMinutes();
    if (m !== shown) { shown = m; draw(); }
  });
  k.collide(x, z, 2.6);
}

/** The café: a striped awning, a lit counter, umbrella tables out front and a chimney that puffs. */
export function cafe(k: Kit, parent: THREE.Group, still: THREE.Group, x: number, z: number, yaw: number) {
  const C = k.theme.colors;
  const g = new THREE.Group();
  k.put(g, k.box(7.4, 0.3, 5.4, C.stoneDark), 0, 0.15, 0);
  k.put(g, k.box(7, 3.2, 5, C.wall), 0, 1.9, 0);
  k.put(g, prism(k, 7.8, 1.8, 5.8, C.roof), 0, 3.5, 0);
  k.put(g, k.box(0.7, 1.6, 0.7, C.stoneDark), 2, 4.6, -1);
  k.put(g, k.mesh(new THREE.BoxGeometry(3.6, 1.3, 0.1), C.lamp, true), -0.8, 2, 2.52);
  k.put(g, k.box(4.2, 0.9, 0.5, C.wood), -0.8, 0.75, 2.8);
  k.put(g, k.box(1.2, 2.3, 0.1, C.woodDark), 2.3, 1.45, 2.52);
  const awning = new THREE.Group();
  for (let i = 0; i < 8; i++) k.put(awning, k.box(0.85, 0.08, 1.5, i % 2 ? C.paper : C.roof), -3.0 + i * 0.86, 0, 0);
  awning.rotation.x = 0.38;
  k.put(g, awning, 0, 3.1, 3.1);
  for (const [tx, tz, c] of [[-2.4, 5.4, C.pads[1]], [1.6, 5.8, C.pads[2]]] as const) {
    k.put(g, k.cyl(0.55, 0.55, 0.08, C.paper, 12), tx, 0.85, tz);
    k.put(g, k.cyl(0.06, 0.06, 2.4, C.woodDark, 5), tx, 1.2, tz);
    k.put(g, k.cyl(0, 1.3, 0.55, c, 8), tx, 2.5, tz);
    for (const sx of [-0.85, 0.85]) k.put(g, k.cyl(0.24, 0.22, 0.45, C.wood, 8), tx + sx, 0.45, tz);
  }
  g.rotation.y = yaw;
  k.put(still, g, x, 0, z);
  const at = (lx: number, lz: number) => new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(x, 0, z));
  for (const [lx, lz] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) { const p = at(lx, lz); k.collide(p.x, p.z, 2.3); }
  for (const [lx, lz] of [[-2.4, 5.4], [1.6, 5.8]]) { const p = at(lx, lz); k.collide(p.x, p.z, 1.2); }

  const chimney = at(2, -1);
  const puffs = Array.from({ length: 4 }, () => {
    const m = k.theme.material(C.paper).clone();
    m.transparent = true;
    m.depthWrite = false;
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 1), m);
    parent.add(p);
    return p;
  });
  k.animate((t) => {
    if (!parent.visible) return;
    puffs.forEach((p, i) => {
      const s = (t * 0.28 + i / puffs.length) % 1;
      p.position.set(chimney.x + Math.sin(t + i) * 0.3 + s * 0.8, 5.5 + s * 3.4, chimney.z);
      p.scale.setScalar(0.6 + s * 1.6);
      (p.material as THREE.MeshLambertMaterial).opacity = 0.75 * (1 - s);
    });
  });
}

/** A balloon seller's cart; the balloons bob on their strings and now and then one gets away. */
export function balloonCart(k: Kit, parent: THREE.Group, still: THREE.Group, x: number, z: number) {
  const C = k.theme.colors;
  const g = new THREE.Group();
  k.put(g, k.box(1.8, 0.8, 1.1, C.roof), 0, 0.75, 0);
  k.put(g, k.box(1.9, 0.12, 1.2, C.paper), 0, 1.2, 0);
  for (const wx of [-0.7, 0.7]) {
    const wheel = k.cyl(0.32, 0.32, 0.12, C.woodDark, 10);
    wheel.rotation.x = Math.PI / 2;
    k.put(g, wheel, wx, 0.32, 0.6);
  }
  k.put(still, g, x, 0, z);
  k.collide(x, z, 1.2);
  const colors = [C.pads[0], C.pads[1], C.pads[2], C.pads[3], C.accent, "#d98cf0"];
  const top = new THREE.Vector3(x, 1.3, z);
  const balloons = colors.map((c, i) => {
    const b = k.mesh(new THREE.IcosahedronGeometry(0.34, 1), c);
    b.scale.y = 1.18;
    const string = k.mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 3), C.ink);
    parent.add(b, string);
    const a = (i / colors.length) * Math.PI * 2;
    return { b, string, home: new THREE.Vector3(x + Math.cos(a) * 0.55, 3 + (i % 3) * 0.35, z + Math.sin(a) * 0.55), p: i * 1.3 };
  });
  const tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  k.animate((t) => {
    if (!parent.visible) return;
    balloons.forEach((o, i) => {
      const free = i === Math.floor(t / 9) % balloons.length ? (t % 9) / 9 : 0;
      o.b.position.copy(o.home).add(tmp.set(Math.sin(t * 1.1 + o.p) * 0.12 + free * 1.5, Math.sin(t * 1.6 + o.p) * 0.1 + free * free * 7, 0));
      o.b.scale.setScalar(1 - free * 0.7);
      o.b.visible = free < 0.8;
      o.string.visible = free === 0;
      if (free) return;
      tmp.subVectors(o.b.position, top);
      const len = tmp.length() - 0.38;
      o.string.position.copy(top).addScaledVector(tmp.normalize(), len / 2);
      o.string.quaternion.setFromUnitVectors(up, tmp);
      o.string.scale.y = len;
    });
  });
}

/**
 * A club's pin board, facing +z with its base at the origin: a cork face in a wooden frame on two legs, under a little
 * roof, with its name on a paper slip and three notes pinned below. Baked here, so it costs a few draws wherever it goes.
 */
export function pinBoard(k: Kit, title: string) {
  const C = k.theme.colors;
  const tint = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
  const g = new THREE.Group();
  for (const lx of [-1.2, 1.2]) {
    k.put(g, k.box(0.16, 2.62, 0.16, C.woodDark), lx, 1.31, 0);
    k.put(g, k.box(0.2, 0.1, 0.56, C.woodDark), lx, 0.05, 0);
  }
  k.put(g, k.box(2.56, 1.72, 0.12, C.wood), 0, 1.81, 0);
  k.put(g, k.box(2.8, 0.14, 0.32, C.roof), 0, 2.73, 0);
  const cork = tint(C.soil, C.paper, 0.22);
  const notes: { x: number; y: number; w: number; h: number; tilt: number; paper: string; pin: string; photo?: string }[] = [
    { x: 70, y: 128, w: 92, h: 92, tilt: -0.08, paper: C.paper, pin: C.pads[0] },
    { x: 182, y: 150, w: 88, h: 76, tilt: 0.06, paper: tint(C.accent, C.paper, 0.45), pin: C.pads[1] },
    { x: 296, y: 130, w: 94, h: 104, tilt: -0.04, paper: C.paper, pin: C.pads[3], photo: tint(C.pads[1], C.paper, 0.35) },
  ];
  const face = panel(2.3, 1.46, 160);
  face.draw((ctx, w, h) => {
    ctx.fillStyle = cork;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 320; i++) {
      ctx.globalAlpha = rand(0.12, 0.3);
      ctx.fillStyle = i % 3 ? C.soilDark : C.paper;
      ctx.fillRect(rand(0, w), rand(0, h), 2, 2);
    }
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 8;
    ctx.strokeRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.font = font(800, 24);
    const sw = Math.min(w - 40, ctx.measureText(title).width + 36);
    ctx.fillStyle = C.paper;
    roundRect(ctx, (w - sw) / 2, 10, sw, 36, 8);
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, w / 2, 29, sw - 24);
    for (const n of notes) {
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(n.tilt);
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(-n.w / 2 + 3, -n.h / 2 + 4, n.w, n.h);
      ctx.fillStyle = n.paper;
      ctx.fillRect(-n.w / 2, -n.h / 2, n.w, n.h);
      if (n.photo) {
        ctx.fillStyle = n.photo;
        ctx.fillRect(-n.w / 2 + 8, -n.h / 2 + 18, n.w - 16, n.h * 0.5);
      }
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let y = n.photo ? n.h * 0.5 + 30 : 26, l = 0; y < n.h - 10; y += 15, l++) {
        ctx.beginPath();
        ctx.moveTo(-n.w / 2 + 11, -n.h / 2 + y);
        ctx.lineTo(n.w / 2 - 11 - (l % 2) * n.w * 0.28, -n.h / 2 + y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = n.pin;
      ctx.beginPath();
      ctx.arc(0, -n.h / 2 + 9, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.beginPath();
      ctx.arc(-2.2, -n.h / 2 + 6.8, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
  k.put(g, face.mesh, 0, 1.81, 0.065);
  bake(g);
  return g;
}
