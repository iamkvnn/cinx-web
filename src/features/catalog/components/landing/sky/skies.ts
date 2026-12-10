import { sunAt, sunCrossings } from "./sun";

/** The hill's stills come in five lights; each sky keyframe maps to one. */
export type Light = "dawn" | "day" | "golden" | "dusk" | "night";

export interface SkyKey {
  /** photo at /landing/sky/<key>.webp; "night" is drawn, not photographed */
  key: string;
  /** the sun elevation the photo belongs to; "noon" is the day's highest sun */
  el: number;
  afternoon: boolean;
  /** brightness behind the hero copy (tools/landing-3d/skycrop.py), which picks the copy's palette */
  lum: number;
  /** average colour of the photo's top and of its horizon, sRGB 0–1 */
  top: [number, number, number];
  hor: [number, number, number];
  light: Light;
}

const NIGHT: SkyKey = { key: "night", el: -12, afternoon: true, lum: 0.14, top: [0.05, 0.05, 0.15], hor: [0.08, 0.08, 0.12], light: "night" };

/** In order through the day, night at both ends. Values from skycrop.py (tools/landing-3d/README.md). */
export const SKIES: SkyKey[] = [
  NIGHT,
  { key: "dawn", el: -7, afternoon: false, lum: 0.6, top: [0.42, 0.45, 0.67], hor: [0.59, 0.53, 0.62], light: "dawn" },
  { key: "sunrise", el: 1, afternoon: false, lum: 0.72, top: [0.39, 0.61, 0.8], hor: [0.64, 0.56, 0.54], light: "golden" },
  { key: "morning", el: 25, afternoon: false, lum: 0.52, top: [0.47, 0.54, 0.59], hor: [0.54, 0.61, 0.6], light: "day" },
  { key: "noon", el: 90, afternoon: false, lum: 0.44, top: [0.46, 0.51, 0.67], hor: [0.54, 0.55, 0.63], light: "day" },
  { key: "afternoon", el: 40, afternoon: true, lum: 0.68, top: [0.47, 0.53, 0.67], hor: [0.81, 0.83, 0.77], light: "day" },
  { key: "golden", el: 14, afternoon: true, lum: 0.58, top: [0.41, 0.48, 0.61], hor: [0.92, 0.89, 0.7], light: "golden" },
  { key: "sunset", el: 3, afternoon: true, lum: 0.67, top: [0.63, 0.61, 0.57], hor: [0.42, 0.45, 0.43], light: "golden" },
  { key: "dusk", el: -1.5, afternoon: true, lum: 0.58, top: [0.62, 0.61, 0.74], hor: [0.84, 0.7, 0.4], light: "dusk" },
  { key: "bluehour", el: -6, afternoon: true, lum: 0.3, top: [0.33, 0.45, 0.7], hor: [0.3, 0.35, 0.49], light: "dusk" },
  NIGHT,
];

/** The hour each key falls on for `date`. */
export function skyTimes(date = new Date()) {
  const { noon, cross } = sunCrossings(date);
  const times = SKIES.map((s, i) => (i === 0 ? -1 : s.key === "noon" ? noon : cross(s.el, s.afternoon)));
  times[times.length - 1] = Math.max(times[times.length - 1], times[times.length - 2] + 0.3);
  return times;
}

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type Palette = "day" | "dusk" | "night";
export type Greeting = "night" | "dawn" | "dusk" | "morning" | "noon" | "afternoon";

/** Everything the page needs to know about the sky at one hour. */
export interface SkyState {
  hour: number;
  sun: ReturnType<typeof sunAt>;
  /** the photo before and after, and how far the change has gone (0–1) */
  a: SkyKey;
  b: SkyKey;
  f: number;
  /** full daylight on the island, dark night, the twilight in between, the lamps' level, a low sun */
  day: number;
  night: number;
  twilight: number;
  lit: number;
  low: number;
  palette: Palette;
  greeting: Greeting;
  /** the two stills' lights and how far the second has faded in (0 when both are the same) */
  lights: [Light, Light];
  lightF: number;
  top: [number, number, number];
}

export function skyAt(hour: number, times: number[], date = new Date()): SkyState {
  let i = 0;
  while (i < times.length - 2 && hour >= times[i + 1]) i++;
  const a = SKIES[i], b = SKIES[i + 1], ta = times[i], tb = times[i + 1];
  // each photo holds around its moment; the change happens across the middle of the gap (night holds until just before dawn)
  const mid = i === 0 ? tb - 0.35 : (ta + tb) / 2;
  const fade = i === 0 ? 0.5 : Math.min(0.5, (tb - ta) * 0.55);
  const f = hour < ta ? 0 : smooth(hour, mid - fade / 2, mid + fade / 2);
  const sun = sunAt(hour, date);
  const el = sun.el;
  const lum = a.lum + (b.lum - a.lum) * f;
  const greeting: Greeting = el < -7 ? "night" : el < 2 ? (hour < 12 ? "dawn" : "dusk") : hour < 11 ? "morning" : hour < 15.5 ? "noon" : "afternoon";
  return {
    hour,
    sun,
    a,
    b,
    f,
    day: smooth(el, -3, 12),
    night: 1 - smooth(el, -15, -4),
    twilight: smooth(el, -12, -1) * (1 - smooth(el, 4, 14)),
    lit: 1 - smooth(el, -6, 2),
    low: 1 - smooth(el, 2, 20),
    palette: lum > 0.42 ? "day" : lum > 0.22 ? "dusk" : "night",
    greeting,
    lights: [a.light, b.light],
    lightF: a.light === b.light ? 0 : f,
    top: a.top.map((v, j) => v + (b.top[j] - v) * f) as [number, number, number],
  };
}
