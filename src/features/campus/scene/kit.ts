import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * KayKit City Builder Bits, Furniture Bits and Forest Nature Pack (CC0, Kay Lousberg), baked into one GLB.
 * Each piece is normalised in the build: metres, feet on y = 0, facing +z. City and furniture pieces
 * are centred on their bounding box; forest pieces keep the trunk on the origin (roots sink below 0).
 */
const KIT_URL = "/campus/models/kaykit.glb";

/** Every piece in the kit, in lineup order. */
export const KIT_PIECES = [
  "bench", "lamp", "planter", "hydrant", "dumpster",
  "desk", "table-long", "table-small", "coffee-table",
  "chair", "chair-wood", "chair-padded", "stool", "sofa", "armchair",
  "cabinet", "wall-shelf", "floor-lamp", "table-lamp",
  "plant-pot", "plant-small", "rug", "books",
  "tree-a", "tree-b", "tree-c", "tree-d", "tree-e", "tree-f",
  "bush-a", "bush-b", "bush-c", "rock-a", "rock-b", "rock-c", "rock-d", "grass-a", "grass-b",
] as const;

/** Names of the kit pieces shipped in kaykit.glb. */
export type KitPiece = (typeof KIT_PIECES)[number];

/** Collider radius and height above ground, in world units at scale 1. Trees: trunk radius; others: half the larger of width and depth. */
export const KIT_SIZE: Record<KitPiece, { r: number; h: number }> = {
  bench: { r: 0.95, h: 0.48 }, // 1.9 x 0.71
  lamp: { r: 0.46, h: 3.3 }, // arm reaches +x; pole is ~0.25 wide
  planter: { r: 0.34, h: 1.3 }, // cone shrub in a pot
  hydrant: { r: 0.23, h: 0.75 },
  dumpster: { r: 1.16, h: 1.3 }, // 2.32 x 1.45
  desk: { r: 0.75, h: 0.75 }, // 1.5 x 1.5
  "table-long": { r: 1.13, h: 0.75 }, // 2.25 x 1.5
  "table-small": { r: 0.38, h: 0.75 },
  "coffee-table": { r: 0.9, h: 0.38 }, // 1.8 x 1.13
  chair: { r: 0.32, h: 0.94 },
  "chair-wood": { r: 0.32, h: 0.94 },
  "chair-padded": { r: 0.32, h: 0.94 },
  stool: { r: 0.28, h: 0.38 },
  sofa: { r: 1.13, h: 0.92 }, // 2.25 x 1.2
  armchair: { r: 0.68, h: 0.92 }, // 1.35 x 1.2
  cabinet: { r: 0.77, h: 1.37 }, // 1.53 x 0.75
  "wall-shelf": { r: 0.75, h: 0.61 }, // 1.5 x 0.38, hang it by raising y
  "floor-lamp": { r: 0.38, h: 1.89 },
  "table-lamp": { r: 0.22, h: 0.45 },
  "plant-pot": { r: 0.33, h: 0.62 },
  "plant-small": { r: 0.19, h: 0.41 },
  rug: { r: 1.13, h: 0.07 }, // 2.25 x 1.5, walkable
  books: { r: 0.29, h: 0.37 },
  "tree-a": { r: 0.55, h: 4.0 }, // layered umbrella canopy, 3.8 wide
  "tree-b": { r: 0.6, h: 5.0 }, // layered umbrella canopy, 5.2 wide
  "tree-c": { r: 0.5, h: 4.5 }, // round canopy, 3.7 wide
  "tree-d": { r: 0.55, h: 5.5 }, // round canopy, 4.8 x 4.1
  "tree-e": { r: 0.4, h: 4.5 }, // blocky canopy, 2.7 x 2.1
  "tree-f": { r: 0.4, h: 5.5 }, // pine, 2.2 wide
  "bush-a": { r: 0.8, h: 1.0 },
  "bush-b": { r: 0.6, h: 1.2 },
  "bush-c": { r: 0.67, h: 1.1 },
  "rock-a": { r: 0.22, h: 0.4 },
  "rock-b": { r: 0.37, h: 0.75 },
  "rock-c": { r: 0.58, h: 1.2 },
  "rock-d": { r: 0.76, h: 0.9 },
  "grass-a": { r: 0.27, h: 0.4 }, // decoration, no collider needed
  "grass-b": { r: 0.23, h: 0.45 },
};

/** Warm tints per source atlas so the KayKit swatches sit in the campus palette. */
const TINT: Record<string, number> = { citybits_texture: 0xfff3e4, furniture_texture: 0xfffaf0, forest: 0xfff6e8 };

interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4 }

const roots = new Map<KitPiece, THREE.Object3D>();
const parts = new Map<KitPiece, Part[]>();
let loading: Promise<void> | null = null;
let ready = false;

function lambert(src: THREE.Material, cache: Map<THREE.Material, THREE.Material>): THREE.Material {
  const hit = cache.get(src);
  if (hit) return hit;
  const std = src as THREE.MeshStandardMaterial;
  const mat = new THREE.MeshLambertMaterial({ map: std.map ?? null, color: TINT[src.name] ?? 0xffffff });
  mat.name = src.name;
  cache.set(src, mat);
  return mat;
}

function adopt(scene: THREE.Object3D): void {
  const mats = new Map<THREE.Material, THREE.Material>();
  scene.updateMatrixWorld(true);
  for (const name of KIT_PIECES) {
    const root = scene.getObjectByName(name);
    if (!root) throw new Error(`kit: piece "${name}" missing from ${KIT_URL}`);
    const inv = root.matrixWorld.clone().invert();
    const list: Part[] = [];
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = lambert(mesh.material as THREE.Material, mats);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      list.push({ geometry: mesh.geometry, material: mesh.material, matrix: inv.clone().multiply(mesh.matrixWorld) });
    });
    root.removeFromParent();
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.scale.set(1, 1, 1);
    roots.set(name, root);
    parts.set(name, list);
  }
}

/** Loads the kit once, resolving when ready; cached module-wide (a failed load can be retried). */
export function loadKit(): Promise<void> {
  if (!loading) {
    loading = new GLTFLoader().loadAsync(KIT_URL).then(
      (gltf) => {
        adopt(gltf.scene);
        ready = true;
      },
      (err: unknown) => {
        loading = null;
        throw err;
      },
    );
  }
  return loading;
}

/** True once loaded. */
export function kitReady(): boolean {
  return ready;
}

function need<T>(map: Map<KitPiece, T>, piece: KitPiece): T {
  const v = map.get(piece);
  if (!v) throw new Error(`kit: "${piece}" requested before loadKit() resolved`);
  return v;
}

/** Many copies of one piece: one InstancedMesh per sub-mesh, so N copies cost one draw per sub-mesh. */
export function kitInstances(
  piece: KitPiece,
  placements: { x: number; z: number; yaw?: number; scale?: number }[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `kit:${piece}`;
  if (placements.length === 0) return group;
  const place = new THREE.Matrix4();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  for (const part of need(parts, piece)) {
    const inst = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
    placements.forEach((p, i) => {
      const s = p.scale ?? 1;
      place.compose(pos.set(p.x, 0, p.z), q.setFromAxisAngle(up, p.yaw ?? 0), scl.set(s, s, s));
      inst.setMatrixAt(i, m.multiplyMatrices(place, part.matrix));
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }
  return group;
}

/** One copy for unique pieces, cloned from the cache; geometry and materials are shared. */
export function kitPiece(piece: KitPiece): THREE.Object3D {
  const copy = need(roots, piece).clone(true);
  copy.name = `kit:${piece}`;
  return copy;
}
