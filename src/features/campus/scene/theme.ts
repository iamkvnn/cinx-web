import * as THREE from "three";

export type CameraMode = "follow" | "iso" | "flat";

export interface CampusColors {
  grass: string; grassAlt: string; path: string; stone: string; stoneDark: string;
  wood: string; woodDark: string; trunk: string; leaf: string[]; water: string;
  roof: string; accent: string; wall: string; hedge: string; floor: string; floorAlt: string;
  pads: [string, string, string, string]; screen: string; lamp: string; ink: string; paper: string;
  soil: string; soilDark: string; sea: string;
}

/** One visual direction for the campus: palette, light, camera and how surfaces are shaded. */
export interface CampusTheme {
  id: "ghibli" | "iso";
  camera: CameraMode;
  sky: { top: string; horizon: string } | null;
  background: string;
  fog: { color: string; near: number; far: number } | null;
  sun: { color: string; intensity: number; dir: [number, number, number] };
  hemi: { sky: string; ground: string; intensity: number };
  colors: CampusColors;
  /** Shared material for a flat colour; cached so a thousand props cost a handful of programs. */
  material: (color: string, emissive?: boolean) => THREE.Material;
}

function cached(make: (color: string, emissive: boolean) => THREE.Material) {
  const cache = new Map<string, THREE.Material>();
  return (color: string, emissive = false) => {
    const key = `${color}${emissive ? "*" : ""}`;
    let m = cache.get(key);
    if (!m) cache.set(key, (m = make(color, emissive)));
    return m;
  };
}

function toonRamp() {
  // three bands, the soft cel look of the landing hill
  const tex = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function ghibliTheme(): CampusTheme {
  const ramp = toonRamp();
  return {
    id: "ghibli",
    camera: "follow",
    sky: { top: "#3f97d8", horizon: "#d4f0ef" },
    background: "#cfeef0",
    fog: { color: "#d9efec", near: 55, far: 170 },
    sun: { color: "#fff1cf", intensity: 2.6, dir: [-28, 46, 22] },
    hemi: { sky: "#d6ecff", ground: "#86ad5f", intensity: 1.1 },
    colors: {
      grass: "#a5d65a", grassAlt: "#6fb44b", path: "#f2ddb0", stone: "#ece4cf", stoneDark: "#cbbf9f",
      wood: "#bd7d4c", woodDark: "#7e4f2d", trunk: "#8a5a3b", leaf: ["#7cc04f", "#a9d85c", "#5aa548", "#c6e46a"],
      water: "#7fd6e8", roof: "#e3785c", accent: "#f4b942", wall: "#f6ecd6", hedge: "#5fae4c",
      floor: "#efe2c4", floorAlt: "#e3d1ab", pads: ["#ec6a5c", "#4f8fe8", "#f4b942", "#55b86a"],
      screen: "#1d2b4a", lamp: "#ffe9a8", ink: "#2b2340", paper: "#fff8e7",
      soil: "#b8814f", soilDark: "#8a5a3b", sea: "#5cbfd8",
    },
    material: cached((color, emissive) =>
      new THREE.MeshToonMaterial({ color, gradientMap: ramp, emissive: emissive ? color : "#000000", emissiveIntensity: emissive ? 0.9 : 0 })),
  };
}

export function isoTheme(): CampusTheme {
  return {
    id: "iso",
    camera: "iso",
    sky: null,
    background: "#dde6f3",
    fog: null,
    sun: { color: "#ffffff", intensity: 2.4, dir: [-18, 40, 26] },
    hemi: { sky: "#eef3ff", ground: "#b9c7a8", intensity: 1.25 },
    colors: {
      grass: "#a8d69f", grassAlt: "#a0d097", path: "#f4ead3", stone: "#f1ede5", stoneDark: "#d7d0c3",
      wood: "#cf9562", woodDark: "#8e5b3d", trunk: "#9c6c4c", leaf: ["#6cbf84", "#88d091", "#4fae74", "#a3dc98"],
      water: "#8fd5f5", roof: "#f08b75", accent: "#ffc857", wall: "#fbf7f0", hedge: "#74bf88",
      floor: "#f7f0e4", floorAlt: "#ece1cd", pads: ["#f26d6d", "#5b8ff0", "#ffc857", "#5cc27a"],
      screen: "#26304d", lamp: "#fff3c4", ink: "#26304d", paper: "#ffffff",
      soil: "#dba571", soilDark: "#b27a50", sea: "#7cc9e4",
    },
    material: cached((color, emissive) =>
      new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: emissive ? color : "#000000", emissiveIntensity: emissive ? 0.85 : 0 })),
  };
}

/** The 2D view: the iso palette and world, simulated without WebGL and drawn from above on a canvas. */
export function flatTheme(): CampusTheme {
  return { ...isoTheme(), camera: "flat" };
}
