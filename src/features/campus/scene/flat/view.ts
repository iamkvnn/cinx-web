import type { CampusHandle } from "../engine";
import type { CampusColors } from "../theme";
import { ZX, type AreaId } from "../world";
import { pinchGesture } from "../../lib/pinch";
import { drawSpeech, drawTarget, standing as peopleStanding } from "./people2d";
import { toWorld, type FlatCamera, type FlatDrawable, type FlatFrame } from "./types";
import { seasonSky, seasonStanding } from "./season2d";
import { drawGround, drawSky, paintGround, standing as worldStanding, type FlatGround } from "./world2d";

/** Pixels per world unit of the cached ground: crisp up to about this zoom, cheap enough for a phone. */
const GROUND_PPU = 16;
const MAX_PIXELS = 2560 * 1600;

export interface FlatView {
  draw: () => void;
  dispose: () => void;
}

/**
 * The 2D view: a canvas over the engine's simulation, drawn from above every frame. The camera follows the viewer
 * (or tours the Plaza in the lobby), the wheel zooms, a click walks there.
 */
export function createFlatView(container: HTMLElement, engine: () => CampusHandle | null, colors: CampusColors, showcase: boolean): FlatView {
  const canvas = document.createElement("canvas");
  canvas.style.display = "block";
  canvas.style.touchAction = "none";
  container.appendChild(canvas);
  const ctx = canvas.getContext("2d")!;
  const cam: FlatCamera = { x: 0, z: 12, scale: 22, w: 1, h: 1 };
  let zoom = 1, dpr = 1, snapped = false;
  const grounds = new Map<AreaId, FlatGround>();

  const resize = () => {
    const w = container.clientWidth, h = container.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio, Math.sqrt(MAX_PIXELS / Math.max(1, w * h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    cam.w = w;
    cam.h = h;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const onWheel = (e: WheelEvent) => {
    if (showcase) return;
    e.preventDefault();
    zoom = Math.min(1.8, Math.max(0.5, zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
  };
  const pinch = pinchGesture((r) => (zoom = Math.min(1.8, Math.max(0.5, zoom * r))));
  let down: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => {
    pinch.down(e);
    down = pinch.multi ? null : { x: e.clientX, y: e.clientY };
  };
  const onMove = (e: PointerEvent) => pinch.move(e);
  const onCancel = (e: PointerEvent) => {
    pinch.up(e);
    down = null;
  };
  const onUp = (e: PointerEvent) => {
    const pinched = pinch.multi;
    pinch.up(e);
    if (pinched) down = null;
    const h = engine();
    if (!down || !h || showcase || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const r = canvas.getBoundingClientRect();
    const p = toWorld(cam, e.clientX - r.left, e.clientY - r.top);
    down = null;
    // a tap on someone opens their menu instead of walking there
    if (h.pickFlat(p.x, p.z, { x: e.clientX, y: e.clientY })) return;
    const area = h.flatState().area;
    // keep the picked point inside the walkable room, so the walk ends
    const at = area === "plaza"
      ? (Math.hypot(p.x, p.z) > 39 ? { x: (p.x / Math.hypot(p.x, p.z)) * 39, z: (p.z / Math.hypot(p.x, p.z)) * 39 } : p)
      : { x: Math.min(ZX + 29, Math.max(ZX - 29, p.x)), z: Math.min(23, Math.max(-23, p.z)) };
    h.walkTo(at.x, at.z);
    down = null;
  };
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);

  let last = performance.now();
  // reused every frame: what stands, sorted by the z of its base
  const stand: FlatDrawable[] = [];
  return {
    draw() {
      const h = engine();
      if (!h) return;
      const state = h.flatState();
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      let ground = grounds.get(state.area);
      if (!ground) {
        grounds.clear();
        ground = paintGround(state.area, h.flatProps(state.area), colors, GROUND_PPU);
        grounds.set(state.area, ground);
        snapped = false;
      }

      // the camera: a slow tour of the Plaza in the lobby, else it follows the viewer
      const me = state.people.find((p) => p.me);
      const phone = cam.w < 640;
      cam.scale = showcase ? (phone ? 12 : 17) : (phone ? 20 : 30) * zoom;
      const want = showcase
        ? { x: Math.sin(state.t * 0.05) * 7, z: 3 + Math.cos(state.t * 0.04) * 5 }
        : { x: me?.x ?? 0, z: me?.z ?? 0 };
      if (!snapped) {
        cam.x = want.x;
        cam.z = want.z;
        snapped = true;
      } else {
        const k = Math.min(1, dt * 6);
        cam.x += (want.x - cam.x) * k;
        cam.z += (want.z - cam.z) * k;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = colors.sea;
      ctx.fillRect(0, 0, cam.w, cam.h);
      const props = h.flatProps(state.area);
      const f: FlatFrame = { ctx, cam, colors, state };
      drawGround(f, ground, props);
      drawTarget(f);
      stand.length = 0;
      worldStanding(f, props, stand);
      seasonStanding(f, props, stand);
      peopleStanding(f, stand);
      stand.sort((a, b) => a.z - b.z);
      for (const d of stand) d.draw();
      drawSky(f, props);
      seasonSky(f, props);
      drawSpeech(f);
    },
    dispose() {
      observer.disconnect();
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      grounds.clear();
      canvas.remove();
    },
  };
}
