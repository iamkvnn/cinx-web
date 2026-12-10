import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Pose } from "./poses";

/**
 * The learner on the painted hill, the scene's focal point: a skinned figure built in Blender
 * (tools/landing-3d/learner.py), sitting with their back to the trunk, turned three-quarters towards the headline:
 * reading an open book on their knees in the morning and by a lantern at night, resting in the shade at noon, flying a
 * kite through the afternoon, lit with the hill's own colours. They flatten the grass they sit in, cast a shadow away
 * from the sun, sit in the crown's dappled shade, catch the sun on their edges, turn their head to the pointer and wave
 * when pressed; the painterly filter brushes them like the hill. Around them: leaves that fall from the crown and ride
 * the wind, a kite on a verlet string with a fluttering tail, a lantern whose light falls on the grass, the bark and the
 * learner.
 */

export interface FolkFrame {
  time: number;
  dt: number;
  pose: Pose;
  /** where the pointer meets the hill, or null */
  target: THREE.Vector3 | null;
  gust: number;
  night: number;
  /** the wind's strength at a point, 0…~1.6, as the grass feels it */
  wind: (x: number, z: number) => number;
}

interface FolkOptions {
  scene: THREE.Scene;
  uniforms: Record<string, { value: unknown }>;
  glsl: string;
  hillAt: (x: number, z: number) => number;
  tree: THREE.Vector3;
  crown: THREE.Group;
  leafCentres: THREE.Vector3[];
  /** writes the middle of the crown's shadow on the ground (x, z) into out */
  shade: (out: THREE.Vector2) => THREE.Vector2;
}

// the learner against the world: seated, about a sixth of the tree's height
const SIZE = 2.15;
const SCALE = 1.2;
// their place: against the trunk on its left, facing three-quarters towards the headline, the back to the bark
const BACK = new THREE.Vector2(-0.66, 0.75).normalize();
const SEAT_R = 1.1;
const WIND_DIR = new THREE.Vector2(1, 0.3).normalize();
const BOOK_TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.85, 0, 0));

// the order bones are aimed in, parents first (names as three.js sanitises them from the GLB)
const BONES = ["hips", "spine", "chest", "neck", "head", "upper_armL", "forearmL", "handL", "upper_armR", "forearmR", "handR",
  "thighL", "shinL", "footL", "thighR", "shinR", "footR"] as const;
type BoneName = (typeof BONES)[number];
type Aim = Partial<Record<BoneName, [number, number, number]>>;

/** Where each bone points for a pose, in the body's own frame: front +z, up +y, the learner's left +x. */
function aimFor(pose: Pose, time: number): { aim: Aim; hips: number; look: [number, number] } {
  const breathe = Math.sin(time * 1.6) * 0.03;
  const down: [number, number, number] = [0, -1, 0];
  // knees up, the back against the bark
  const knees: Aim = {
    thighL: [0.14, 0.5, 0.86], shinL: [0.02, -0.82, 0.57], footL: [0, -0.2, 1],
    thighR: [-0.14, 0.5, 0.86], shinR: [-0.02, -0.82, 0.57], footR: [0, -0.2, 1],
  };
  switch (pose) {
    case "read":
      // knees loosely bent, the book open on them, the head bowed over it
      return {
        hips: 0.1, look: [0.5, 0.08],
        aim: {
          thighL: [0.13, 0.52, 0.84], shinL: [0.0, -0.78, 0.62], footL: [0, -0.15, 1],
          thighR: [-0.1, 0.46, 0.88], shinR: [0.02, -0.74, 0.67], footR: [0, -0.15, 1],
          hips: [0, 1, -0.25], spine: [0, 1, -0.06 + breathe], chest: [0, 1, 0.12], neck: [0, 1, 0.35],
          upper_armL: [0.22, -0.8, 0.56], forearmL: [-0.3, -0.12, 0.95], upper_armR: [-0.22, -0.8, 0.56], forearmR: [0.3, -0.12, 0.95],
        },
      };
    case "lie":
      return {
        hips: 0.09, look: [0, 0],
        aim: {
          hips: [0, 1, 0], spine: [0, 1, breathe], chest: [0, 1, 0], neck: [0, 1, -0.1],
          thighL: [0.1, -0.55, 0.83], shinL: [0, -0.85, -0.5], footL: [0, -0.4, 0.9],
          thighR: [-0.08, -1, 0.05], shinR: down, footR: [0, 0, 1],
          upper_armL: [0.45, 0.85, -0.25], forearmL: [-0.85, 0.3, -0.25], upper_armR: [-0.45, 0.85, -0.25], forearmR: [0.85, 0.3, -0.25],
        },
      };
    case "kite":
      return {
        hips: 0.1, look: [-0.45, 0.25],
        aim: {
          ...knees,
          hips: [0, 1, -0.2], spine: [0, 1, -0.05], chest: [0, 1, -0.05], neck: [0, 1, -0.1],
          upper_armR: [-0.35, 0.8, 0.45 + Math.sin(time * 1.4) * 0.08], forearmR: [-0.3, 0.9, 0.35],
          upper_armL: [0.3, -0.6, 0.45], forearmL: [-0.1, -0.3, 0.95],
        },
      };
  }
}

export function createFolk({ scene, uniforms: U, glsl, hillAt, tree, crown, leafCentres, shade }: FolkOptions) {
  const disposables: { dispose(): void }[] = [];
  const lantern = new THREE.Vector4(0, -99, 0, 0);
  // the learner as a shadow caster on the ground: base x, z, height, width (radius 0: none)
  const caster = new THREE.Vector4(0, -999, 0, 0);
  // the body's footprint in the grass: up to three discs (x, z, radius, strength)
  const bodies = [new THREE.Vector4(0, -999, 1, 0), new THREE.Vector4(0, -999, 1, 0), new THREE.Vector4(0, -999, 1, 0)];

  // --- props: the scene's ramp on a flat colour, written with alpha 0 so the painterly filter brushes them finely --
  const toon = (hex: string, onFigure = true) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uBase: { value: new THREE.Color(hex) }, uLantern: { value: lantern } },
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vW;
        void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vN = normalize( mat3( modelMatrix ) * normal ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        ${glsl}
        uniform vec3 uBase; uniform vec4 uLantern;
        varying vec3 vN; varying vec3 vW;
        void main() {
          vec3 n = normalize( vN );
          float lit = dot( n, uSunDir ) + 0.1;
          vec3 col = ramp( uBase * mix( vec3( 0.5, 0.52, 0.7 ), uShade, 0.35 ), uBase * 0.88, uBase * mix( vec3( 1.06 ), uLit, 0.25 ), lit );
          col += uLit * pow( 1.0 - abs( dot( n, normalize( cameraPosition - vW ) ) ), 3.0 ) * 0.18;
          col *= mix( 1.0, 0.4, uNight );
          float lamp = uLantern.w * smoothstep( 4.0, 0.0, length( vW - uLantern.xyz ) ) * max( dot( n, normalize( uLantern.xyz - vW ) ), 0.0 );
          col += vec3( 1.0, 0.72, 0.36 ) * lamp * 0.9 * uBase;
          gl_FragColor = vec4( haze( col, length( vW - cameraPosition ) ), ${onFigure ? "0.0" : "1.0"} );
          #include <colorspace_fragment>
        }`,
    });
    disposables.push(m);
    return m;
  };
  // the book's cover: the brand's purple, muted to sit in the painting
  const M = { book: toon("#5f5096"), page: toon("#efe6d2"), dark: toon("#3a2c22") };
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    disposables.push(geo);
    return m;
  };

  // the learner lit like the hill: warm light from its sun and a rim of it on the edges that face it, cool shade from
  // its sky, the grass's green bounced up from below, the cloud shadows drifting over, darker where they meet the
  // ground, the same haze; alpha 0 marks them for their own brush (paint-pass.ts)
  const figure = (old: THREE.MeshStandardMaterial) => {
    const m = new THREE.MeshLambertMaterial({ color: old.color, map: old.map ?? null });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, { uLantern: { value: lantern } });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vW, vNw;")
        .replace("#include <project_vertex>", "vW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\n\tvNw = normalize( mat3( modelMatrix ) * objectNormal );\n\t#include <project_vertex>");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\n${glsl}\nuniform vec4 uLantern; varying vec3 vW, vNw;`)
        .replace("#include <opaque_fragment>", /* glsl */ `
          vec3 base = diffuseColor.rgb, n = normalize( vNw ), toEye = normalize( cameraPosition - vW );
          float ndl = dot( n, uSunDir );
          // the shade deeper and richer in hue rather than greyer, tinted by the sky; the light wraps well round
          vec3 shade = pow( base, vec3( 1.3 ) ) * mix( vec3( 0.72, 0.68, 0.86 ), uShade * 1.4, 0.3 );
          // the light's edge broken like a brush's, and streaks round the body that the brush pulls into strokes
          vec3 col = ramp( shade, base * mix( vec3( 0.92 ), uShade, 0.1 ), base * mix( vec3( 1.04 ), uLit, 0.35 ),
            ndl * 0.8 + 0.35 - cloudShade( vW.xz ) * 1.2 + ( vnoise( vW.xy * 3.0 + vW.z * 2.0 ) - 0.5 ) * 0.4 );
          col *= 0.86 + 0.28 * vnoise( vec2( dot( vW.xz, vec2( 0.8, 0.6 ) ) * 1.5, vW.y * 6.0 ) );
          col += base * uGrassD * max( - n.y, 0.0 ) * 0.22;
          col += mix( uRim, uLit, 0.5 ) * pow( 1.0 - max( dot( n, toEye ), 0.0 ), 2.5 ) * smoothstep( -0.1, 0.5, ndl ) * 0.6 * ( 1.0 - uNight );
          col *= mix( 0.78, 1.0, smoothstep( 0.02, 0.5, vW.y - hillAt( vW.xz ) ) ) * mix( 1.0, 0.4, uNight );
          // the crown's shade, broken by sun through the leaves in patches
          col *= 1.0 - crownShade( vW.xz ) * ( 0.25 + 0.25 * smoothstep( 0.35, 0.65, vnoise( vW.xy * 2.2 + vW.z * 1.7 + uTime * 0.15 ) ) ) * uShadowK;
          float lamp = uLantern.w * smoothstep( 6.0, 0.0, length( vW - uLantern.xyz ) ) * max( dot( n, normalize( uLantern.xyz - vW ) ), 0.0 );
          col += vec3( 1.0, 0.72, 0.36 ) * lamp * 0.9 * base;
          gl_FragColor = vec4( haze( col, length( vW - cameraPosition ) ), 0.0 );`);
    };
    disposables.push(m);
    return m;
  };

  // --- the learner: the Blender figure, its hips at the root ------------------------------------------------------
  const root = new THREE.Group();
  root.scale.setScalar(SIZE);
  scene.add(root);
  interface Rig { bone: Record<BoneName, THREE.Bone>; restQ: Record<BoneName, THREE.Quaternion>; restDir: Record<BoneName, THREE.Vector3>; base: THREE.Quaternion }
  let rig: Rig | null = null, disposed = false;
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/landing/models/learner.glb").then((gltf) => {
    if (disposed) return;
    const model = gltf.scene;
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = figure(m.material as THREE.MeshStandardMaterial);
      disposables.push(m.geometry);
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
    });
    const bone = Object.fromEntries(BONES.map((n) => [n, model.getObjectByName(n) as THREE.Bone])) as Record<BoneName, THREE.Bone>;
    if (BONES.some((n) => !bone[n])) return;
    model.updateMatrixWorld(true);
    model.position.sub(bone.hips.getWorldPosition(new THREE.Vector3()));
    // each bone's rest turn, and which way it points in its own frame: towards its child, or along its parent
    const restQ = Object.fromEntries(BONES.map((n) => [n, bone[n].quaternion.clone()])) as Record<BoneName, THREE.Quaternion>;
    const restDir = {} as Record<BoneName, THREE.Vector3>;
    for (const n of BONES) {
      const child = bone[n].children.find((c) => (c as THREE.Bone).isBone);
      if (child) restDir[n] = child.position.clone().normalize();
      else {
        const p = bone[n].parent as THREE.Bone;
        const pn = BONES.find((b) => bone[b] === p);
        restDir[n] = pn ? restDir[pn].clone().applyQuaternion(restQ[n].clone().invert()) : new THREE.Vector3(0, 1, 0);
      }
    }
    const base = bone.hips.parent!.getWorldQuaternion(new THREE.Quaternion());
    root.add(model);
    rig = { bone, restQ, restDir, base };
  }).catch(() => undefined);

  // props held or set down, at the learner's size; the book lies open, its two halves in a shallow V
  const book = new THREE.Group();
  for (const side of [-1, 1]) {
    const half = new THREE.Group();
    half.rotation.z = -side * 0.18;
    add(half, new THREE.BoxGeometry(0.11, 0.008, 0.16).translate(side * 0.055, 0, 0), M.book);
    add(half, new THREE.BoxGeometry(0.1, 0.014, 0.148).translate(side * 0.05, 0.011, 0), M.page);
    book.add(half);
  }
  const leaf = new THREE.Group();
  leaf.position.set(0, 0.02, 0);
  add(leaf, new THREE.BoxGeometry(0.1, 0.003, 0.146), M.page, 0.05, 0, 0);
  book.add(leaf);

  // the lantern: a dark frame round a warm light, its glow on the grass, the bark and the learner
  const lamp = new THREE.Group();
  add(lamp, new THREE.BoxGeometry(0.16, 0.02, 0.16), M.dark, 0, 0, 0);
  add(lamp, new THREE.BoxGeometry(0.16, 0.02, 0.16), M.dark, 0, 0.24, 0);
  add(lamp, new THREE.BoxGeometry(0.12, 0.22, 0.12), new THREE.MeshBasicMaterial({ color: 0xffd27a }), 0, 0.12, 0);
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d")!, grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,210,120,1)"); grd.addColorStop(0.35, "rgba(255,190,90,.45)"); grd.addColorStop(1, "rgba(255,180,80,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  disposables.push(glowTex);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(1.8);
  halo.position.y = 0.12;
  lamp.add(halo);
  for (const g of [book, lamp]) { g.scale.setScalar(SIZE); g.visible = false; scene.add(g); }

  // --- the kite: a diamond on a verlet string, its tail fluttering behind ------------------------------------------
  const kiteTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.translate(64, 64);
    g.beginPath(); g.moveTo(0, -60); g.lineTo(44, 0); g.lineTo(0, 60); g.lineTo(-44, 0); g.closePath(); g.fillStyle = "#e63946"; g.fill();
    g.beginPath(); g.moveTo(0, -60); g.lineTo(44, 0); g.lineTo(0, 0); g.closePath(); g.fillStyle = "#ffd166"; g.fill();
    g.beginPath(); g.moveTo(0, 60); g.lineTo(-44, 0); g.lineTo(0, 0); g.closePath(); g.fillStyle = "#ffd166"; g.fill();
    g.strokeStyle = "#5a2a1a"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -60); g.lineTo(0, 60); g.moveTo(-44, 0); g.lineTo(44, 0); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  disposables.push(kiteTex);
  const kite = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: kiteTex, alphaTest: 0.5, side: THREE.DoubleSide }));
  scene.add(kite);
  const rope = (n: number) => ({ p: Array.from({ length: n }, () => new THREE.Vector3()), o: Array.from({ length: n }, () => new THREE.Vector3()), ready: false });
  const line = rope(28), tail = rope(14);
  // a thin ribbon turned to the eye, its width growing with distance so it stays about a pixel and a half wide; alpha 0
  // like the props, or the coarse brush wipes it away; drawn last and over the leaves, since the hand that holds the
  // string sits under the crown
  const strand = (n: number, hex: string, width: number) => {
    const geo = new THREE.BufferGeometry();
    const at = new Float32Array(n * 6), next = new Float32Array(n * 6), side = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; }
    geo.setAttribute("position", new THREE.BufferAttribute(at, 3));
    geo.setAttribute("next", new THREE.BufferAttribute(next, 3));
    geo.setAttribute("side", new THREE.BufferAttribute(side, 1));
    geo.setIndex(Array.from({ length: n - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(hex) }, uW: { value: width } },
      vertexShader: /* glsl */ `
        attribute vec3 next; attribute float side; uniform float uW;
        void main() {
          vec4 a = modelViewMatrix * vec4( position, 1.0 ), b = modelViewMatrix * vec4( next, 1.0 );
          vec3 across = normalize( cross( b.xyz - a.xyz + vec3( 1e-5 ), a.xyz ) );
          a.xyz += across * side * uW * - a.z;
          gl_Position = projectionMatrix * a;
        }`,
      fragmentShader: "uniform vec3 uCol; void main() { gl_FragColor = vec4( uCol, 0.0 ); \n#include <colorspace_fragment>\n }",
      depthTest: false, transparent: true, blending: THREE.NoBlending, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    disposables.push(geo, mat);
    const set = (pts: THREE.Vector3[]) => {
      pts.forEach((p, i) => {
        const q = pts[i + 1] ?? tmpS.copy(p).multiplyScalar(2).sub(pts[i - 1]);
        for (const k of [0, 1]) { p.toArray(at, (i * 2 + k) * 3); q.toArray(next, (i * 2 + k) * 3); }
      });
      geo.attributes.position.needsUpdate = geo.attributes.next.needsUpdate = true;
    };
    return { mesh, set };
  };
  const tmpS = new THREE.Vector3();
  const string = strand(line.p.length, "#5b4d40", 0.0012), streamer = strand(tail.p.length, "#d9484a", 0.0009);
  const lineMesh = string.mesh, tailMesh = streamer.mesh;
  const kitePos = new THREE.Vector3(), kiteVel = new THREE.Vector3();
  // scratch vectors of the per-frame maths, so a frame allocates none
  const sv = new THREE.Vector3(), sd = new THREE.Vector3(), sg = new THREE.Vector3(), sEnd = new THREE.Vector3();
  const wantAt = new THREE.Vector3(), offset = new THREE.Vector3(), pull = new THREE.Vector3(), lineEnd = new THREE.Vector3();
  const linePush = new THREE.Vector3(), tailPush = new THREE.Vector3();
  const step = (r: ReturnType<typeof rope>, a: THREE.Vector3, b: THREE.Vector3 | null, len: number, push: THREE.Vector3, dt: number) => {
    const n = r.p.length, seg = len / (n - 1);
    if (!r.ready) { r.p.forEach((p, i) => { p.copy(a).lerp(b ?? sEnd.set(a.x, a.y - len, a.z), i / (n - 1)); r.o[i].copy(p); }); r.ready = true; }
    const g = sg.set(0, -9.8 * dt * dt, 0).addScaledVector(push, dt * dt);
    for (let i = 0; i < n; i++) {
      const p = r.p[i], o = r.o[i], v = sv.copy(p).sub(o).multiplyScalar(0.985);
      o.copy(p); p.add(v).add(g);
    }
    for (let it = 0; it < 10; it++) {
      r.p[0].copy(a);
      if (b) r.p[n - 1].copy(b);
      for (let i = 0; i < n - 1; i++) {
        const p = r.p[i], q = r.p[i + 1], d = sd.copy(q).sub(p), l = d.length() || 1e-6, k = (l - seg) / l * 0.5;
        if (i > 0) p.addScaledVector(d, k);
        if (i + 1 < n - 1 || !b) q.addScaledVector(d, -k);
      }
    }
  };

  // --- leaves falling from the crown, riding the wind, settling in the grass ------------------------------------
  const LEAVES = 36;
  const leafGeo = new THREE.PlaneGeometry(0.16, 0.1);
  disposables.push(leafGeo);
  const leafMat = toon("#7fbf4f", false);
  leafMat.side = THREE.DoubleSide;
  const fall = new THREE.InstancedMesh(leafGeo, leafMat, LEAVES);
  fall.frustumCulled = false;
  scene.add(fall);
  const leafState = Array.from({ length: LEAVES }, (_, i) => ({ p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), rest: 0, wait: i * 0.45 + Math.random() }));
  const spawn = (s: (typeof leafState)[number], burst: number) => {
    const c = leafCentres[Math.floor(Math.random() * leafCentres.length)];
    s.p.copy(crown.localToWorld(c.clone())).add(new THREE.Vector3((Math.random() - 0.5) * 2.4, -0.8 - Math.random(), (Math.random() - 0.5) * 2.4));
    s.v.set(WIND_DIR.x * burst, -0.2, WIND_DIR.y * burst);
    s.spin.set(Math.random() * 4 - 2, Math.random() * 4 - 2, Math.random() * 4 - 2);
    s.rest = 0;
  };

  // --- posing ------------------------------------------------------------------------------------------------------
  let wave = 0, look = { yaw: 0, pitch: 0 };
  const seat = new THREE.Vector3();
  const ground = (x: number, z: number) => seat.set(x, hillAt(x, z), z);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), q = new THREE.Quaternion();
  const cool = new THREE.Vector2(), foot = new THREE.Vector2(tree.x, tree.z);
  const inShade = () => { shade(cool).sub(foot).multiplyScalar(0.4).add(foot); return ground(cool.x, cool.y); };
  const rq = {} as Record<BoneName, THREE.Quaternion>;
  BONES.forEach((n) => (rq[n] = new THREE.Quaternion()));
  const cand = new THREE.Quaternion(), delta = new THREE.Quaternion(), local = new THREE.Quaternion(), inv = new THREE.Quaternion();
  const dirNow = new THREE.Vector3(), want = new THREE.Vector3(), lookQ = new THREE.Quaternion(), lookE = new THREE.Euler(0, 0, 0, "YXZ");

  // aim each bone, parents first, from its rest turn under its parent's new one, so nothing drifts from frame to frame
  const pose = (r: Rig, aim: Aim, k: number) => {
    for (const n of BONES) {
      const b = r.bone[n], parentQ = n === "hips" ? r.base : rq[BONES.find((p) => r.bone[p] === b.parent) ?? "hips"];
      cand.copy(parentQ).multiply(r.restQ[n]);
      const a = aim[n];
      if (a) {
        dirNow.copy(r.restDir[n]).applyQuaternion(cand);
        delta.setFromUnitVectors(dirNow, want.set(a[0], a[1], a[2]).normalize());
        cand.premultiply(delta);
      }
      if (n === "head") cand.premultiply(lookQ);
      local.copy(inv.copy(parentQ).invert()).multiply(cand);
      b.quaternion.slerp(local, k);
      rq[n].copy(parentQ).multiply(b.quaternion);
    }
  };

  const place = ({ time, dt, pose: p, target, gust, night, wind }: FolkFrame) => {
    const k = 1 - Math.exp(-dt * 6);
    // against the trunk facing out, or lying under the crown on the side its shadow falls
    const yaw = Math.atan2(BACK.x, BACK.y);
    const at = p === "lie"
      ? inShade()
      : ground(tree.x + BACK.x * SEAT_R, tree.z + BACK.y * SEAT_R);
    const { aim, hips, look: lean } = aimFor(p, time);
    // a wave of the right arm when the learner is pressed
    if (wave > 0) { wave -= dt; aim.upper_armR = [-0.65, 0.7, 0.3]; aim.forearmR = [-0.1 + Math.sin(time * 12) * 0.45, 0.95, 0.15]; }
    root.position.set(at.x, at.y + hips * SIZE, at.z);
    root.rotation.set(p === "lie" ? -Math.PI / 2 : 0, p === "lie" ? yaw + 1.3 : yaw, 0, "YXZ");
    root.updateMatrixWorld(true);

    // the head turns to the pointer, within a comfortable range, on top of the pose's own tilt
    let wantYaw = lean[1], wantPitch = lean[0];
    if (target && p !== "lie") {
      tmp.copy(target);
      root.worldToLocal(tmp);
      const ty = Math.atan2(tmp.x, tmp.z), tp = Math.atan2(-(tmp.y - 0.6), Math.hypot(tmp.x, tmp.z));
      const busy = p === "read" ? 0.4 : 1;
      wantYaw += THREE.MathUtils.clamp(ty, -0.9, 0.9) * busy;
      wantPitch = THREE.MathUtils.clamp(wantPitch + tp * busy * 0.6, -0.6, 0.6);
    }
    if (wave > 0) { wantYaw = 0; wantPitch = 0; }
    look = { yaw: look.yaw + (wantYaw - look.yaw) * k * 0.5, pitch: look.pitch + (wantPitch - look.pitch) * k * 0.5 };
    lookQ.setFromEuler(lookE.set(look.pitch, look.yaw, 0));
    if (rig) { pose(rig, aim, k); root.updateMatrixWorld(true); }

    // props: the book open on the knees, its page turning; the lantern by the knee
    const handR = rig?.bone.handR;
    book.visible = !!rig && p === "read";
    if (book.visible && rig) {
      // on the knees, a little towards the body, tipped towards the face
      rig.bone.shinL.getWorldPosition(tmp); rig.bone.shinR.getWorldPosition(tmp2);
      book.position.copy(tmp).add(tmp2).multiplyScalar(0.5);
      book.position.add(tmp2.set(0, 0.075, -0.03).multiplyScalar(SIZE).applyQuaternion(root.getWorldQuaternion(q)));
      book.quaternion.copy(root.getWorldQuaternion(q)).multiply(BOOK_TILT);
      const turn = ((time + gust * 3) % (6 - gust * 4.5)) / 0.6;
      leaf.rotation.z = turn < 1 ? -Math.PI * turn : 0;
    }
    lamp.visible = night > 0.2;
    const flicker = 0.85 + Math.sin(time * 9) * 0.06 + Math.sin(time * 23) * 0.04;
    if (lamp.visible) {
      tmp.set(0.5, 0, 0.35); root.localToWorld(tmp); tmp.y = hillAt(tmp.x, tmp.z);
      lamp.position.copy(tmp);
      lantern.set(tmp.x, tmp.y + 0.15 * SIZE, tmp.z, flicker * night);
      halo.material.opacity = 0.75 * flicker;
    } else lantern.w = 0;

    // the grass the learner presses down, and the shadow they cast
    bodies.forEach((b) => b.set(0, -999, 1, 0));
    if (p === "lie") {
      for (let i = 0; i < 3; i++) { tmp.set(0, 0.3 - i * 0.45, 0); root.localToWorld(tmp); bodies[i].set(tmp.x, tmp.z, 0.6 * SIZE, 1); }
      caster.set(bodies[1].x, bodies[1].y, 0.3 * SIZE, 0.55 * SIZE);
    } else {
      bodies[0].set(root.position.x, root.position.z, 0.7 * SIZE, 1);
      tmp.set(0, 0, 0.4); root.localToWorld(tmp); bodies[1].set(tmp.x, tmp.z, 0.5 * SIZE, 0.9);
      caster.set(root.position.x, root.position.z, 0.95 * SIZE, 0.36 * SIZE);
    }

    // the kite rides the wind up ahead of the learner, in front of the crown and clear of the copy; gusts tug it about
    kite.visible = lineMesh.visible = tailMesh.visible = p === "kite" && !!handR;
    if (kite.visible && handR) {
      handR.getWorldPosition(tmp);
      const w = wind(tmp.x, tmp.z) + gust;
      wantAt.copy(tmp).add(offset.set(-2.5 + w, 4.5 + w * 1.2 + Math.sin(time * 0.7) * 0.6, 6));
      if (kitePos.y < -50) kitePos.copy(wantAt);
      kiteVel.addScaledVector(pull.copy(wantAt).sub(kitePos), dt * 1.6).multiplyScalar(Math.exp(-dt * 1.2));
      kiteVel.x += Math.sin(time * 1.9) * dt * 2 * (0.5 + w); kiteVel.y += Math.cos(time * 1.3) * dt * 1.5;
      kitePos.addScaledVector(kiteVel, dt);
      kite.position.copy(kitePos);
      kite.lookAt(tmp2.set(0.3, -0.5, 1).add(kitePos)); // its face to the viewer, tipped back into the wind
      kite.rotateZ(Math.sin(time * 2.3) * 0.3 + kiteVel.x * 0.05);
      const len = kitePos.distanceTo(tmp) * 1.04;
      step(line, tmp, lineEnd.set(kitePos.x, kitePos.y - 0.4, kitePos.z), len, linePush.set(WIND_DIR.x * 4 * w, 2, WIND_DIR.y * 4 * w), Math.min(dt, 1 / 30));
      tmp2.set(0, -0.4, 0).applyQuaternion(kite.quaternion).add(kitePos);
      step(tail, tmp2, null, 1.4, tailPush.set(WIND_DIR.x * 9 * (0.4 + w), 4 + Math.sin(time * 5) * 7, WIND_DIR.y * 9 * (0.4 + w)), Math.min(dt, 1 / 30));
      string.set(line.p); streamer.set(tail.p);
    } else { kitePos.y = -99; line.ready = tail.ready = false; }
  };

  const m4 = new THREE.Matrix4(), leafScale = new THREE.Vector3();
  const update = (frame: FolkFrame) => {
    const { time, dt, gust, wind } = frame;
    place(frame);

    // leaves: wait, fall with the wind and a flutter, land, lie a while, fade
    leafState.forEach((s, i) => {
      if (s.wait > 0) { s.wait -= dt; if (s.wait <= 0) spawn(s, 0.4); }
      else if (s.rest > 0) { s.rest -= dt; if (s.rest <= 0) s.wait = 1 + Math.random() * 6; }
      else {
        const w = wind(s.p.x, s.p.z) + gust * 2;
        s.v.x += (WIND_DIR.x * (0.6 + w * 1.6) - s.v.x) * dt * 1.5 + Math.sin(time * 3 + i) * dt * 1.6;
        s.v.z += (WIND_DIR.y * (0.6 + w * 1.6) - s.v.z) * dt * 1.5 + Math.cos(time * 2.6 + i) * dt * 1.2;
        s.v.y += (-0.7 + Math.sin(time * 4 + i * 3) * 0.6 - s.v.y) * dt * 2;
        s.p.addScaledVector(s.v, dt);
        s.rot.x += s.spin.x * dt; s.rot.y += s.spin.y * dt; s.rot.z += s.spin.z * dt;
        const floor = hillAt(s.p.x, s.p.z) + 0.35;
        if (s.p.y <= floor) { s.p.y = floor; s.rot.x = -Math.PI / 2; s.rest = 3 + Math.random() * 3; }
      }
      const fade = s.wait > 0 ? 0 : s.rest > 0 ? Math.min(1, s.rest) : 1;
      m4.compose(s.p, q.setFromEuler(s.rot), leafScale.setScalar(fade * SCALE));
      fall.setMatrixAt(i, m4);
    });
    fall.instanceMatrix.needsUpdate = true;
  };

  // a press on the learner: a wave
  const ray = new THREE.Raycaster(), sphere = new THREE.Sphere();
  const hit = (camera: THREE.Camera, pointer: { x: number; y: number }) => {
    ray.setFromCamera(new THREE.Vector2(pointer.x * 2, -pointer.y * 2), camera);
    root.localToWorld(sphere.center.set(0, 0.3, 0));
    sphere.radius = 0.8 * SIZE;
    if (ray.ray.intersectsSphere(sphere)) { wave = 1.6; return true; }
    return false;
  };
  const gustNow = () => leafState.forEach((s, i) => { if (i % 2 === 0 && s.rest <= 0) spawn(s, 3); });

  return {
    update,
    bodies,
    caster,
    lantern,
    hit,
    gust: gustNow,
    dispose() {
      disposed = true;
      disposables.forEach((d) => d.dispose());
      kite.geometry.dispose(); (kite.material as THREE.Material).dispose();
      fall.dispose();
    },
  };
}
