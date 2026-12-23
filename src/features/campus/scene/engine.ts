import * as THREE from "three";
import { Avatar } from "./avatar";
import { randomLook, type AvatarLook } from "./look";
import { font, roundRect, wrap } from "./labels";
import type { CampusTheme } from "./theme";
import { ARENA, buildWorld, ZX, type AreaId, type Hotspot, type Seat, type SpotId, type WorldCopy } from "./world";
import type { FlatPerson, FlatProp, FlatState } from "./flat/types";
import { findPath, walkGrid, type WalkGrid } from "./path";
import { pinchGesture } from "../lib/pinch";
import type { BannedUser, CampusLink, LinkEvents, NetSessionRow } from "../net/link";
import { useVoice } from "../net/voice";
import { pick, rand } from "./rand";
import { resetRemotePlayers } from "./remotePlayers";

export interface QuizQuestion { question: string; options: [string, string, string, string]; answer: number }
/** The seat ids the campus service uses, in the world's seat order (15 lecture cushions, then 4 stools per table). */
export const seatId = (i: number) => (i < 15 ? `lecture:${Math.floor(i / 5)}:${i % 5}` : `study:${Math.floor((i - 15) / 4)}:${(i - 15) % 4}`);
export interface Slide { title: string; bullets: string[] }

/** Words drawn inside the 3D scene (boards, screen). */
export interface CampusText {
  question: (i: number, n: number) => string;
  answer: (letter: string) => string;
  live: string;
  /** On the arena's board while no game runs (online). */
  waiting: string;
}

export interface CampusOptions {
  theme: CampusTheme;
  me: { name: string; look: AvatarLook };
  world: WorldCopy;
  text: CampusText;
  /** `statuses`: some bots' status lines by name, as the people menus show them offline. */
  bots: { names: string[]; lines: string[]; replies: string[]; statuses?: Record<string, string> };
  quiz: QuizQuestion[];
  slides: Slide[];
  /** Where the viewer appears; the Plaza spawn when absent. */
  start?: { area: AreaId; x: number; z: number; yaw?: number };
  /** A camera tour with no control, behind the lobby. */
  showcase?: boolean;
  /** How far the showcase's isometric camera is zoomed (smaller shows more). */
  showcaseZoom?: number;
  /** Late-afternoon light with drifting motes of light: the lobby's warm, inviting look. */
  golden?: boolean;
  onSnapshot: (s: CampusSnapshot) => void;
  /** Called after each simulated frame; the 2D view draws from `flatState()` here. */
  onFrame?: () => void;
  /** The viewer used an interactive place (E, or the HUD's button). */
  onHotspot?: (spot: Hotspot) => void;
  /** The zone the viewer starts in, when `start.area` is "zone", and its title when it is a club. */
  zoneId?: string;
  zoneTitle?: string;
  /** The campus service's rooms: real people instead of bots, and activities run by the server. Offline without it. */
  link?: CampusLink;
}

/** A gate projected on the screen, for labels drawn over the canvas. */
export interface ScreenGate { id: string; label: string; sub: string; locked: boolean; x: number; y: number; visible: boolean }

/** The end of a game the viewer played; `rank` and `podium` only when the owner's plan has a leaderboard. */
export interface QuizGame {
  myScore: number;
  correct: number;
  answered: number;
  total: number;
  rank: number | null;
  players: number;
  podium: { name: string; score: number; me: boolean }[];
}

export interface CampusSnapshot {
  area: AreaId;
  spot: SpotId;
  /** The viewer's position, for a minimap. */
  at: { x: number; z: number };
  /** Which way the viewer faces (the avatar's yaw) and which way is "up" on screen (the camera's yaw). */
  facing: number;
  camYaw: number;
  /** Where a click or the map is walking the viewer to. */
  target: { x: number; z: number } | null;
  /** The interactive place the viewer stands at, and the zone they are in (the area "zone" is one zone at a time). */
  hotspot: { id: string; kind: Hotspot["kind"]; zoneId?: string } | null;
  zoneId: string | null;
  /** The viewer is walking (the HUD steps back). */
  moving: boolean;
  /** Everyone in the room, for a minimap, in the same coordinates as `bounds`. */
  dots: { x: number; z: number; color: string; me: boolean }[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** What was said in this room that the viewer could hear, oldest first (the last 40 lines). */
  chat: { id: number; name: string; color: string; text: string; me: boolean }[];
  channel: number;
  online: number;
  capacity: number;
  /** People within a few steps; `id` is the room's session id online (what `kick` takes). */
  nearby: { id: string; userId: string; name: string; color: string; status: string }[];
  gate: { label: string; sub: string; locked: boolean; blocked: boolean } | null;
  transition: boolean;
  /** Where the running (or last) transition goes: a hop within this room, into a zone, or back to the Plaza. */
  going: "hop" | "zone" | "plaza";
  /** The connection to the campus service; "offline" when the world runs on its own (previews, no service). */
  link: "offline" | "connecting" | "live" | "reconnecting";
  sitting: boolean;
  canSit: boolean;
  hand: boolean;
  quiz: {
    /** "idle" online while no game runs (the host has not started one, or it ended). */
    index: number; total: number; question: string; options: string[]; phase: "idle" | "question" | "reveal";
    /** false until the room has been read online: "idle" then says nothing about a game */
    read: boolean;
    left: number; myPad: number; answer: number; myScore: number;
    /** The pad the viewer was judged on for the current question at its reveal, -1 when it did not answer it. */
    myAnswer: number;
    leaderboard: { name: string; score: number; me: boolean }[];
    /** Bumped when a game the viewer played ends; `lastGame` is its summary. Watching a game never bumps it. */
    round: number;
    lastGame: QuizGame | null;
    /** Bumped when the host stops a game the viewer was playing. */
    cancelled: number;
  };
  /** `videoUrl` is empty for a slides-only lecture and offline; `position` is the room's playback second. */
  lecture: { live: boolean; slide: number; total: number; title: string; viewers: number; hands: number; videoUrl: string; hasVideo: boolean; locked: boolean; courseId: string; courseTitle: string; playing: boolean; position: number };
  /** The room's last refusal of a host command; `n` grows with each one. */
  denied: { what: "quiz" | "lecture"; reason: string; limit: number | null; n: number } | null;
  /** The zone's scheduled event while it is live or due within the hour (online only); times are ISO strings. */
  event: { id: string; title: string; kind: "quiz" | "lecture" | "meetup"; startsAt: string; endsAt: string; live: boolean; courseTitle: string | null } | null;
}

export interface CampusHandle {
  say: (text: string) => void;
  emote: (emoji: string) => void;
  toggleSit: () => void;
  toggleHand: () => void;
  setStick: (x: number, y: number) => void;
  /** Walks the viewer to a point of the current room. */
  walkTo: (x: number, z: number) => void;
  /** The current room's gates on screen, in CSS pixels of the canvas. */
  screenGates: () => ScreenGate[];
  /** Uses the interactive place the viewer stands at, as E does. */
  useHotspot: () => void;
  /** Takes the viewer straight into a zone or a club (from the directory), as passing a gate would, or to `at` in it. */
  enterZone: (zoneId: string, title?: string, at?: { x: number; z: number }) => void;
  /** Takes the viewer to (x, z) of the Plaza channel with this room id (beside a friend); offline, a hop in the Plaza. */
  joinPlaza: (roomId: string, x: number, z: number) => void;
  /** Shows the viewer's status line under their name and, unless `tell` is false, tells the room (`status:set`, one per 5 s). */
  setStatus: (text: string, tell?: boolean) => void;
  /** Moves the viewer to a point of the current room behind a short fade (quick travel). */
  teleport: (x: number, z: number) => void;
  /** Back to the Plaza from a zone, coming out before that zone's gate. */
  leaveZone: () => void;
  /** A host's command to the room (`quiz:start`, `lecture:*`, `kick`, `ban`, `members`, `bans`…); offline the bots answer the people ones. */
  host: (type: string, payload?: unknown) => void;
  /** Listens to the room's answers about people (roster, bans, a report's receipt) and its board news; returns a function that stops. */
  listen: (h: Partial<PeopleEvents>) => () => void;
  /** Reports someone in the room by session id; the room answers with `report`. */
  report: (targetId: string, reason: string, note: string) => void;
  /** Tells the room what the viewer did elsewhere (`qna:asked`); offline it goes nowhere. */
  notify: (type: string, payload: unknown) => void;
  /** Who the viewer muted (no chat lines or bubbles) and blocked (no avatar, emotes or chat either), by account id. */
  setHidden: (h: { muted: ReadonlySet<string>; blocked: ReadonlySet<string> }) => void;
  /** Called when the viewer clicks or taps another person in the world; `at` is the pointer in viewport pixels. */
  onPersonPick: (cb: ((p: PickedPerson, at: { x: number; y: number }) => void) | null) => void;
  /** The 2D view's tap at a ground point: picks the person drawn there, if any, and says whether it did. */
  pickFlat: (x: number, z: number, at: { x: number; y: number }) => boolean;
  /** True when the world is in the campus service's rooms. */
  online: boolean;
  /** The viewer's session id in the current room; null offline or between rooms. */
  me: () => string | null;
  /** The room the viewer is in and its public sessions as last listed; null offline or before the room has said. */
  roomId: () => string | null;
  sessionRows: () => NetSessionRow[] | null;
  /** A person's microphone by session id, as the room holds it; `off` offline or when not in sight. */
  micOf: (id: string) => "off" | "on" | "muted";
  /** What the 2D view draws this frame, and the still things of an area. */
  flatState: () => FlatState;
  flatProps: (area: AreaId) => FlatProp[];
  /** Stops drawing while something covers the world (a lesson in its frame); the room and the HUD keep running. */
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

/** Someone the viewer clicked or tapped; `id` is the room's session id online, the bot's name offline. */
export interface PickedPerson { id: string; userId: string; name: string; color: string; status: string }

/** The room's answers about people (the host's roster and ban list, a report's receipt) and its board news. */
export type PeopleEvents = Pick<LinkEvents, "members" | "bans" | "report" | "threadNew" | "threadReply" | "qnaAsked" | "joined" | "sessionList" | "sessionState" | "sessionChat" | "sessionLeft" | "sessionInvited" | "sessionDeclined" | "sessionDenied">;

type Role = "wander" | "arena" | "lecture" | "study";
interface Bot { a: Avatar; area: AreaId; role: Role; target: { x: number; z: number } | null; route: { x: number; z: number }[]; stuck: number; wait: number; seat: Seat | null; pad: number }

const SPEED = 5.4;
/** Hip height of a sitting avatar above its feet: a seat of height h lowers the avatar by SIT_H − h. */
const SIT_H = 0.8;
const MAX_PIXELS = 2560 * 1600;
const RADIUS = 0.45;
const NEAR = 8;
const QUESTION_TIME = 14;
const REVEAL_TIME = 5;


/** Mounts the campus in `container`: renderer, world, the viewer's avatar, bots and the local activity simulation. */
export function createCampus(container: HTMLElement, opts: CampusOptions): CampusHandle {
  const { theme, text } = opts;
  const C = theme.colors;
  // the 2D view runs the same simulation without WebGL: no renderer, the view draws on its own canvas
  const flat = theme.camera === "flat";
  const renderer = flat ? null : new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  if (renderer) {
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";
    container.appendChild(renderer.domElement);
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.background);
  if (theme.fog) scene.fog = new THREE.Fog(theme.fog.color, theme.fog.near, theme.fog.far);
  const hemi = new THREE.HemisphereLight(theme.hemi.sky, theme.hemi.ground, theme.hemi.intensity);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(theme.sun.color, theme.sun.intensity);
  const sunDir = new THREE.Vector3(...theme.sun.dir).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 });
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);

  const world = buildWorld(theme, opts.world);
  scene.add(world.root);

  // golden hour: warm sun, peach sky light, and motes of light drifting up over the Plaza
  let motes: THREE.Points | null = null;
  if (opts.golden) {
    sun.color.set("#ffcf94");
    sun.intensity = theme.sun.intensity * 1.15;
    hemi.color.set("#ffe2c4");
    hemi.groundColor.set("#9bb27a");
    if (!theme.sky) scene.background = new THREE.Color("#f2d7bd");
    if (scene.fog) (scene.fog as THREE.Fog).color.set("#f6dcc2");
    const count = 260;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) pos.set([rand(-34, 34), rand(0.4, 9), rand(-30, 34)], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#fff1c2", size: 0.22, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(motes);
  }

  const iso = theme.camera === "iso";
  const persp = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 400);
  const camera = iso ? ortho : persp;
  let yaw = 0, pitch = 0.42, dist = 11, zoom = 1;

  // ---- avatars --------------------------------------------------------------------------------------------------
  const me = new Avatar(theme, opts.me.name, opts.me.look);
  scene.add(me.root);
  let area: AreaId = opts.start?.area ?? "plaza";
  const showcase = !!opts.showcase;
  // people arriving at a room's fixed entrance stand a little apart, so their name tags do not sit on each other
  const spread = (x: number, z: number) => {
    const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 1.2;
    return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
  };
  const startAt = opts.start ?? { ...world.spawn.plaza, ...spread(world.spawn.plaza.x, world.spawn.plaza.z) };
  me.position.set(startAt.x, 0, startAt.z);
  me.root.rotation.y = opts.start?.yaw ?? world.spawn[area].yaw;
  if (!iso && opts.start?.yaw !== undefined) yaw = opts.start.yaw + Math.PI;

  const names = [...opts.bots.names];
  const bots: Bot[] = [];
  const addBot = (where: AreaId, role: Role) => {
    const a = new Avatar(theme, names.shift() ?? `#${bots.length}`, randomLook());
    a.setStatus(opts.bots.statuses?.[a.name] ?? "");
    const p = world.randomPoint(where, role === "arena" ? "arena" : undefined);
    a.position.set(p.x, 0, p.z);
    a.root.rotation.y = rand(0, Math.PI * 2);
    scene.add(a.root);
    const bot: Bot = { a, area: where, role, target: null, route: [], stuck: 0, wait: rand(0, 3), seat: null, pad: -1 };
    if (role === "lecture" || role === "study") {
      const free = world.seats.filter((s) => !s.taken && s.kind === role && (role === "lecture" || s.table < 2));
      const seat = pick(free);
      if (seat) {
        seat.taken = true;
        bot.seat = seat;
        a.position.set(seat.x, seat.h - SIT_H, seat.z);
        a.root.rotation.y = seat.yaw;
        a.sit(true);
      }
    }
    bots.push(bot);
  };
  const link = opts.link;
  // an empty cast leaves the offline world empty; only the design preview fills it
  if (!link && opts.bots.names.length > 0) {
    for (let i = 0; i < 12; i++) addBot("plaza", "wander");
    for (let i = 0; i < 5; i++) addBot("zone", "arena");
    for (let i = 0; i < 3; i++) addBot("zone", "lecture");
    for (let i = 0; i < 4; i++) addBot("zone", "study");
    for (let i = 0; i < 2; i++) addBot("zone", "wander");
  }
  // other people in the viewer's room, from the server; positions ease toward the latest the server sent
  const remotes = new Map<string, { a: Avatar; x: number; z: number; ry: number; seat: string; userId: string; status: string }>();
  /** Everyone else the viewer can see in this room: bots offline, people online. */
  const crowd = (): Avatar[] => (link ? [...remotes.values()].map((r) => r.a) : bots.filter((b) => b.area === area).map((b) => b.a));
  // whom the viewer muted or blocked, by account id (a bot's name offline); applied on this device only
  let muted: ReadonlySet<string> = new Set();
  let blocked: ReadonlySet<string> = new Set();
  /** The others the viewer can pick or see on the map: session id and account id with each avatar, blocked people left out. */
  const people = () => (link
    ? [...remotes].map(([id, r]) => ({ a: r.a, id, userId: r.userId, status: r.status }))
    : bots.filter((b) => b.area === area).map((b) => ({ a: b.a, id: b.a.name, userId: b.a.name, status: opts.bots.statuses?.[b.a.name] ?? "" }))
  ).filter((p) => !blocked.has(p.userId));
  const userIdOf = (a: Avatar) => {
    for (const r of remotes.values()) if (r.a === a) return r.userId;
    return a.name;
  };
  // a muted or blocked person's lines never become a bubble or a chat line
  const silenced = (a: Avatar) => a !== me && (muted.size > 0 || blocked.size > 0) && (muted.has(userIdOf(a)) || blocked.has(userIdOf(a)));
  const speak = (a: Avatar, line: string) => {
    if (silenced(a)) return;
    a.say(line);
    heard(a, line);
  };

  const showArea = (a: AreaId) => {
    world.areas.plaza.visible = a === "plaza";
    world.areas.zone.visible = a === "zone";
    bots.forEach((b) => (b.a.root.visible = b.area === a && !blocked.has(b.a.name)));
  };
  showArea(area);

  // ---- input ----------------------------------------------------------------------------------------------------
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };
  let clickTarget: THREE.Vector3 | null = null;
  // the way to the clicked spot round trees and buildings; the last waypoint is the spot itself
  let route: { x: number; z: number }[] = [];
  const grids: Partial<Record<AreaId, WalkGrid>> = {};
  const gridFor = (a: AreaId) => (grids[a] ??= a === "plaza"
    ? walkGrid(world.colliders.plaza, { minX: -41, maxX: 41, minZ: -41, maxZ: 41 }, (x, z) => Math.hypot(x, z) <= 39.6)
    : walkGrid(world.colliders.zone, { minX: ZX - 30, maxX: ZX + 30, minZ: -24, maxZ: 24 }, (x, z) => Math.abs(x - ZX) <= 29.2 && Math.abs(z) <= 23.2));
  let stuck = 0;
  const goTo = (x: number, z: number) => {
    clickTarget = new THREE.Vector3(x, 0, z);
    route = findPath(gridFor(area), me.position, { x, z }) ?? [{ x, z }];
    stuck = 0;
  };
  const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  const onKeyDown = (e: KeyboardEvent) => {
    if (typing(e) || showcase) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === "e") {
      if (hotspot) handle.useHotspot();
      else handle.toggleSit();
    }
    if (k === "h") handle.toggleHand();
    if (["1", "2", "3", "4"].includes(k)) handle.emote(["👋", "🎉", "👏", "❓"][Number(k) - 1]);
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const onBlur = () => keys.clear();

  const el: HTMLElement = renderer ? renderer.domElement : document.createElement("div");
  let drag: { x: number; y: number; moved: number } | null = null;
  // two fingers zoom the camera like the wheel does
  const pinch = pinchGesture((r) => {
    if (iso) zoom = Math.min(1.9, Math.max(0.55, zoom * r));
    else dist = Math.min(22, Math.max(5, dist / r));
  });
  const onPointerDown = (e: PointerEvent) => {
    if (showcase) return;
    pinch.down(e);
    drag = pinch.multi ? null : { x: e.clientX, y: e.clientY, moved: 0 };
    el.setPointerCapture(e.pointerId);
  };
  const onPointerCancel = (e: PointerEvent) => {
    pinch.up(e);
    drag = null;
  };
  const onPointerMove = (e: PointerEvent) => {
    pinch.move(e);
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (!iso) {
      yaw -= dx * 0.006;
      pitch = Math.min(1.1, Math.max(0.15, pitch + dy * 0.004));
    }
  };
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
  let onPick: ((p: PickedPerson, at: { x: number; y: number }) => void) | null = null;
  const shown = (o: THREE.Object3D | null) => {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  };
  /** The person under the pointer's ray, if any: only avatars near the ray are tested, so a click stays cheap. */
  const pickByRay = (at: { x: number; y: number }) => {
    if (!onPick) return false;
    const chest = new THREE.Vector3();
    const near = people().filter((p) => p.a.root.visible && ray.ray.distanceToPoint(chest.copy(p.a.position).setY(1)) < 2.5);
    const byRoot = new Map(near.map((p) => [p.a.root as THREE.Object3D, p]));
    for (const h of ray.intersectObjects(near.map((p) => p.a.root), true)) {
      if (!shown(h.object)) continue;
      let o: THREE.Object3D | null = h.object;
      while (o && !byRoot.has(o)) o = o.parent;
      const p = o && byRoot.get(o);
      if (!p) continue;
      onPick({ id: p.id, userId: p.userId, name: p.a.name, color: p.a.look.top, status: p.status }, at);
      return true;
    }
    return false;
  };
  const onPointerUp = (e: PointerEvent) => {
    const pinched = pinch.multi;
    pinch.up(e);
    if (pinched) drag = null;
    if (drag && drag.moved < 6) {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      const hit = new THREE.Vector3();
      // a click on someone opens their menu instead of walking there
      if (!pickByRay({ x: e.clientX, y: e.clientY }) && iso && ray.ray.intersectPlane(floor, hit)) goTo(hit.x, hit.z);
    }
    drag = null;
  };
  const onWheel = (e: WheelEvent) => {
    if (showcase) return;
    e.preventDefault();
    if (iso) zoom = Math.min(1.9, Math.max(0.55, zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    else dist = Math.min(22, Math.max(5, dist * (e.deltaY > 0 ? 1.08 : 0.92)));
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  el.addEventListener("pointerdown", onPointerDown);
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", onPointerUp);
  el.addEventListener("pointercancel", onPointerCancel);
  el.addEventListener("wheel", onWheel, { passive: false });

  const resize = () => {
    const w = container.clientWidth, h = container.clientHeight;
    // keep the drawing buffer near 2560×1600 pixels at most: a 4K window costs no more than a large laptop
    renderer?.setPixelRatio(Math.min(2, window.devicePixelRatio, Math.sqrt(MAX_PIXELS / Math.max(1, w * h))));
    renderer?.setSize(w, h, false);
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    persp.aspect = w / h;
    persp.updateProjectionMatrix();
    const v = w < 640 ? 30 : 24;
    Object.assign(ortho, { left: (-v * w) / h / 2, right: (v * w) / h / 2, top: v / 2, bottom: -v / 2 });
    ortho.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  // ---- activities (simulated locally until the campus service exists) -------------------------------------------
  const quiz = {
    index: 0, phase: "question" as "question" | "reveal", left: QUESTION_TIME, scores: new Map<string, number>(), drawn: -1,
    round: 0, lastGame: null as QuizGame | null, cancelled: 0,
    /** The viewer's pad per question of the current game, as judged at each reveal. */
    answers: new Map<number, number>(),
    /** The online phase and question last seen, to notice a new game starting. */
    step: "",
  };
  let mySeat: Seat | null = null;
  let transition = 0;
  let lastGoing: "hop" | "zone" | "plaza" = "hop";
  let pending: { area: AreaId; x: number; z: number; yaw: number } | null = null;
  // another Plaza channel the pending trip goes to (joining a friend there), by room id
  let pendingRoom: string | null = null;
  // the pending trip enters a zone or club (its room), rather than hopping within the one the viewer is in
  let pendingEnter = false;
  let blockedGate: { id: string; until: number } | null = null;
  let hotspot: Hotspot | null = null;
  let zoneId: string | null = opts.start?.area === "zone" ? (opts.zoneId ?? null) : null;
  // a club is shown through the zone area too; its title comes with the request to enter it
  const extraTitles = new Map<string, string>(opts.zoneId && opts.zoneTitle ? [[opts.zoneId, opts.zoneTitle]] : []);
  const zoneTitleOf = (id: string | null) => opts.world.zones.find((z) => z.id === id)?.label ?? (id && extraTitles.get(id)) ?? opts.world.zoneTitle;
  world.setZoneSign(zoneTitleOf(zoneId), opts.world.zoneSub);
  let chatterIn = rand(3, 6);
  let chatId = 0;
  let chatLog: CampusSnapshot["chat"] = [];
  const heard = (a: Avatar, text: string) => {
    if (a !== me && a.position.distanceTo(me.position) > 14) return;
    chatLog = [...chatLog.slice(-39), { id: ++chatId, name: a.name, color: a.look.top, text, me: a === me }];
  };
  const byId = (id: string) => (link && id === link.me() ? me : remotes.get(id)?.a);
  // the link outlives this world (a new view rebuilds the world, not the connection): every listener is taken back
  const unlisten: (() => void)[] = [];
  // delayed bot replies and reports; dispose clears them so none acts on a disposed scene
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  if (link) unlisten.push(link.on({
    chat: (from, _name, line) => {
      const a = byId(from);
      if (a) speak(a, line);
    },
    emote: (from, emoji) => byId(from)?.emote(emoji),
    quizResult: (r) => {
      quiz.answers.set(r.index, r.pad);
      if (r.correct) me.emote("🎉");
    },
    quizSummary: (g) => {
      const myId = link?.myUserId();
      quiz.lastGame = {
        myScore: g.score, correct: g.correct, answered: g.answered, total: g.total, rank: g.rank, players: g.players,
        podium: g.podium.map((p) => ({ name: p.userId === myId ? me.name : p.name, score: p.score, me: p.userId === myId })),
      };
      quiz.round += 1;
      quiz.answers.clear();
    },
    quizCancelled: () => {
      quiz.cancelled += 1;
      quiz.answers.clear();
    },
    denied: (what, reason, limit) => {
      denied = { what, reason, limit, n: (denied?.n ?? 0) + 1 };
    },
  }));
  let linkState: CampusSnapshot["link"] = link ? link.status() : "offline";
  let denied: CampusSnapshot["denied"] = null;
  if (link) unlisten.push(link.on({ status: (st) => (linkState = st === "offline" ? "offline" : st) }));
  // lecture slides from the server are images: loaded once, then drawn on the screen
  const slideImages = new Map<string, HTMLImageElement>();
  let slideDrawn = -1;
  let lockDrawn = false;
  let snapIn = 0;
  let paused = false;
  let walking = false;
  let elapsed = 0;

  /** The question on the board: the server's online, the demo's offline. */
  const curQ = () => {
    const nq = link?.quiz();
    if (nq) return { question: nq.question, options: nq.options, answer: nq.answer, index: nq.index, total: nq.total, phase: nq.phase, left: nq.left };
    // online with the room not read yet: no game, never the demo's, which is always running
    if (link) return { question: "", options: [] as string[], answer: -1, index: 0, total: 0, phase: "idle", left: 0 };
    const q = opts.quiz[quiz.index];
    return { question: q.question, options: q.options as string[], answer: q.answer, index: quiz.index, total: opts.quiz.length, phase: quiz.phase as string, left: quiz.left };
  };

  function drawBoard() {
    const q = curQ();
    if (link && q.phase !== "question" && q.phase !== "reveal") {
      world.board((ctx, w, h) => {
        ctx.fillStyle = C.screen;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.font = font(800, 46);
        ctx.textAlign = "center";
        ctx.fillText(text.waiting, w / 2, h / 2);
        ctx.textAlign = "left";
      });
      return;
    }
    world.board((ctx, w, h) => {
      ctx.fillStyle = C.screen;
      ctx.fillRect(0, 0, w, h);
      // no game yet (or none read): an empty screen, not "question 1 of 0"
      if (!q.total) return;
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = font(700, 34);
      ctx.fillText(text.question(q.index + 1, q.total), 40, 62);
      const secs = Math.ceil(q.left);
      ctx.textAlign = "right";
      ctx.fillStyle = q.phase === "question" ? (secs <= 3 ? C.pads[0] : C.accent) : C.pads[3];
      ctx.font = font(800, 54);
      ctx.fillText(q.phase === "question" ? `${secs}s` : text.answer("ABCD"[q.answer] ?? ""), w - 40, 72);
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.font = font(800, 50);
      wrap(ctx, q.question, w - 80, 2).forEach((l, i) => ctx.fillText(l, 40, 150 + i * 60));
      q.options.forEach((o, i) => {
        const x = 40 + (i % 2) * ((w - 100) / 2 + 20), y = 290 + Math.floor(i / 2) * 120;
        const bw = (w - 100) / 2;
        const dim = q.phase === "reveal" && i !== q.answer;
        ctx.globalAlpha = dim ? 0.3 : 1;
        ctx.fillStyle = C.pads[i];
        roundRect(ctx, x, y, bw, 96, 22);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = font(800, 38);
        ctx.fillText("ABCD"[i], x + 26, y + 62);
        ctx.font = font(700, 32);
        ctx.fillText(o, x + 78, y + 60, bw - 100);
        ctx.globalAlpha = 1;
      });
    });
  }

  function drawLiveScreen() {
    const l = link?.lecture();
    world.screen((ctx, w, h) => {
      ctx.fillStyle = "#1f2b57";
      ctx.fillRect(0, 0, w, h);
      const url = l?.live ? l.slides[l.slide] : undefined;
      const img = url ? slideImages.get(url) : undefined;
      if (img?.complete && img.naturalWidth) {
        const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
        ctx.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
      } else if (url && !img) {
        const im = new Image();
        im.crossOrigin = "anonymous";
        im.onload = () => { slideDrawn = -1; };
        im.src = url;
        slideImages.set(url, im);
      }
      ctx.fillStyle = "#ffffff";
      ctx.font = font(800, 54);
      if (!img?.naturalWidth) wrap(ctx, l?.live ? `${l.locked ? "🔒 " : ""}${l.title}` : "", w - 100, 2).forEach((line, i) => ctx.fillText(line, 50, 170 + i * 66));
      if (l?.live && l.slides.length) {
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        roundRect(ctx, w - 170, h - 70, 140, 44, 22);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = font(700, 24);
        ctx.textAlign = "center";
        ctx.fillText(`${l.slide + 1} / ${l.slides.length}`, w - 100, h - 40);
        ctx.textAlign = "left";
      }
    });
  }

  function drawScreen(slide: number) {
    if (link) return drawLiveScreen();
    const s = opts.slides[slide];
    world.screen((ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#1f2b57");
      g.addColorStop(1, "#3b2a6b");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = C.pads[0];
      roundRect(ctx, 40, 36, 190, 48, 24);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = font(800, 24);
      ctx.fillText(`● ${text.live}`, 62, 68);
      ctx.font = font(800, 64);
      wrap(ctx, s.title, w - 100, 2).forEach((l, i) => ctx.fillText(l, 50, 170 + i * 74));
      ctx.font = font(600, 36);
      s.bullets.forEach((b, i) => {
        ctx.fillStyle = C.accent;
        ctx.beginPath();
        ctx.arc(66, 318 + i * 62, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fillText(b, 92, 330 + i * 62, w - 140);
      });
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.font = font(600, 26);
      ctx.textAlign = "right";
      ctx.fillText(`${slide + 1} / ${opts.slides.length}`, w - 40, h - 34);
      ctx.textAlign = "left";
    });
  }



  function startQuestion() {
    quiz.phase = "question";
    quiz.left = QUESTION_TIME;
    const q = opts.quiz[quiz.index];
    bots.filter((b) => b.role === "arena").forEach((b) => {
      b.pad = Math.random() < 0.55 ? q.answer : Math.floor(Math.random() * 4);
      const mid = b.pad * (Math.PI / 2) + rand(0.25, Math.PI / 2 - 0.25);
      const r = rand(3, 7.5);
      b.target = { x: ARENA.x + Math.sin(mid) * r, z: ARENA.z + Math.cos(mid) * r };
      b.wait = rand(0.5, 6);
    });
  }

  function reveal() {
    quiz.phase = "reveal";
    quiz.left = REVEAL_TIME;
    const q = opts.quiz[quiz.index];
    const award = (name: string, pad: number) => {
      if (pad === q.answer) quiz.scores.set(name, (quiz.scores.get(name) ?? 0) + 100);
      else if (!quiz.scores.has(name)) quiz.scores.set(name, 0);
    };
    bots.filter((b) => b.role === "arena").forEach((b) => award(b.a.name, world.padAt(b.a.position.x, b.a.position.z)));
    if (area === "zone") {
      const pad = world.padAt(me.position.x, me.position.z);
      if (pad >= 0) {
        award(me.name, pad);
        quiz.answers.set(quiz.index, pad);
      }
      if (pad === q.answer) me.emote("🎉");
    }
    bots.filter((b) => b.role === "arena" && world.padAt(b.a.position.x, b.a.position.z) === q.answer && Math.random() < 0.6)
      .forEach((b) => b.a.emote(pick(["🎉", "👏", "😎"])));
  }

  function freeSeat() {
    if (mySeat) mySeat.taken = false;
    if (mySeat) link?.send("sit", { seat: "" });
    mySeat = null;
    me.sit(false);
    me.position.y = 0;
  }
  // the viewer sits at once; a seat the room refuses (taken meanwhile, out of reach) stands them back up
  if (link) unlisten.push(link.on({ sitDenied: (seat) => { if (mySeat && seatId(world.seats.indexOf(mySeat)) === seat) freeSeat(); } }));

  function nearestSeat() {
    let best: Seat | null = null, bd = 2.6;
    for (const s of world.seats) {
      if (s.taken || area !== "zone") continue;
      const d = Math.hypot(s.x - me.position.x, s.z - me.position.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  /** Pushes `p` out of obstacles; `step` (the move just made) lets a head-on walker slide round instead of sticking. */
  const collide = (p: THREE.Vector3, where: AreaId, step?: { x: number; z: number }) => {
    for (const c of world.colliders[where]) {
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz), min = c.r + RADIUS;
      if (d < min && d > 1e-4) {
        const nx = dx / d, nz = dz / d;
        p.x = c.x + nx * min;
        p.z = c.z + nz * min;
        if (step) {
          const len = Math.hypot(step.x, step.z);
          let tx = -nz, tz = nx;
          const along = tx * step.x + tz * step.z;
          if (along < 0) { tx = -tx; tz = -tz; }
          if (Math.abs(along) < len * 0.35) {
            p.x += tx * len * 0.8;
            p.z += tz * len * 0.8;
          }
        }
      }
    }
    world.clamp(where, p);
  };

  // where a click or the map is taking the viewer: a ring on the ground and a pin bobbing over it
  const marker = new THREE.Group();
  const markRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 32), new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, depthWrite: false }));
  markRing.rotation.x = -Math.PI / 2;
  const markPin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 4), theme.material(C.accent, true));
  markPin.rotation.x = Math.PI;
  marker.add(markRing, markPin);
  marker.visible = false;
  scene.add(marker);
  // over the interactive place in reach: a slowly turning gem
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), theme.material(C.accent, true));
  gem.visible = false;
  scene.add(gem);

  const hotspotLabel = (h: Hotspot) =>
    h.kind === "zone" ? (opts.world.zones.find((z) => z.id === h.zoneId)?.label ?? "") : opts.world.labels[h.kind];

  // ---- the frame loop -------------------------------------------------------------------------------------------
  const clock = new THREE.Clock();
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();
  let snapCamera = true;

  function frame() {
    const dt = Math.min(0.05, clock.getDelta());
    elapsed += dt;
    world.update(elapsed);
    if (motes) {
      const pos = motes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + dt * (0.25 + (i % 7) * 0.04);
        if (y > 9.5) y = 0.4;
        pos.setY(i, y);
        pos.setX(i, pos.getX(i) + Math.sin(elapsed * 0.6 + i) * dt * 0.15);
      }
      pos.needsUpdate = true;
    }

    // move the viewer
    let ix = 0, iz = 0;
    if (keys.has("w") || keys.has("arrowup")) iz += 1;
    if (keys.has("s") || keys.has("arrowdown")) iz -= 1;
    if (keys.has("d") || keys.has("arrowright")) ix += 1;
    if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
    ix += stick.x;
    iz += stick.y;
    const fwd = flat ? { x: 0, z: -1 } : iso ? { x: -Math.SQRT1_2, z: -Math.SQRT1_2 } : { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const right = { x: -fwd.z, z: fwd.x };
    let mx = fwd.x * iz + right.x * ix, mz = fwd.z * iz + right.z * ix;
    if (mx || mz) { clickTarget = null; route = []; }
    if (clickTarget) {
      let next = route[0] ?? clickTarget;
      mx = next.x - me.position.x;
      mz = next.z - me.position.z;
      // a corner is passed a little early so the walk flows; the destination is reached exactly
      if (Math.hypot(mx, mz) < (route.length > 1 ? 0.6 : 0.3)) {
        route.shift();
        next = route[0];
        if (next) {
          mx = next.x - me.position.x;
          mz = next.z - me.position.z;
        } else {
          clickTarget = null;
          mx = mz = 0;
        }
      }
    }
    const len = Math.hypot(mx, mz);
    walking = len > 0.01 && transition <= 0;
    const prev = me.position.clone();
    if (len > 0.01 && transition <= 0) {
      if (mySeat) freeSeat();
      // ease in only at the end of a walk, not at each corner of the way
      const k = clickTarget && route.length > 1 ? 1 : Math.min(1, len);
      const step = { x: (mx / len) * SPEED * k * dt, z: (mz / len) * SPEED * k * dt };
      me.position.x += step.x;
      me.position.z += step.z;
      me.face(mx, mz, dt);
      me.setSpeed(SPEED * k);
      collide(me.position, area, step);
      // a walk to a clicked spot that makes no headway (pressed against something) gives up instead of pushing on
      if (clickTarget) {
        stuck = me.position.distanceTo(prev) < SPEED * k * dt * 0.2 ? stuck + dt : 0;
        if (stuck > 1.2) { clickTarget = null; route = []; stuck = 0; }
      }
    } else me.setSpeed(0);

    // gates: open ones carry the viewer to another room, locked ones push back and explain why
    let gateNear: CampusSnapshot["gate"] = null;
    for (const g of world.gates) {
      if (g.area !== area) continue;
      const d = Math.hypot(g.x - me.position.x, g.z - me.position.z);
      const blocked = blockedGate?.id === g.id && blockedGate.until > elapsed;
      if (d < 7) gateNear = { label: g.label, sub: g.sub, locked: g.locked, blocked };
      if (d < 2.6 && transition <= 0) {
        if (g.locked) {
          me.position.copy(prev).lerp(new THREE.Vector3(g.x, 0, g.z), -0.6);
          collide(me.position, area);
          blockedGate = { id: g.id, until: elapsed + 2.5 };
          clickTarget = null;
        } else if (g.to) {
          pending = g.to;
          // leaving a zone comes out at that zone's own gate on the Plaza, facing the square
          const home = g.id === "back" ? world.hotspots.find((h) => h.zoneId === zoneId && h.gate) : undefined;
          if (home?.gate) pending = { area: "plaza", x: home.x, z: home.z, yaw: Math.atan2(home.x - home.gate.x, home.z - home.gate.z) };
          if (g.zoneId) {
            zoneId = g.zoneId;
            world.setZoneSign(g.label, opts.world.zoneSub);
          }
          transition = 0.9;
          lastGoing = pending!.area === area ? "hop" : pending!.area;
          snapIn = 0;
          clickTarget = null;
        }
      }
    }
    // the interactive place within reach, if any
    hotspot = null;
    if (transition <= 0 && !me.isSitting) {
      let best = Infinity;
      for (const h of world.hotspots) {
        if (h.area !== area) continue;
        const d = Math.hypot(h.x - me.position.x, h.z - me.position.z);
        if (d < h.r && d < best) { best = d; hotspot = h; }
      }
    }

    if (transition > 0) {
      transition -= dt;
      if (pending && transition < 0.45) {
        if (mySeat) freeSeat();
        if (me.hand) {
          me.raiseHand(false);
          link?.send("hand", { up: false });
        }
        // a quick hop within the room keeps the conversation; another room starts a new one
        const otherRoom = pending.area !== area || (!!link && !!pendingRoom) || pendingEnter;
        if (otherRoom) chatLog = [];
        if (link) {
          // a hop within the zone stays in its room, so voice and the connection carry on
          if (otherRoom) link.travel(pending.area, pending.area === "zone" ? zoneId : null, { x: pending.x, z: pending.z }, pendingRoom ?? undefined);
          else link.teleport(pending.x, pending.z);
          resetRemotePlayers(remotes, (r) => scene.remove(r.a.root), otherRoom);
        }
        pendingRoom = null;
        pendingEnter = false;
        area = pending.area;
        me.position.set(pending.x, 0, pending.z);
        me.root.rotation.y = pending.yaw;
        yaw = pending.yaw + Math.PI;
        pending = null;
        showArea(area);
        snapCamera = true;
      }
    }

    // bots
    for (const b of bots) {
      const d = b.a.position.distanceTo(me.position);
      if (b.seat) {
        b.a.setSpeed(0);
        b.a.update(dt, b.area === area ? d : Infinity, camera.position.distanceTo(b.a.position));
        continue;
      }
      if (b.wait > 0) {
        b.wait -= dt;
        b.a.setSpeed(0);
      } else {
        if (!b.target) {
          b.target = world.randomPoint(b.area, b.role === "arena" ? "arena" : undefined);
          // bots walk round things like the viewer's clicks do
          b.route = findPath(gridFor(b.area), b.a.position, b.target) ?? [];
          b.stuck = 0;
          if (!b.route.length) b.target = null;
        }
        const next = b.route[0] ?? b.target ?? b.a.position;
        const dx = next.x - b.a.position.x, dz = next.z - b.a.position.z;
        const l = Math.hypot(dx, dz);
        if (l < 0.4 && b.route.length > 1) b.route.shift();
        else if (l < 0.25 || !b.target) {
          b.target = null;
          b.route = [];
          b.wait = b.role === "arena" && quiz.phase === "question" ? 99 : rand(2, 7);
          b.a.setSpeed(0);
        } else {
          const sp = b.role === "arena" ? 3.6 : 2.2;
          const step = { x: (dx / l) * sp * dt, z: (dz / l) * sp * dt };
          b.a.position.x += step.x;
          b.a.position.z += step.z;
          b.a.face(dx, dz, dt);
          b.a.setSpeed(sp);
          const before = { x: b.a.position.x - step.x, z: b.a.position.z - step.z };
          collide(b.a.position, b.area, step);
          // pressed against something or someone: give up this walk and pick another after a pause
          b.stuck = Math.hypot(b.a.position.x - before.x, b.a.position.z - before.z) < sp * dt * 0.25 ? b.stuck + dt : 0;
          if (b.stuck > 1) {
            b.target = null;
            b.route = [];
            b.wait = rand(0.5, 2);
          }
        }
      }
      b.a.update(dt, b.area === area ? d : Infinity, camera.position.distanceTo(b.a.position));
    }
    if (link) {
      const seen = new Set<string>();
      const taken = new Set<string>();
      const voiceNow = useVoice.getState();
      const myMic = link.self()?.mic ?? "off";
      me.setVoice(myMic, myMic === "on" && voiceNow.speaking.has(link.me() ?? ""));
      for (const p of link.players()) {
        seen.add(p.id);
        if (p.seat) taken.add(p.seat);
        let r = remotes.get(p.id);
        if (!r) {
          r = { a: new Avatar(theme, p.name, p.look), x: p.x, z: p.z, ry: p.ry, seat: "", userId: p.userId, status: p.status };
          r.a.position.set(p.x, 0, p.z);
          scene.add(r.a.root);
          remotes.set(p.id, r);
        }
        r.x = p.x; r.z = p.z; r.ry = p.ry; r.status = p.status;
        const a = r.a;
        a.setStatus(p.status);
        a.root.visible = !blocked.has(p.userId);
        if (p.seat !== r.seat) {
          r.seat = p.seat;
          const s = world.seats[[...Array(world.seats.length).keys()].find((i) => seatId(i) === p.seat) ?? -1];
          a.sit(!!s);
          if (s) { a.position.set(s.x, s.h - SIT_H, s.z); a.root.rotation.y = s.yaw; }
          else a.position.y = 0;
        }
        if (a.hand !== p.hand) a.raiseHand(p.hand);
        a.setVoice(p.mic, voiceNow.speaking.has(p.id));
        if (!p.seat) {
          const dx = p.x - a.position.x, dz = p.z - a.position.z, d = Math.hypot(dx, dz);
          // far behind (a hop, a late join): jump; else ease along at walking pace
          if (d > 6) a.position.set(p.x, 0, p.z);
          else if (d > 0.02) {
            const k = Math.min(1, dt * 10);
            a.position.x += dx * k;
            a.position.z += dz * k;
            a.face(dx, dz, dt);
          }
          a.setSpeed(d > 0.05 ? Math.min(SPEED, d * 10) : 0);
        }
        a.update(dt, a.position.distanceTo(me.position), camera.position.distanceTo(a.position));
      }
      for (const [id, r] of remotes) {
        if (seen.has(id)) continue;
        scene.remove(r.a.root);
        r.a.dispose();
        remotes.delete(id);
      }
      world.seats.forEach((s, i) => { if (s !== mySeat) s.taken = taken.has(seatId(i)); });
      if (transition <= 0) link.move(me.position.x, me.position.z, me.root.rotation.y, me.isSitting);
    }
    me.update(dt, 0, Infinity);

    // quiz clock
    if (!link) quiz.left -= dt;
    if (!link && quiz.left <= 0) {
      if (quiz.phase === "question") reveal();
      else {
        quiz.index = (quiz.index + 1) % opts.quiz.length;
        if (quiz.index === 0) {
          // the demo's game summary, like the server's, is only for a viewer who answered at least once
          if (quiz.answers.size > 0) {
            const mine = quiz.scores.get(me.name) ?? 0;
            const ranked = [...quiz.scores.entries()].sort((a, b) => b[1] - a[1]);
            quiz.lastGame = {
              myScore: mine, correct: Math.round(mine / 100), answered: quiz.answers.size, total: opts.quiz.length,
              rank: ranked.filter(([, sc]) => sc > mine).length + 1, players: ranked.length,
              podium: ranked.slice(0, 3).map(([name, score]) => ({ name, score, me: name === me.name })),
            };
            quiz.round += 1;
          }
          quiz.scores.clear();
          quiz.answers.clear();
        }
        startQuestion();
      }
    }
    const myPad = area === "zone" ? world.padAt(me.position.x, me.position.z) : -1;
    const q = curQ();
    world.pads.forEach((p, i) => {
      const up = q.phase === "reveal" ? (i === q.answer ? 0.22 : -0.08) : i === myPad ? 0.1 : 0;
      p.position.y += (0.5 + up - p.position.y) * Math.min(1, dt * 8);
    });
    const secs = Math.ceil(q.left) + (q.phase === "reveal" ? 100 : q.phase === "question" ? 0 : 50) + q.index * 1000;
    if (secs !== quiz.drawn && area === "zone") {
      quiz.drawn = secs;
      drawBoard();
    }
    const ll = link?.lecture();
    const slide = link ? (ll?.live ? ll.slide : -2) : Math.floor(elapsed / 10) % opts.slides.length;
    const locked = !!ll?.live && ll.locked;
    if ((slide !== slideDrawn || locked !== lockDrawn) && area === "zone") {
      slideDrawn = slide;
      lockDrawn = locked;
      drawScreen(slide);
    }

    // ambient chatter from someone the viewer can see
    chatterIn -= dt;
    if (!link && chatterIn <= 0) {
      chatterIn = rand(3.5, 8);
      const near = bots.filter((b) => b.area === area && b.a.position.distanceTo(me.position) < 22);
      if (near.length) {
        const b = pick(near);
        if (Math.random() < 0.75) {
          speak(b.a, pick(opts.bots.lines));
        }
        else b.a.emote(pick(["👋", "😄", "🔥", "💡"]));
      }
    }

    // camera
    if (showcase) {
      // a slow tour round the Plaza, the world as the lobby's backdrop
      const a = elapsed * 0.06;
      look.set(0, 1.5, 2);
      if (iso) {
        camPos.set(30 + Math.sin(a) * 4, 30, 30 + Math.cos(a) * 4);
        const z = opts.showcaseZoom ?? 0.7;
        if (ortho.zoom !== z) { ortho.zoom = z; ortho.updateProjectionMatrix(); }
      } else camPos.set(Math.sin(a) * 30, 15, Math.cos(a) * 30);
    } else if (iso) {
      look.set(me.position.x, 0.8, me.position.z);
      camPos.set(look.x + 30, look.y + 30, look.z + 30);
      if (ortho.zoom !== zoom) {
        ortho.zoom = zoom;
        ortho.updateProjectionMatrix();
      }
    } else {
      look.set(me.position.x, 1.3, me.position.z);
      camPos.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    }
    if (snapCamera) {
      camera.position.copy(camPos);
      snapCamera = false;
    } else camera.position.lerp(camPos, Math.min(1, dt * 7));
    camera.lookAt(look);
    if (world.sky) world.sky.position.copy(camera.position);
    sun.position.copy(me.position).addScaledVector(sunDir, 60);
    sun.target.position.copy(me.position);

    marker.visible = !!clickTarget && !showcase;
    if (clickTarget) {
      marker.position.set(clickTarget.x, 0.08, clickTarget.z);
      const k = (elapsed * 1.4) % 1;
      markRing.scale.setScalar(0.8 + k * 0.6);
      (markRing.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
      markPin.position.y = 1.3 + Math.sin(elapsed * 4) * 0.15;
      markPin.rotation.y = elapsed * 2;
    }
    gem.visible = !!hotspot && !showcase;
    if (hotspot) {
      gem.position.set(hotspot.x, 3.4 + Math.sin(elapsed * 2.4) * 0.18, hotspot.z);
      gem.rotation.y = elapsed * 1.6;
    }
    if (!paused) {
      renderer?.render(scene, camera);
      opts.onFrame?.();
    }

    snapIn -= dt;
    if (snapIn <= 0) {
      snapIn = 0.15;
      const spot = world.spotAt(area, me.position.x, me.position.z);
      if (me.hand && spot !== "lecture") {
        me.raiseHand(false);
        // the room lowers it too, so the host's roster does not keep a hand that walked away
        link?.send("hand", { up: false });
      }
      const folk = people();
      const others = folk.map((p) => p.a);
      const nearby = folk
        .map((p) => ({ p, d: p.a.position.distanceTo(me.position) }))
        .filter((x) => x.d < NEAR)
        .sort((x, y) => x.d - y.d)
        .map(({ p }) => ({ id: p.id, userId: p.userId, name: p.a.name, color: p.a.look.top, status: p.status }));
      // the room refreshes its event every 30 s; live and "within the hour" are judged here, on every snapshot
      let event: CampusSnapshot["event"] = null;
      const ne = area === "zone" ? link?.event() : null;
      const now = Date.now();
      if (ne && ne.endsAt > now && ne.startsAt - now <= 3_600_000) {
        event = { ...ne, startsAt: new Date(ne.startsAt).toISOString(), endsAt: new Date(ne.endsAt).toISOString(), live: ne.startsAt <= now, courseTitle: ne.courseTitle || null };
      }
      // online the scores are keyed by account id; their names come from the people in the room
      const nq = link?.quiz();
      // a new online game starts at question 1: answers judged in the last one no longer apply
      const step = nq ? `${nq.phase}:${nq.index}` : "";
      if (step === "question:0" && quiz.step !== step) quiz.answers.clear();
      quiz.step = step;
      const myId = link?.myUserId() ?? me.name;
      const nameOf = (id: string) => (id === myId ? me.name : link ? (link.players().find((p) => p.userId === id)?.name ?? "…") : id);
      const scores = nq ? nq.scores : quiz.scores;
      const board = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
      const dots = [...others.map((a) => ({ x: a.position.x, z: a.position.z, color: a.look.top, me: false })), { x: me.position.x, z: me.position.z, color: me.look.top, me: true }];
      const bounds = area === "plaza" ? { minX: -42, maxX: 42, minZ: -42, maxZ: 42 } : { minX: ZX - 30, maxX: ZX + 30, minZ: -24, maxZ: 24 };
      opts.onSnapshot({
        area,
        spot,
        at: { x: me.position.x, z: me.position.z },
        facing: me.root.rotation.y,
        camYaw: flat ? 0 : iso ? Math.PI / 4 : yaw,
        target: clickTarget ? { x: clickTarget.x, z: clickTarget.z } : null,
        hotspot: hotspot ? { id: hotspot.id, kind: hotspot.kind, zoneId: hotspot.zoneId } : null,
        zoneId,
        moving: walking,
        dots,
        bounds,
        chat: chatLog,
        // the channel the Plaza's room says; 0 online until it does
        channel: link ? (link.channel() ?? 0) : 1,
        // `others` holds only the players near the viewer; the room counts everyone
        online: link ? (link.online() ?? others.length + 1) : area === "plaza" ? 23 + others.length : others.length + 1,
        capacity: area === "plaza" ? 150 : link?.capacity() ?? 40,
        nearby,
        gate: gateNear,
        transition: transition > 0,
        // kept after the trip so the overlay's words do not change while it fades out
        going: lastGoing,
        link: linkState,
        sitting: me.isSitting,
        canSit: !me.isSitting && !!nearestSeat(),
        hand: me.hand,
        quiz: {
          read: !link || Boolean(link.quiz()), index: q.index, total: q.total, question: q.question, options: q.options, phase: q.phase === "reveal" || q.phase === "question" ? q.phase : "idle",
          left: Math.max(0, q.left), myPad, answer: q.answer, myScore: scores.get(myId) ?? 0,
          myAnswer: q.phase === "reveal" ? (quiz.answers.get(q.index) ?? -1) : -1,
          leaderboard: board.map(([id, score]) => ({ name: nameOf(id), score, me: id === myId })),
          round: quiz.round,
          lastGame: quiz.lastGame,
          cancelled: quiz.cancelled,
        },
        denied,
        lecture: link ? {
          live: !!ll?.live,
          slide: Math.max(0, ll?.slide ?? 0), total: ll?.slides.length ?? 0, title: ll?.live ? ll.title : "",
          viewers: world.seats.filter((s) => s.kind === "lecture" && s.taken).length,
          hands: crowd().filter((a) => a.hand).length + (me.hand ? 1 : 0),
          videoUrl: ll?.live ? ll.videoUrl : "", playing: !!ll?.live && ll.playing, position: ll?.live ? ll.position : 0,
          hasVideo: !!ll?.live && ll.hasVideo, locked: !!ll?.live && ll.locked, courseId: ll?.courseId ?? "", courseTitle: ll?.courseTitle ?? "",
        } : {
          live: true, slide, total: opts.slides.length, title: opts.slides[slide].title,
          viewers: world.seats.filter((s) => s.kind === "lecture" && s.taken).length,
          hands: me.hand ? 1 : 0,
          videoUrl: "", playing: false, position: 0, hasVideo: false, locked: false, courseId: "", courseTitle: "",
        },
        event,
      });
    }
  }

  if (!link) startQuestion();
  // a world rebuilt around a viewer who is already in that room keeps the room
  else if (!link.isIn(area, area === "zone" ? zoneId : null)) link.travel(area, area === "zone" ? zoneId : null, { x: me.position.x, z: me.position.z });
  let raf = 0;
  const loop = () => {
    frame();
    raf = requestAnimationFrame(loop);
  };
  if (renderer) renderer.setAnimationLoop(frame);
  else raf = requestAnimationFrame(loop);

  // offline the bots stand in for the room's answers about people, so the demo world and previews behave like a room
  const local: Partial<PeopleEvents>[] = [];
  const tell = <K extends keyof PeopleEvents>(k: K, ...args: Parameters<PeopleEvents[K]>) =>
    local.forEach((l) => (l[k] as ((...a: Parameters<PeopleEvents[K]>) => void) | undefined)?.(...args));
  const demoBans: BannedUser[] = [];
  const demoHost = (type: string, p?: { sessionId?: unknown; userId?: unknown }) => {
    if (type === "members") {
      tell("members", bots.filter((b) => b.area === area).map((b) => ({
        id: b.a.name, userId: b.a.name, name: b.a.name, color: b.a.look.top,
        seat: b.seat ? seatId(world.seats.indexOf(b.seat)) : "", hand: b.a.hand, handAt: null, host: false,
      })));
    } else if (type === "kick" || type === "ban") {
      const i = bots.findIndex((b) => b.a.name === (type === "kick" ? p?.sessionId : p?.userId));
      if (i < 0) return;
      const [b] = bots.splice(i, 1);
      if (b.seat) b.seat.taken = false;
      scene.remove(b.a.root);
      b.a.dispose();
      if (type === "ban") demoBans.unshift({ userId: b.a.name, name: b.a.name, bannedAt: new Date().toISOString() });
    } else if (type === "unban") {
      const i = demoBans.findIndex((u) => u.userId === p?.userId);
      if (i >= 0) demoBans.splice(i, 1);
    }
    if (type === "bans" || type === "ban" || type === "unban") tell("bans", { ok: true, users: [...demoBans] });
  };

  const handle: CampusHandle = {
    say(t) {
      const msg = t.trim();
      if (!msg) return;
      // online the server echoes the line to everyone in earshot, the viewer included
      if (link) return link.send("chat", { text: msg });
      me.say(msg);
      heard(me, msg);
      const near = bots.filter((b) => b.area === area && b.a.position.distanceTo(me.position) < 10);
      if (near.length && Math.random() < 0.8) {
        const b = pick(near);
        later(() => speak(b.a, pick(opts.bots.replies)), rand(1100, 2400));
      }
    },
    emote(e) {
      if (link) return link.send("emote", { emoji: e });
      me.emote(e);
      bots.filter((b) => b.area === area && b.a.position.distanceTo(me.position) < 9 && Math.random() < 0.35)
        .forEach((b) => later(() => b.a.emote(e), rand(300, 1200)));
    },
    toggleSit() {
      if (mySeat) return freeSeat();
      const s = nearestSeat();
      if (!s) return;
      s.taken = true;
      mySeat = s;
      link?.send("sit", { seat: seatId(world.seats.indexOf(s)) });
      me.position.set(s.x, s.h - SIT_H, s.z);
      me.root.rotation.y = s.yaw;
      me.sit(true);
    },
    toggleHand() {
      me.raiseHand(!me.hand);
      link?.send("hand", { up: me.hand });
    },
    setStick(x, y) {
      stick.x = x;
      stick.y = y;
    },
    walkTo(x, z) {
      if (!showcase) goTo(x, z);
    },
    screenGates() {
      const w = container.clientWidth, h = container.clientHeight;
      const v = new THREE.Vector3();
      return world.gates.filter((g) => g.area === area).map((g) => {
        v.set(g.x, 7.2, g.z).project(camera);
        return { id: g.id, label: g.label, sub: g.sub, locked: g.locked, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, visible: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 };
      });
    },
    teleport(x, z) {
      if (showcase || transition > 0) return;
      const at = new THREE.Vector3(x, 0, z);
      world.clamp(area, at);
      pending = { area, x: at.x, z: at.z, yaw: me.root.rotation.y };
      transition = 0.9;
      lastGoing = pending!.area === area ? "hop" : pending!.area;
      snapIn = 0;
      clickTarget = null;
      route = [];
    },
    setStatus(text, tell = true) {
      me.setStatus(text);
      if (tell) link?.send("status:set", { text });
    },
    joinPlaza(roomId, x, z) {
      if (showcase || transition > 0) return;
      const to = new THREE.Vector3(x, 0, z);
      world.clamp("plaza", to);
      pending = { area: "plaza", x: to.x, z: to.z, yaw: me.root.rotation.y };
      pendingRoom = roomId;
      transition = 0.9;
      lastGoing = area === "plaza" ? "hop" : "plaza";
      snapIn = 0;
      clickTarget = null;
      route = [];
    },
    leaveZone() {
      if (showcase || transition > 0 || area !== "zone") return;
      const home = world.hotspots.find((h) => h.zoneId === zoneId && h.gate);
      pending = home?.gate
        ? { area: "plaza", x: home.x, z: home.z, yaw: Math.atan2(home.x - home.gate.x, home.z - home.gate.z) }
        : { area: "plaza", ...world.spawn.plaza };
      transition = 0.9;
      lastGoing = pending!.area === area ? "hop" : pending!.area;
      snapIn = 0;
      clickTarget = null;
      route = [];
    },
    enterZone(id, title, at) {
      if (title) extraTitles.set(id, title);
      if (showcase || transition > 0) return;
      zoneId = id;
      world.setZoneSign(zoneTitleOf(id), opts.world.zoneSub);
      const door = at ?? spread(ZX, 12);
      const to = new THREE.Vector3(door.x, 0, door.z);
      world.clamp("zone", to);
      pending = { area: "zone", x: to.x, z: to.z, yaw: Math.PI };
      pendingEnter = true;
      transition = 0.9;
      lastGoing = pending!.area === area ? "hop" : pending!.area;
      snapIn = 0;
      clickTarget = null;
    },
    host(type, payload) {
      if (link) link.send(type, payload);
      else demoHost(type, payload as { sessionId?: unknown; userId?: unknown } | undefined);
    },
    listen(h) {
      if (link) return link.on(h);
      local.push(h);
      return () => {
        const i = local.indexOf(h);
        if (i >= 0) local.splice(i, 1);
      };
    },
    report(targetId, reason, note) {
      if (link) link.send("report", { targetId, reason, note });
      else later(() => tell("report", true), 400);
    },
    notify(type, payload) {
      link?.send(type, payload);
    },
    setHidden(h) {
      muted = h.muted;
      blocked = h.blocked;
      bots.forEach((b) => (b.a.root.visible = b.area === area && !blocked.has(b.a.name)));
      remotes.forEach((r) => (r.a.root.visible = !blocked.has(r.userId)));
    },
    onPersonPick(cb) {
      onPick = cb;
    },
    pickFlat(x, z, at) {
      if (!onPick || showcase) return false;
      // a figure is drawn upward from its feet: about 0.5 either side and 1.8 above the base on screen
      const hit = people()
        .filter((p) => Math.abs(p.a.position.x - x) < 0.55 && z > p.a.position.z - (p.a.isSitting ? 1.3 : 1.85) && z < p.a.position.z + 0.25)
        .sort((a, b) => b.a.position.z - a.a.position.z)[0];
      if (!hit) return false;
      onPick({ id: hit.id, userId: hit.userId, name: hit.a.name, color: hit.a.look.top, status: hit.status }, at);
      return true;
    },
    online: !!link,
    me: () => link?.me() ?? null,
    roomId: () => link?.roomId() ?? null,
    sessionRows: () => link?.sessionRows() ?? null,
    micOf: (id) => link?.players().find((p) => p.id === id)?.mic ?? "off",
    useHotspot() {
      if (hotspot && !showcase) opts.onHotspot?.(hotspot);
    },
    flatState() {
      const q = curQ();
      const ll = link?.lecture();
      const slide = link ? Math.max(0, ll?.slide ?? 0) : Math.floor(elapsed / 10) % opts.slides.length;
      const voiceNow = useVoice.getState();
      const mics = new Map(link?.players().map((p) => [p.id, p.mic]) ?? []);
      const micOf = (id: string | null, mic: "off" | "on" | "muted" | undefined) =>
        !mic || mic === "off" ? undefined : mic === "on" && id && voiceNow.speaking.has(id) ? "speaking" as const : mic;
      const person = (a: Avatar, isMe: boolean, mic?: FlatPerson["mic"]) => {
        // proximity chat: far bubbles are not heard, as in 3D
        const near = isMe || a.position.distanceTo(me.position) < 14;
        const sp = a.speech;
        return {
          id: isMe ? "me" : `${a.name}#${a.root.id}`, name: a.name, look: a.look, x: a.position.x, z: a.position.z, facing: a.root.rotation.y,
          moving: a.moving, sitting: a.isSitting, hand: a.hand, me: isMe, bubble: near ? sp.bubble : null, emote: sp.emote, mic,
        };
      };
      return {
        area,
        t: elapsed,
        people: [...people().map((p) => person(p.a, false, micOf(p.id, mics.get(p.id)))), person(me, true, micOf(link?.me() ?? null, link?.self()?.mic))],
        target: clickTarget ? { x: clickTarget.x, z: clickTarget.z } : null,
        hotspot: hotspot ? { id: hotspot.id, x: hotspot.x, z: hotspot.z, label: hotspotLabel(hotspot) } : null,
        copy: { zoneTitle: zoneTitleOf(zoneId), zoneSub: opts.world.zoneSub, notice: opts.world.notice },
        gates: world.gates.filter((g) => g.area === area).map((g) => ({ id: g.id, x: g.x, z: g.z, yaw: g.yaw, label: g.label, sub: g.sub, locked: g.locked })),
        seats: area === "zone" ? world.seats.map((s) => ({ x: s.x, z: s.z, kind: s.kind, taken: s.taken })) : [],
        quiz: { phase: q.phase === "reveal" ? "reveal" : "question", answer: q.answer, left: Math.max(0, q.left), question: q.question, index: q.index, total: q.total },
        lecture: link
          ? { slide, total: ll?.slides.length ?? 0, title: ll?.live ? ll.title : "", bullets: [] }
          : { slide, total: opts.slides.length, title: opts.slides[slide].title, bullets: opts.slides[slide].bullets },
      };
    },
    flatProps(a) {
      return world.props[a];
    },
    setPaused(p) {
      paused = p;
    },
    dispose() {
      renderer?.setAnimationLoop(null);
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      unlisten.forEach((stop) => stop());
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerCancel);
      el.removeEventListener("wheel", onWheel);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m: THREE.Material & { map?: THREE.Texture | null }) => {
            m.map?.dispose();
            m.dispose();
          });
        }
      });
      renderer?.dispose();
      el.remove();
    },
  };
  return handle;
}
