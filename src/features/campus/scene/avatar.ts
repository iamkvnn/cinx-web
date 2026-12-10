import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bubble, emojiSprite, micBadge, nameTag, statusTag, type MicBadgeState } from "./labels";
import type { AvatarLook } from "./look";
import type { CampusTheme } from "./theme";
import { clamp, lerp, rand, smooth } from "./rand";

const BUBBLE_LIFE = 5.5;
const EMOTE_LIFE = 2.2;
const HOP_LIFE = 0.75;

// ---- the rig: one rigidly skinned mesh, every part bound to one bone ------------------------------------------------

const HIPS = 0, SPINE = 1, HEAD = 2, EYES = 3, L_SH = 4, L_EL = 5, R_SH = 6, R_EL = 7, L_TH = 8, L_KN = 9, L_AN = 10, R_TH = 11, R_KN = 12, R_AN = 13;

// SIT_Y suits the lecture cushions (top 0.64) and the study stools (top 0.8)
const HIP_Y = 0.54, THIGH = 0.23, SHIN = 0.2, SIT_Y = 0.8;
const HEAD_Y = 1.3, HEAD_R = 0.36, NECK_Y = 0.98;
const EYE_X = 0.135, EYE_Y = 1.27, EYE_Z = 0.31;
const HS: V3 = [1.05, 0.95, 0.97];

/** Parent and model-space rest position of each bone, facing +z. */
const BONES: [number, number, number, number][] = [
  [-1, 0, HIP_Y, 0],
  [HIPS, 0, 0.6, 0],
  [SPINE, 0, NECK_Y, 0],
  [HEAD, 0, EYE_Y, EYE_Z],
  [SPINE, 0.21, 0.9, 0],
  [L_SH, 0.21, 0.7, 0],
  [SPINE, -0.21, 0.9, 0],
  [R_SH, -0.21, 0.7, 0],
  [HIPS, 0.1, 0.52, 0],
  [L_TH, 0.1, 0.29, 0],
  [L_KN, 0.1, 0.09, 0],
  [HIPS, -0.1, 0.52, 0],
  [R_TH, -0.1, 0.29, 0],
  [R_KN, -0.1, 0.09, 0],
];

// pose channels, blended between idle, walk/run and sit, then overlaid with the raised hand and the hop
const HX = 0, HZ = 1, HRY = 2, HRZ = 3, SX = 4, SY = 5, SZ = 6, NX = 7, NY = 8, NZ = 9;
const LSX = 10, LSZ = 11, LEX = 12, LEZ = 13, RSX = 14, RSZ = 15, REX = 16, REZ = 17;
const LTX = 18, LTZ = 19, LKX = 20, LAX = 21, RTX = 22, RTZ = 23, RKX = 24, RAX = 25, CHANNELS = 26;

type V3 = [number, number, number];

// ---- geometry -------------------------------------------------------------------------------------------------------

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Collects parts with baked vertex colours and a rigid bone binding, merged into one geometry at the end. */
class Kit {
  readonly parts: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, bone: number, at: V3, rot: V3 = [0, 0, 0], scale: V3 | number = 1) {
    _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
    this.put(geo, color, bone, at, _q, scale);
  }

  /** A part whose local +y is turned to point along `dir`. */
  aim(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, bone: number, at: V3, dir: THREE.Vector3) {
    this.put(geo, color, bone, at, _q.setFromUnitVectors(UP, dir.clone().normalize()), 1);
  }

  private put(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, bone: number, at: V3, q: THREE.Quaternion, scale: V3 | number) {
    const s = typeof scale === "number" ? [scale, scale, scale] : scale;
    geo.applyMatrix4(_m.compose(_p.set(at[0], at[1], at[2]), q, _s.set(s[0], s[1], s[2])));
    geo.deleteAttribute("uv");
    const n = geo.attributes.position.count;
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i));
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3), idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
    // each part darkens toward its underside, so a one-colour shape reads as a volume
    geo.computeBoundingBox();
    const y0 = geo.boundingBox!.min.y, span = Math.max(1e-4, geo.boundingBox!.max.y - y0);
    for (let i = 0; i < n; i++) {
      const k = 0.8 + 0.2 * Math.min(1, ((geo.attributes.position.getY(i) - y0) / span) * 1.6);
      col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
      idx[i * 4] = bone;
      w[i * 4] = 1;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(idx, 4));
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(w, 4));
    this.parts.push(geo);
  }
}

const ball = (r: number, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
const pill = (r: number, len: number, radial = 10) => new THREE.CapsuleGeometry(r, len, 3, radial);
/** A part of a sphere around the head; phi = PI/2 faces front, so a face window of half-width `w` is skipped. */
const shell = (r: number, thetaEnd: number, window = 0, w = 16, h = 10) =>
  new THREE.SphereGeometry(r, w, h, Math.PI / 2 + window, Math.PI * 2 - window * 2, 0, thetaEnd);

/** A point on the (scaled) head surface for a unit direction, pushed out by `out`. */
function onHead(dir: THREE.Vector3, out = 0): V3 {
  const r = HEAD_R + out;
  return [dir.x * r * HS[0], HEAD_Y + dir.y * r * HS[1], dir.z * r * HS[2]];
}

/** Front-surface depth of the head at a given x and y, for placing the face on it. */
function faceZ(x: number, y: number, out = 0) {
  const a = x / (HEAD_R * HS[0]), b = (y - HEAD_Y) / (HEAD_R * HS[1]);
  return Math.sqrt(Math.max(0, 1 - a * a - b * b)) * HEAD_R * HS[2] + out;
}

const mix = (a: THREE.ColorRepresentation, b: THREE.ColorRepresentation, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

function hair(k: Kit, look: AvatarLook, hatted: boolean) {
  const c = look.hairColor;
  const crown = () => k.add(shell(HEAD_R + 0.022, 1.2), c, HEAD, [0, HEAD_Y, 0], [0, 0, 0], HS);
  const back = (thetaEnd: number, window: number, out = 0.02) => k.add(shell(HEAD_R + out, thetaEnd, window), c, HEAD, [0, HEAD_Y, 0], [0, 0, 0], HS);
  const tufts = () => {
    if (hatted) return;
    for (const [x, tilt] of [[-0.14, 0.35], [0.01, 0.1], [0.15, -0.3]]) {
      const y = 1.47 - Math.abs(x) * 0.15;
      k.add(ball(0.11, 8, 6), c, HEAD, [x, y, faceZ(x, y, 0.005)], [-0.55, 0, tilt], [1.15, 0.5, 0.55]);
    }
  };
  switch (look.hair) {
    case "short":
      crown(); back(1.78, 1.1); tufts();
      break;
    case "bob":
    case "long":
      crown();
      k.add(shell(HEAD_R + 0.045, 2.3, 0.78), c, HEAD, [0, HEAD_Y, 0], [0, 0, 0], [HS[0] * 1.06, HS[1], HS[2] * 1.02]);
      if (!hatted) k.add(ball(0.2, 12, 8), c, HEAD, [0, 1.47, faceZ(0, 1.47, -0.05)], [-0.45, 0, 0], [1.6, 0.42, 0.6]);
      if (look.hair === "long") {
        k.add(ball(0.3, 12, 10), c, SPINE, [0, 1.08, -0.2], [0.12, 0, 0], [1.12, 1.3, 0.46]);
        for (const s of [-1, 1]) k.add(pill(0.058, 0.26, 8), c, HEAD, [s * 0.33, 1.06, 0.07], [0.1, 0, s * 0.08]);
      }
      break;
    case "bun":
      crown(); back(1.85, 1.0);
      if (!hatted) k.add(ball(0.1, 8, 6), c, HEAD, [0.12, 1.5, faceZ(0.12, 1.5, -0.01)], [-0.7, 0, -0.5], [1.5, 0.45, 0.6]);
      if (hatted) {
        k.add(ball(0.13, 12, 8), c, HEAD, [0, 1.28, -0.42]);
        k.add(new THREE.TorusGeometry(0.09, 0.025, 6, 12), look.top, HEAD, [0, 1.29, -0.33]);
      } else {
        k.add(ball(0.155, 12, 8), c, HEAD, [0, 1.74, -0.08]);
        k.add(new THREE.TorusGeometry(0.1, 0.028, 6, 12), look.top, HEAD, [0, 1.64, -0.05], [Math.PI / 2 - 0.2, 0, 0]);
      }
      break;
    case "curly": {
      crown(); back(1.9, 1.0);
      const n = 46;
      for (let i = 0; i < n; i++) {
        // golden-angle spiral, so the curls spread evenly over the head
        const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
        const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        if (d.y < -0.3 || (d.z > 0.45 && d.y < 0.5) || (hatted && d.y > 0.5)) continue;
        k.add(ball(0.115, 7, 5), c, HEAD, onHead(d, 0.01));
      }
      break;
    }
    case "spiky": {
      crown(); back(1.78, 1.1);
      const spike = (theta: number, phi: number, lift: number, h: number) => {
        const d = new THREE.Vector3(Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi));
        const g = new THREE.ConeGeometry(0.085, h, 5);
        g.translate(0, h / 2 - 0.04, 0);
        k.aim(g, c, HEAD, onHead(d, 0.01), d.clone().add(new THREE.Vector3(0, lift, 0)));
      };
      if (hatted) {
        for (let i = 0; i < 7; i++) spike(1.35, Math.PI / 2 + 1.0 + (i / 6) * (Math.PI * 2 - 2.0), 0.1, 0.2);
      } else {
        for (let i = 0; i < 7; i++) spike(0.85, (i / 7) * Math.PI * 2 + 0.3, 0.6, 0.26);
        for (let i = 0; i < 3; i++) spike(0.3, (i / 3) * Math.PI * 2, 0.2, 0.26);
        spike(1.05, Math.PI / 2, 0.9, 0.22);
      }
      break;
    }
    case "buzz": {
      const tone = mix(c, look.skin, 0.3);
      k.add(shell(HEAD_R + 0.007, 1.15), tone, HEAD, [0, HEAD_Y, 0], [0, 0, 0], HS);
      k.add(shell(HEAD_R + 0.006, 1.85, 1.15), tone, HEAD, [0, HEAD_Y, 0], [0, 0, 0], HS);
      break;
    }
  }
}

function accessory(k: Kit, look: AvatarLook) {
  const ink = "#2b2340";
  switch (look.accessory) {
    case "cap": {
      const cap = mix(look.top, "#1d1a2b", 0.25);
      k.add(shell(HEAD_R + 0.05, Math.PI * 0.47, 0, 16, 7), cap, HEAD, [0, HEAD_Y + 0.02, 0], [0, 0, 0], [HS[0], HS[1] * 0.92, HS[2]]);
      k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 12, 1, false, -Math.PI / 2, Math.PI), cap, HEAD, [0, HEAD_Y + 0.11, 0.27], [0.18, 0, 0], [1.3, 1, 1.25]);
      k.add(ball(0.035, 6, 4), mix(look.top, "#ffffff", 0.4), HEAD, [0, HEAD_Y + 0.4, 0]);
      break;
    }
    case "beanie": {
      const hsl = { h: 0, s: 0, l: 0 };
      new THREE.Color(look.top).getHSL(hsl);
      const knit = new THREE.Color().setHSL((hsl.h + 0.45) % 1, 0.55, 0.56);
      k.add(shell(HEAD_R + 0.055, Math.PI * 0.42, 0, 16, 8), knit, HEAD, [0, HEAD_Y + 0.02, 0], [0, 0, 0], [HS[0], HS[1] * 1.12, HS[2]]);
      k.add(new THREE.TorusGeometry(0.385, 0.05, 6, 20), mix(knit, "#000000", 0.18), HEAD, [0, HEAD_Y + 0.12, 0], [Math.PI / 2, 0, 0], [HS[0], HS[2], 1]);
      k.add(ball(0.095, 8, 6), "#fff8e7", HEAD, [0, HEAD_Y + 0.5, 0]);
      break;
    }
    case "glasses": {
      for (const s of [-1, 1]) {
        k.add(new THREE.TorusGeometry(0.072, 0.016, 5, 14), ink, HEAD, [s * EYE_X, EYE_Y, faceZ(s * EYE_X, EYE_Y, 0.035)], [0, s * 0.25, 0]);
        k.add(new THREE.BoxGeometry(0.022, 0.022, 0.3), ink, HEAD, [s * 0.335, EYE_Y + 0.02, 0.15], [0, s * -0.12, 0]);
      }
      k.add(new THREE.BoxGeometry(0.1, 0.018, 0.018), ink, HEAD, [0, EYE_Y + 0.02, faceZ(0, EYE_Y, 0.04)]);
      break;
    }
    case "headphones": {
      const r = look.hair === "curly" ? 0.5 : look.hair === "bob" || look.hair === "long" ? 0.45 : 0.43;
      k.add(new THREE.TorusGeometry(r, 0.032, 6, 18, Math.PI), "#2f3442", HEAD, [0, HEAD_Y - 0.02, 0.02], [0.2, 0, 0], [1, HS[1], 1]);
      for (const s of [-1, 1]) {
        k.add(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), look.top, HEAD, [s * r, HEAD_Y - 0.03, 0.04], [0, 0, Math.PI / 2]);
        k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 10), "#2f3442", HEAD, [s * (r + 0.012), HEAD_Y - 0.03, 0.04], [0, 0, Math.PI / 2]);
      }
      break;
    }
    case "sprout": {
      const base = look.hair === "curly" ? 1.74 : look.hair === "spiky" ? 1.7 : 1.66;
      const leaf = "#6cbf5a";
      k.add(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 5), "#4f9a45", HEAD, [0, base + 0.09, 0.04], [0, 0, 0.1]);
      k.add(ball(0.11, 8, 5), leaf, HEAD, [-0.1, base + 0.2, 0.04], [0, 0.2, 0.5], [1.25, 0.38, 0.75]);
      k.add(ball(0.11, 8, 5), leaf, HEAD, [0.09, base + 0.23, 0.04], [0, -0.2, -0.45], [1.25, 0.38, 0.75]);
      break;
    }
    default:
      seasonal(k, look);
      break;
  }
}

const SANTA = "#d93b3b", FUR = "#fffaf0", GOLD = "#f6c343";

/** A cone whose base sits at `at` and whose tip leans along the Euler `rot`; returns where the tip ends up. */
function leaning(k: Kit, r: number, h: number, color: string, at: V3, rot: V3, bone = HEAD) {
  k.add(new THREE.ConeGeometry(r, h, 12).translate(0, h / 2, 0), color, bone, at, rot);
  const tip = new THREE.Vector3(0, h, 0).applyEuler(new THREE.Euler(...rot));
  return [at[0] + tip.x, at[1] + tip.y, at[2] + tip.z] as V3;
}

/** The accessories a season unlocks (`look.ts` › `SEASONAL`): headwear on the head bone, the star lantern in the right hand. */
function seasonal(k: Kit, look: AvatarLook) {
  switch (look.accessory) {
    case "santa-hat": {
      k.add(shell(HEAD_R + 0.055, Math.PI * 0.4, 0, 16, 8), SANTA, HEAD, [0, HEAD_Y + 0.02, 0], [0, 0, 0], [HS[0], HS[1] * 1.1, HS[2]]);
      const tip = leaning(k, 0.3, 0.62, SANTA, [0, HEAD_Y + 0.3, -0.02], [-0.55, 0, 0.5]);
      k.add(ball(0.1, 8, 6), FUR, HEAD, tip);
      k.add(new THREE.TorusGeometry(0.385, 0.07, 6, 20), FUR, HEAD, [0, HEAD_Y + 0.12, 0], [Math.PI / 2, 0, 0], [HS[0], HS[2], 1]);
      break;
    }
    case "antlers": {
      const horn = "#8a5a3b";
      k.add(new THREE.TorusGeometry(0.4, 0.028, 5, 16, Math.PI), "#c0392b", HEAD, [0, HEAD_Y, 0], [0, 0, 0], [1.02, HS[1] * 1.02, 1]);
      for (const s of [-1, 1]) {
        const base: V3 = [s * 0.2, HEAD_Y + 0.33, 0];
        const top = leaning(k, 0.035, 0.42, horn, base, [0, 0, s * -0.45]);
        leaning(k, 0.025, 0.2, horn, [base[0] + s * 0.07, base[1] + 0.16, 0], [0, 0, s * -1.2]);
        leaning(k, 0.022, 0.16, horn, [top[0] - s * 0.04, top[1] - 0.08, 0], [0.3, 0, s * 0.5]);
        k.add(ball(0.03, 5, 4), horn, HEAD, top);
      }
      k.add(ball(0.055, 8, 6), "#e53935", HEAD, [0, 1.215, faceZ(0, 1.215, 0.03)]);
      break;
    }
    case "tet-turban": {
      // khăn đóng: a flat crown wrapped in two red bands with a gold seam
      k.add(shell(HEAD_R + 0.05, Math.PI * 0.3, 0, 16, 6), "#b71c1c", HEAD, [0, HEAD_Y + 0.04, 0], [0, 0, 0], [HS[0], HS[1] * 0.8, HS[2]]);
      k.add(new THREE.TorusGeometry(0.37, 0.085, 7, 22), "#d32f2f", HEAD, [0, HEAD_Y + 0.08, 0], [Math.PI / 2, 0, 0], [HS[0], HS[2], 1]);
      k.add(new THREE.TorusGeometry(0.325, 0.075, 7, 22), "#e53935", HEAD, [0, HEAD_Y + 0.2, 0], [Math.PI / 2 - 0.08, 0, 0], [HS[0], HS[2], 1]);
      k.add(new THREE.TorusGeometry(0.39, 0.022, 4, 22), GOLD, HEAD, [0, HEAD_Y + 0.14, 0], [Math.PI / 2 - 0.04, 0, 0], [HS[0], HS[2], 1]);
      break;
    }
    case "mai-blossom": {
      // a sprig of hoa mai pinned above the left ear
      const at = onHead(new THREE.Vector3(0.78, 0.5, 0.2).normalize(), 0.04);
      k.add(new THREE.CylinderGeometry(0.014, 0.018, 0.26, 5), "#6b4a35", HEAD, at, [0.3, 0, -0.9]);
      k.add(ball(0.06, 6, 4), "#7cb342", HEAD, [at[0] - 0.05, at[1] - 0.08, at[2] + 0.08], [0, 0, 0.6], [1.4, 0.45, 0.8]);
      for (const [dx, dy, dz, r] of [[0.02, 0.06, 0.04, 0.075], [0.09, -0.04, 0.0, 0.065], [-0.04, -0.02, 0.1, 0.06]]) {
        const c: V3 = [at[0] + dx, at[1] + dy, at[2] + dz];
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          k.add(ball(r * 0.55, 6, 4), "#ffd23f", HEAD, [c[0] + 0.02, c[1] + Math.sin(a) * r * 0.7, c[2] + Math.cos(a) * r * 0.7]);
        }
        k.add(ball(r * 0.4, 6, 4), "#f08a24", HEAD, [c[0] + 0.05, c[1], c[2]]);
      }
      break;
    }
    case "grad-cap": {
      const ink = "#23233a";
      k.add(shell(HEAD_R + 0.05, Math.PI * 0.38, 0, 16, 7), ink, HEAD, [0, HEAD_Y + 0.02, 0], [0, 0, 0], [HS[0], HS[1] * 0.95, HS[2]]);
      k.add(new THREE.BoxGeometry(0.9, 0.045, 0.9), ink, HEAD, [0, HEAD_Y + 0.36, 0.01], [0.06, 0, 0]);
      k.add(ball(0.04, 6, 4), GOLD, HEAD, [0, HEAD_Y + 0.4, 0.01]);
      k.add(new THREE.BoxGeometry(0.4, 0.015, 0.02), GOLD, HEAD, [0.2, HEAD_Y + 0.4, 0.02], [0, -0.4, 0]);
      k.add(pill(0.022, 0.16, 5), GOLD, HEAD, [0.4, HEAD_Y + 0.26, 0.17]);
      k.add(ball(0.04, 6, 4), GOLD, HEAD, [0.4, HEAD_Y + 0.13, 0.17]);
      break;
    }
    case "pencil": {
      // tucked behind the right ear, pointing forward
      const x = -(HEAD_R * HS[0] + (look.hair === "curly" ? 0.1 : 0.07)), y = HEAD_Y + 0.07;
      k.add(new THREE.CylinderGeometry(0.042, 0.042, 0.46, 6), "#f6c22b", HEAD, [x, y, -0.02], [Math.PI / 2 - 0.25, 0, 0]);
      k.add(new THREE.CylinderGeometry(0.043, 0.043, 0.07, 6), "#f28da0", HEAD, [x, y + 0.06, -0.25], [Math.PI / 2 - 0.25, 0, 0]);
      k.add(new THREE.ConeGeometry(0.042, 0.1, 6), "#f0c9a0", HEAD, [x, y - 0.06, 0.255], [Math.PI / 2 - 0.25, 0, 0]);
      k.add(new THREE.ConeGeometry(0.016, 0.035, 5), "#3b3b48", HEAD, [x, y - 0.075, 0.31], [Math.PI / 2 - 0.25, 0, 0]);
      break;
    }
    case "rabbit-ears": {
      k.add(new THREE.TorusGeometry(0.4, 0.028, 5, 16, Math.PI), "#f2f0ea", HEAD, [0, HEAD_Y, 0], [0, 0, 0], [1.02, HS[1] * 1.02, 1]);
      for (const s of [-1, 1]) {
        k.add(ball(0.1, 10, 8), "#fdfbff", HEAD, [s * 0.17, HEAD_Y + 0.62, -0.02], [0, 0, s * -0.22], [0.75, 2.6, 0.45]);
        k.add(ball(0.06, 8, 6), "#f8b4c8", HEAD, [s * 0.17, HEAD_Y + 0.6, 0.02], [0, 0, s * -0.22], [0.7, 2.6, 0.3]);
      }
      break;
    }
    case "star-lantern": {
      // đèn ông sao on a bamboo stick, held up in the right hand
      const hand: V3 = [-0.21, 0.5, 0.05], dir = new THREE.Vector3(-0.55, 1, 0.45).normalize(), len = 0.7;
      k.aim(new THREE.CylinderGeometry(0.014, 0.014, len, 5).translate(0, len / 2, 0), "#c9b458", R_EL, hand, dir);
      const top: V3 = [hand[0] + dir.x * len, hand[1] + dir.y * len, hand[2] + dir.z * len];
      k.add(starShape(0.21, 0.09, 0.07), "#e5372b", R_EL, top, [0, -0.35, 0.15]);
      k.add(starShape(0.11, 0.05, 0.02), "#ffe9a8", R_EL, [top[0] - 0.012, top[1], top[2] + 0.035], [0, -0.35, 0.15]);
      for (const s of [-1, 1]) k.add(pill(0.012, 0.09, 4), "#f5b82e", R_EL, [top[0] + s * 0.12, top[1] - 0.2, top[2]]);
      break;
    }
    default:
      break;
  }
}

/** A five-pointed star facing +z, centred, `depth` thick. */
function starShape(outer: number, inner: number, depth: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? inner : outer;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -depth / 2);
}

/** Accessories that cover the crown, so the hair keeps under them. */
const HATS = new Set<string>(["cap", "beanie", "santa-hat", "tet-turban", "grad-cap"]);

/** The whole character in one geometry, in the rest pose (feet on y = 0, facing +z). */
function buildBody(look: AvatarLook) {
  const k = new Kit();
  const skin = look.skin, top = look.top, bottom = look.bottom;
  const light = new THREE.Color(bottom).getHSL({ h: 0, s: 0, l: 0 }).l > 0.6;
  const shoe = light ? "#5b4636" : "#f3efe6", sole = light ? "#3a2e26" : "#cfc6b6";
  const hatted = HATS.has(look.accessory);

  // head and face
  k.add(ball(HEAD_R, 16, 12), skin, HEAD, [0, HEAD_Y, 0], [0, 0, 0], HS);
  for (const s of [-1, 1]) {
    k.add(ball(0.055, 8, 6), mix(skin, "#b0705a", 0.12), HEAD, [s * 0.378, 1.24, 0], [0, 0, 0], [0.55, 1, 0.8]);
    k.add(ball(0.055, 8, 5), mix(skin, "#f2788a", 0.45), HEAD, [s * 0.2, 1.19, faceZ(0.2, 1.19, -0.012)], [0, s * 0.6, 0], [1, 0.55, 0.35]);
    k.add(pill(0.014, 0.06, 5), look.hairColor, HEAD, [s * EYE_X, 1.355, faceZ(EYE_X, 1.355, 0.002)], [-0.3, 0, Math.PI / 2 + s * 0.12]);
    // eyes ride their own bone so they can blink
    k.add(ball(1, 10, 8), "#2b2033", EYES, [s * EYE_X, EYE_Y, faceZ(EYE_X, EYE_Y, -0.01)], [0, s * 0.35, 0], [0.05, 0.066, 0.03]);
    k.add(ball(0.018, 6, 4), "#ffffff", EYES, [s * EYE_X + 0.016, EYE_Y + 0.024, faceZ(EYE_X, EYE_Y, 0.016)]);
  }
  k.add(ball(0.024, 6, 4), mix(skin, "#b0705a", 0.18), HEAD, [0, 1.215, faceZ(0, 1.215, 0)]);
  k.add(new THREE.TorusGeometry(0.038, 0.011, 4, 8, Math.PI), "#8c3f45", HEAD, [0, 1.165, faceZ(0, 1.165, -0.006)], [0.25, 0, Math.PI]);
  hair(k, look, hatted);
  accessory(k, look);

  const outfit = look.outfit;
  // limbs and torso are this much fuller than the bones were laid out for
  const f = 1.16;
  const longSleeve = outfit === "hoodie" || outfit === "jacket";
  const coat = outfit === "jacket" ? mix(top, "#1b1530", 0.28) : top;

  // torso, neck and collar
  k.add(new THREE.CylinderGeometry(0.06, 0.068, 0.1, 8), skin, SPINE, [0, 0.99, 0]);
  k.add(pill(0.16, 0.2, 12), coat, SPINE, [0, 0.76, 0], [0, 0, 0], [1.12 * f, 1, 0.8 * f]);
  k.add(new THREE.TorusGeometry(0.085, 0.028, 6, 14), mix(top, "#ffffff", 0.4), SPINE, [0, 0.975, 0.005], [Math.PI / 2 + 0.15, 0, 0], [1.15, 1, 1]);
  k.add(ball(0.175, 12, 8), bottom, HIPS, [0, 0.53, 0], [0, 0, 0], [f, 0.6, 0.78 * f]);

  // arms and legs
  for (const s of [-1, 1]) {
    const x = s * 0.225, side = s > 0;
    k.add(pill(0.062 * f, 0.12, 8), coat, side ? L_SH : R_SH, [x, 0.8, 0]);
    k.add(pill(0.047 * f, 0.1, 8), longSleeve ? coat : skin, side ? L_EL : R_EL, [x, 0.615, 0]);
    k.add(ball(0.058 * f, 8, 6), skin, side ? L_EL : R_EL, [x, 0.505, 0.005], [0, 0, 0], [0.9, 1.1, 0.95]);
    const lx = s * 0.1;
    k.add(pill(0.078 * f, 0.16, 10), bottom, side ? L_TH : R_TH, [lx, 0.4, 0]);
    k.add(pill(0.066 * f, 0.14, 10), bottom, side ? L_KN : R_KN, [lx, 0.19, 0]);
    k.add(ball(0.08 * f, 10, 6), shoe, side ? L_AN : R_AN, [lx, 0.07, 0.035], [0, 0, 0], [1, 0.8, 1.55]);
    k.add(ball(0.085 * f, 10, 4), sole, side ? L_AN : R_AN, [lx, 0.03, 0.035], [0, 0, 0], [1.02, 0.28, 1.55]);
  }

  {
    const trim = mix(top, "#ffffff", 0.45), dark = mix(top, "#1b1530", 0.35);
    const front = 0.128 * f + 0.012, wide = 0.168 * f;
    // every outfit: a hem, cuffs where the sleeve ends, trouser cuffs
    k.add(new THREE.TorusGeometry(wide, 0.022, 6, 16), outfit === "jacket" ? coat : trim, SPINE, [0, 0.635, 0], [Math.PI / 2, 0, 0], [1.12, 0.8, 1]);
    for (const s of [-1, 1]) {
      const side = s > 0, x = s * 0.225;
      k.add(new THREE.TorusGeometry(0.06 * f, 0.016, 5, 10), longSleeve ? dark : trim, longSleeve ? (side ? L_EL : R_EL) : side ? L_SH : R_SH, [x, longSleeve ? 0.555 : 0.715, 0], [Math.PI / 2, 0, 0]);
      k.add(new THREE.TorusGeometry(0.066 * f, 0.015, 5, 10), mix(bottom, "#ffffff", 0.3), side ? L_KN : R_KN, [s * 0.1, 0.125, 0], [Math.PI / 2, 0, 0]);
    }
    if (outfit === "tee") {
      k.add(new THREE.BoxGeometry(0.09, 0.075, 0.02), trim, SPINE, [0.075, 0.8, front], [0.08, 0.1, 0]);
    } else if (outfit === "hoodie") {
      k.add(ball(0.15, 10, 6), dark, SPINE, [0, 0.95, -0.12], [0.5, 0, 0], [1.1, 0.62, 0.8]);
      k.add(new THREE.BoxGeometry(0.2, 0.085, 0.03), dark, SPINE, [0, 0.7, front - 0.004], [0.1, 0, 0]);
      for (const s of [-1, 1]) k.add(pill(0.009, 0.07, 4), "#ffffff", SPINE, [s * 0.04, 0.87, front], [0.12, 0, s * 0.08]);
    } else if (outfit === "jacket") {
      k.add(new THREE.BoxGeometry(0.085, 0.3, 0.03), mix(top, "#ffffff", 0.75), SPINE, [0, 0.79, front - 0.008], [0.05, 0, 0]);
      for (const s of [-1, 1]) {
        k.add(new THREE.BoxGeometry(0.07, 0.11, 0.02), mix(coat, "#ffffff", 0.2), SPINE, [s * 0.062, 0.9, front + 0.004], [0.1, 0, s * -0.5]);
        k.add(new THREE.BoxGeometry(0.075, 0.02, 0.02), mix(coat, "#000000", 0.25), SPINE, [s * 0.105, 0.72, front + 0.002], [0.05, 0, 0]);
      }
    } else if (outfit === "stripes") {
      for (const y of [0.7, 0.78, 0.86]) k.add(new THREE.TorusGeometry(wide + 0.004, 0.017, 5, 16), "#ffffff", SPINE, [0, y, 0], [Math.PI / 2, 0, 0], [1.12, 0.8, 1]);
    } else {
      // overalls: a bib in the trouser colour, two straps and their buttons
      k.add(new THREE.BoxGeometry(0.19, 0.17, 0.03), bottom, SPINE, [0, 0.74, front - 0.004], [0.06, 0, 0]);
      k.add(new THREE.BoxGeometry(0.09, 0.05, 0.02), mix(bottom, "#ffffff", 0.18), SPINE, [0, 0.73, front + 0.012], [0.06, 0, 0]);
      for (const s of [-1, 1]) {
        k.add(new THREE.BoxGeometry(0.04, 0.3, 0.215 * f), bottom, SPINE, [s * 0.1, 0.83, 0], [0, 0, s * 0.06]);
        k.add(ball(0.018, 6, 4), "#f6c343", SPINE, [s * 0.085, 0.81, front + 0.014]);
      }
    }
    // a shine on the hair
    for (const s of [-1, 1]) k.add(ball(0.03, 6, 4), "#ffffff", HEAD, [s * 0.13, 1.6, faceZ(0.13, 1.6, 0.03)], [0, 0, s * 0.5], [1.6, 0.5, 0.5]);
  }

  const geo = mergeGeometries(k.parts)!;
  for (const p of k.parts) p.dispose();
  geo.computeBoundingBox();
  return geo;
}

const bodies = new Map<string, THREE.BufferGeometry>();
const skinMaterials = new WeakMap<CampusTheme, THREE.Material>();

function bodyFor(look: AvatarLook) {
  const key = `${look.skin}|${look.hair}|${look.hairColor}|${look.top}|${look.bottom}|${look.accessory}|${look.outfit}`;
  let g = bodies.get(key);
  if (!g) bodies.set(key, (g = buildBody(look)));
  return g;
}

/** One vertex-coloured material per theme for every character, so 40 people share a single program. */
function materialFor(theme: CampusTheme) {
  let m = skinMaterials.get(theme);
  if (!m) {
    m = theme.material("#ffffff").clone();
    (m as THREE.MeshLambertMaterial).vertexColors = true;
    skinMaterials.set(theme, m);
  }
  return m;
}

// ---- motion helpers -------------------------------------------------------------------------------------------------


function blend(out: Float32Array, a: Float32Array, b: Float32Array, t: number) {
  for (let i = 0; i < CHANNELS; i++) out[i] = a[i] + (b[i] - a[i]) * t;
}

/** How far below the hip each foot reaches; the lower one carries the body, so feet stay on the ground. */
const reach = (thigh: number, knee: number) => THIGH * Math.cos(thigh) + SHIN * Math.cos(thigh + knee);

const REDUCED = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** A chibi person: rigged body with walk, run, idle, sit, raised-hand and hop motions, plus name tag, chat bubble and emote. */
export class Avatar {
  readonly root = new THREE.Group();
  readonly name: string;
  readonly look: AvatarLook;
  private readonly bones: THREE.Bone[] = [];
  private readonly skeleton: THREE.Skeleton;
  private readonly tag: THREE.Sprite;
  private readonly talk = bubble();
  private readonly emoji = emojiSprite();
  private readonly top: number;
  private readonly iso: boolean;
  private readonly idle = new Float32Array(CHANNELS);
  private readonly walk = new Float32Array(CHANNELS);
  private readonly seat = new Float32Array(CHANNELS);
  private readonly pose = new Float32Array(CHANNELS);
  private speed = 0;
  private vel = 0;
  private lean = 0;
  private phase = 0;
  private clock = Math.random() * 100;
  private wSit = 0;
  private wHand = 0;
  private blinkIn = rand(1, 4);
  private blinkT = -1;
  private lookIn = rand(2, 6);
  private lookAt = { yaw: 0, pitch: 0 };
  private lookNow = { yaw: 0, pitch: 0 };
  private bubbleLeft = 0;
  private emoteLeft = 0;
  private said = "";
  private shown = "";
  private jump = 0;
  private sitting = false;
  private lift = 0;
  /** The status line under the name, drawn only while the viewer is near; null without a status. */
  private statusLine: THREE.Sprite | null = null;
  private statusText = "";
  /** The microphone badge over the name and the ring at the feet while speaking; made on first use. */
  private mic: ReturnType<typeof micBadge> | null = null;
  private micState: MicBadgeState | "off" = "off";
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | null = null;
  hand = false;

  constructor(theme: CampusTheme, name: string, look: AvatarLook) {
    this.name = name;
    this.look = look;
    this.iso = theme.id === "iso";
    const geo = bodyFor(look);
    const body = new THREE.SkinnedMesh(geo, materialFor(theme));
    body.castShadow = true;
    // the bind-pose bounds would miss a raised arm or a hop; a fixed sphere is cheaper than recomputing
    body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35);

    for (const [parent, x, y, z] of BONES) {
      const b = new THREE.Bone();
      if (parent < 0) {
        b.position.set(x, y, z);
        body.add(b);
      } else {
        const p = BONES[parent];
        b.position.set(x - p[1], y - p[2], z - p[3]);
        this.bones[parent].add(b);
      }
      this.bones.push(b);
    }
    body.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);
    body.bind(this.skeleton);
    this.root.add(body);

    const top = geo.boundingBox!.max.y;
    this.top = top;
    this.tag = nameTag(name, look.top);
    // an orthographic camera shows a wide area, so labels need to be larger to stay readable
    const label = this.iso ? 1.8 : 1;
    this.tag.scale.multiplyScalar(label);
    this.talk.sprite.scale.multiplyScalar(label);
    this.emoji.sprite.scale.multiplyScalar(label);
    this.tag.position.y = top + 0.4;
    this.root.add(this.tag);
    this.talk.sprite.position.y = top + 1.3;
    this.talk.sprite.visible = false;
    this.root.add(this.talk.sprite);
    this.emoji.sprite.position.y = top + 0.85;
    this.emoji.sprite.visible = false;
    this.root.add(this.emoji.sprite);
    this.animate(0);
  }

  get position() {
    return this.root.position;
  }

  /** Walks toward `dir` (world x/z, not normalised) at `speed` m/s; turns smoothly to face it. */
  face(dx: number, dz: number, dt: number) {
    if (dx * dx + dz * dz < 1e-6) return;
    const want = Math.atan2(dx, dz);
    let d = want - this.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.root.rotation.y += d * Math.min(1, dt * 12);
  }

  setSpeed(speed: number) {
    this.speed = speed;
    if (speed > 0.1) this.sitting = false;
  }

  sit(on: boolean) {
    this.sitting = on;
  }

  get isSitting() {
    return this.sitting;
  }

  get moving() {
    return this.speed > 0.1;
  }

  /** The bubble and the emote while they live, with their age in seconds, for the 2D view to draw. */
  get speech() {
    return {
      bubble: this.bubbleLeft > 0 ? { text: this.said, age: BUBBLE_LIFE - this.bubbleLeft } : null,
      // a raised hand is drawn as the hand itself, not as a lasting emote
      emote: this.emoteLeft > 0 && Number.isFinite(this.emoteLeft) ? { emoji: this.shown, age: EMOTE_LIFE - this.emoteLeft } : null,
    };
  }

  say(text: string) {
    this.said = text;
    this.talk.set(text);
    this.talk.sprite.visible = true;
    this.bubbleLeft = BUBBLE_LIFE;
  }

  emote(emoji: string) {
    this.shown = emoji;
    this.emoji.set(emoji);
    this.emoji.sprite.visible = true;
    this.emoteLeft = EMOTE_LIFE;
    this.jump = HOP_LIFE;
  }

  raiseHand(on: boolean) {
    this.hand = on;
    if (on) {
      this.emoji.set("✋");
      this.emoji.sprite.visible = true;
      this.emoteLeft = Infinity;
    } else {
      this.emoteLeft = 0;
    }
  }

  /** `distance` to the viewer decides what the viewer can read: names near, chat nearer (proximity chat). */
  update(dt: number, distance: number, fromCamera = Infinity) {
    this.animate(Math.min(dt, 0.1));
    // a sprite right in front of a perspective camera would fill the screen
    const close = !this.iso && fromCamera < 5.5;
    const lift = this.lift;

    if (this.bubbleLeft > 0) this.bubbleLeft -= dt;
    this.talk.sprite.visible = this.bubbleLeft > 0 && distance < 14 && !close;
    this.talk.sprite.position.y = this.top + 1.3 + lift;
    if (this.emoteLeft > 0) {
      this.emoteLeft -= dt;
      const t = Number.isFinite(this.emoteLeft) ? 1 - this.emoteLeft / EMOTE_LIFE : 0;
      this.emoji.sprite.position.y = this.top + 0.85 + t * 0.6 + lift;
    }
    this.emoji.sprite.visible = this.emoteLeft > 0 && distance < 24 && !close;
    // the status shows within a few steps only; the name moves up to make room for it
    const k = this.iso ? 1.8 : 1;
    const status = !!this.statusLine && distance < 8 && !close;
    if (this.statusLine) {
      this.statusLine.visible = status;
      this.statusLine.position.y = this.top + 0.25 * k + lift;
    }
    this.tag.visible = distance < 20 && !close;
    this.tag.position.y = this.top + (status ? 0.67 * k : 0.4) + lift;
    if (this.mic) {
      this.mic.sprite.visible = this.tag.visible && this.micState !== "off";
      this.mic.sprite.position.y = this.tag.position.y + 0.42 * k;
    }
    if (this.ring) {
      const on = this.micState === "speaking";
      this.ring.visible = on;
      // reduced motion keeps the ring still
      if (on && !REDUCED) {
        const p = 0.5 + 0.5 * Math.sin(this.clock * 7);
        this.ring.scale.setScalar(1 + 0.18 * p);
        this.ring.material.opacity = 0.35 + 0.4 * (1 - p);
      }
    }
  }

  /** Shows the person's microphone: nothing when off, a badge when on or muted by the host, and a ring while speaking. */
  setVoice(mic: "off" | "on" | "muted", speaking: boolean) {
    const next = mic === "muted" ? "muted" : mic === "on" ? (speaking ? "speaking" : "on") : "off";
    if (next === this.micState) return;
    this.micState = next;
    if (next === "off") return;
    if (!this.mic) {
      this.mic = micBadge();
      if (this.iso) this.mic.sprite.scale.multiplyScalar(1.8);
      this.mic.sprite.visible = false;
      this.root.add(this.mic.sprite);
    }
    this.mic.set(next);
    if (next === "speaking" && !this.ring) {
      this.ring = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.62, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: "#22c55e", transparent: true, opacity: 0.6, depthWrite: false }),
      );
      this.ring.position.y = 0.03;
      this.root.add(this.ring);
    }
  }

  /** Sets the status line under the name; "" removes it. Redrawn only when it changes. */
  setStatus(text: string) {
    if (text === this.statusText) return;
    this.statusText = text;
    if (this.statusLine) {
      this.root.remove(this.statusLine);
      this.statusLine.material.map?.dispose();
      this.statusLine.material.dispose();
      this.statusLine = null;
    }
    if (!text) return;
    this.statusLine = statusTag(text);
    if (this.iso) this.statusLine.scale.multiplyScalar(1.8);
    this.statusLine.visible = false;
    this.root.add(this.statusLine);
  }

  dispose() {
    // the body geometry and material are shared between characters and stay cached
    this.skeleton.dispose();
    this.ring?.geometry.dispose();
    this.ring?.material.dispose();
    this.root.traverse((o) => {
      if (o instanceof THREE.Sprite) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }

  // ---- motion ---------------------------------------------------------------------------------------------------

  private animate(dt: number) {
    const k = (rate: number) => 1 - Math.exp(-rate * dt);
    this.clock += dt;
    const t = this.clock;

    // ground speed, eased, and a lean into speeding up or slowing down
    const prev = this.vel;
    this.vel += ((this.sitting ? 0 : this.speed) - this.vel) * k(9);
    const accel = dt > 0 ? (this.vel - prev) / dt : 0;
    this.lean += (clamp(accel * 0.012, -0.22, 0.22) - this.lean) * k(5);
    const move = smooth(0.05, 1.1, this.vel);
    const run = smooth(2.6, 4.6, this.vel);
    // one cycle (two steps) covers `stride` metres, so the feet keep pace with the ground
    const stride = lerp(0.85, 1.8, run);
    this.phase = (this.phase + (Math.PI * 2 * this.vel * dt) / stride) % (Math.PI * 2);
    this.wSit += ((this.sitting ? 1 : 0) - this.wSit) * k(6);
    this.wHand += ((this.hand ? 1 : 0) - this.wHand) * k(7);
    this.lookAround(dt, move);
    this.blinkTick(dt);

    this.idlePose(t);
    this.walkPose(run);
    this.sitPose(t);
    const p = this.pose;
    blend(p, this.idle, this.walk, move);
    const stand = HIP_Y - (THIGH + SHIN - Math.max(reach(p[LTX], p[LKX]), reach(p[RTX], p[RKX])));
    const flight = run * move * 0.07 * Math.sin(this.phase) ** 2;
    blend(p, p, this.seat, this.wSit);
    let hipsY = lerp(stand + flight, SIT_Y, this.wSit);

    // raised hand: the body leans away so the short arm clears the big head, the forearm waves gently
    const h = this.wHand;
    if (h > 0.001) {
      const wave = Math.sin(t * 5.5) * (0.22 + 0.13 * Math.sin(t * 0.9));
      p[RSX] = lerp(p[RSX], 0, h);
      p[RSZ] = lerp(p[RSZ], -2.5, h);
      p[REX] = lerp(p[REX], 0, h);
      p[REZ] = lerp(p[REZ], -0.45 + wave, h);
      p[SZ] = lerp(p[SZ], p[SZ] - 0.16, h);
      p[NZ] = lerp(p[NZ], p[NZ] - 0.1, h);
    }

    // hop: crouch, spring up with both arms in the air, land soft
    let hop = 0;
    if (this.jump > 0) {
      this.jump = Math.max(0, this.jump - dt);
      const u = 1 - this.jump / HOP_LIFE;
      const crouch = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) : u > 0.8 ? Math.sin(((u - 0.8) / 0.2) * Math.PI) : 0;
      const air = u > 0.22 && u < 0.8 ? Math.sin(((u - 0.22) / 0.58) * Math.PI) : 0;
      const arms = Math.sin(Math.min(1, u / 0.3) * Math.PI * 0.5) * (1 - smooth(0.75, 1, u));
      const stood = 1 - this.wSit;
      hop = (air * 0.34 - crouch * 0.07) * stood + air * 0.05 * this.wSit;
      for (const [th, kn, an] of [[LTX, LKX, LAX], [RTX, RKX, RAX]]) {
        p[th] -= crouch * 0.45 * stood - air * 0.15 * stood;
        p[kn] += crouch * 0.85 * stood + air * 0.4 * stood;
        p[an] -= crouch * 0.4 * stood;
      }
      p[LSZ] = lerp(p[LSZ], 2.5, arms);
      p[RSZ] = lerp(p[RSZ], -2.5, arms);
      p[LSX] = lerp(p[LSX], -0.2, arms);
      p[RSX] = lerp(p[RSX], -0.2, arms);
      p[LEX] = lerp(p[LEX], -0.2, arms);
      p[REX] = lerp(p[REX], -0.2, arms);
      p[NX] -= air * 0.12;
    }
    hipsY += hop;
    this.lift = (SIT_Y - HIP_Y) * this.wSit + Math.max(0, hop);

    const b = this.bones;
    b[HIPS].position.set(p[HX], hipsY, p[HZ]);
    b[HIPS].rotation.set(0, p[HRY], p[HRZ]);
    const breath = 1 + Math.sin(t * 2.1) * 0.014 * (1 - move);
    b[SPINE].rotation.set(p[SX] + this.lean, p[SY], p[SZ]);
    b[SPINE].scale.set(2 - breath, breath, 2 - breath);
    b[HEAD].rotation.set(p[NX] - this.lean * 0.6, p[NY], p[NZ]);
    b[HEAD].scale.set(1 / (2 - breath), 1 / breath, 1 / (2 - breath));
    b[EYES].scale.y = this.blinkT >= 0 ? 1 - Math.sin((this.blinkT / 0.14) * Math.PI) * 0.92 : 1;
    b[L_SH].rotation.set(p[LSX], 0, p[LSZ]);
    b[L_EL].rotation.set(p[LEX], 0, p[LEZ]);
    b[R_SH].rotation.set(p[RSX], 0, p[RSZ]);
    b[R_EL].rotation.set(p[REX], 0, p[REZ]);
    b[L_TH].rotation.set(p[LTX], 0, p[LTZ]);
    b[L_KN].rotation.x = p[LKX];
    b[L_AN].rotation.x = p[LAX];
    b[R_TH].rotation.set(p[RTX], 0, p[RTZ]);
    b[R_KN].rotation.x = p[RKX];
    b[R_AN].rotation.x = p[RAX];
  }

  /** Standing: breathing, a slow weight shift from foot to foot, relaxed arms, the head looking around. */
  private idlePose(t: number) {
    const p = this.idle;
    const shift = Math.sin(t * 0.55);
    const breathe = Math.sin(t * 2.1);
    p[HX] = shift * 0.018;
    p[HZ] = 0;
    p[HRY] = shift * 0.04;
    p[HRZ] = shift * 0.035;
    p[SX] = 0.02 + breathe * 0.012;
    p[SY] = -shift * 0.03;
    p[SZ] = -shift * 0.03;
    p[NX] = this.lookNow.pitch;
    p[NY] = this.lookNow.yaw;
    p[NZ] = Math.sin(t * 0.4) * 0.04;
    p[LSX] = 0.02;
    p[LSZ] = 0.12 + breathe * 0.015;
    p[LEX] = -0.18;
    p[LEZ] = 0;
    p[RSX] = 0.02;
    p[RSZ] = -0.12 - breathe * 0.015;
    p[REX] = -0.18;
    p[REZ] = 0;
    // the free leg (the one not carrying the weight) relaxes at the knee
    const freeL = Math.max(0, -shift), freeR = Math.max(0, shift);
    p[LTX] = -0.05 * freeL;
    p[LTZ] = -p[HRZ];
    p[LKX] = 0.04 + 0.16 * freeL;
    p[RTX] = -0.05 * freeR;
    p[RTZ] = -p[HRZ];
    p[RKX] = 0.04 + 0.16 * freeR;
    p[LAX] = -(p[LTX] + p[LKX]);
    p[RAX] = -(p[RTX] + p[RKX]);
  }

  /** Walking blending into running: legs stride with the phase, arms swing opposite, the torso counter-twists. */
  private walkPose(run: number) {
    const p = this.walk;
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    const amp = lerp(0.5, 0.8, run);
    const swingL = Math.max(0, c), swingR = Math.max(0, -c);
    const kneeBase = lerp(0.1, 0.32, run), kneeLift = lerp(0.95, 1.7, run);
    p[LTX] = -amp * s;
    p[RTX] = amp * s;
    p[LKX] = kneeBase + kneeLift * swingL * swingL;
    p[RKX] = kneeBase + kneeLift * swingR * swingR;
    // the stance foot stays flat; the swing foot lifts its heel then reaches with the toe up
    p[LAX] = -(p[LTX] + p[LKX]) + 0.35 * swingL - 0.15 * Math.max(0, s);
    p[RAX] = -(p[RTX] + p[RKX]) + 0.35 * swingR - 0.15 * Math.max(0, -s);
    p[HX] = -c * 0.022;
    p[HZ] = 0;
    p[HRY] = -s * 0.09;
    p[HRZ] = s * 0.03;
    p[LTZ] = -p[HRZ];
    p[RTZ] = -p[HRZ];
    p[SX] = lerp(0.06, 0.24, run);
    p[SY] = s * lerp(0.13, 0.18, run);
    p[SZ] = -p[HRZ] * 0.6;
    // the head steadies itself against the swaying body
    p[NX] = -p[SX] * 0.5 + Math.abs(c) * 0.02;
    p[NY] = -(p[SY] + p[HRY]) * 0.85;
    p[NZ] = 0;
    const arm = lerp(0.5, 0.95, run), elbow = lerp(-0.25, -1.35, run);
    p[LSX] = arm * s;
    p[RSX] = -arm * s;
    p[LSZ] = lerp(0.12, 0.2, run);
    p[RSZ] = -p[LSZ];
    p[LEX] = elbow - 0.25 * Math.max(0, -s);
    p[REX] = elbow - 0.25 * Math.max(0, s);
    p[LEZ] = 0;
    p[REZ] = 0;
  }

  /** Seated: hips on the seat, thighs forward, knees bent, hands resting on the lap. */
  private sitPose(t: number) {
    const p = this.seat;
    const breathe = Math.sin(t * 2.1);
    p[HX] = 0;
    p[HZ] = -0.05;
    p[HRY] = 0;
    p[HRZ] = 0;
    p[SX] = 0.06 + breathe * 0.012;
    p[SY] = 0;
    p[SZ] = 0;
    p[NX] = this.lookNow.pitch + 0.04;
    p[NY] = this.lookNow.yaw;
    p[NZ] = Math.sin(t * 0.4) * 0.04;
    p[LTX] = -1.5;
    p[RTX] = -1.5;
    p[LTZ] = 0.04;
    p[RTZ] = -0.04;
    p[LKX] = 1.38;
    p[RKX] = 1.38;
    p[LAX] = -(p[LTX] + p[LKX]) + 0.2;
    p[RAX] = -(p[RTX] + p[RKX]) + 0.2;
    p[LSX] = -0.28;
    p[RSX] = -0.28;
    p[LSZ] = -0.06;
    p[RSZ] = 0.06;
    p[LEX] = -0.95;
    p[REX] = -0.95;
    p[LEZ] = 0;
    p[REZ] = 0;
  }

  private lookAround(dt: number, move: number) {
    this.lookIn -= dt;
    if (this.lookIn <= 0) {
      const away = this.lookAt.yaw === 0 && Math.random() < 0.8;
      this.lookAt.yaw = away ? rand(-0.6, 0.6) : 0;
      this.lookAt.pitch = away ? rand(-0.12, 0.1) : 0;
      this.lookIn = away ? rand(1.2, 2.8) : rand(3, 7);
    }
    const still = 1 - move;
    const k = 1 - Math.exp(-4 * dt);
    this.lookNow.yaw += (this.lookAt.yaw * still - this.lookNow.yaw) * k;
    this.lookNow.pitch += (this.lookAt.pitch * still - this.lookNow.pitch) * k;
  }

  private blinkTick(dt: number) {
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      if (this.blinkT >= 0.14) this.blinkT = -1;
      return;
    }
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkT = 0;
      // now and then a quick double blink
      this.blinkIn = Math.random() < 0.15 ? 0.18 : rand(2, 5.5);
    }
  }
}
