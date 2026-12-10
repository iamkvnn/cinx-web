import { create } from "zustand";

/** Account id → the name they had when the viewer acted, so the "Đã chặn" list can name people who left. */
export type HiddenPeople = Record<string, string>;

const KEY = "cinx.campus.moderation";
// a bound on what one device keeps; the oldest entries go first
const MAX = 300;

interface Stored { muted: HiddenPeople; blocked: HiddenPeople }

function read(viewer: string): Stored {
  try {
    const raw = JSON.parse(localStorage.getItem(`${KEY}.${viewer}`) ?? "null") as Partial<Stored> | null;
    const clean = (v: unknown): HiddenPeople => (v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === "string")) : {});
    return { muted: clean(raw?.muted), blocked: clean(raw?.blocked) };
  } catch {
    return { muted: {}, blocked: {} };
  }
}

function write(viewer: string | null, s: Stored) {
  if (!viewer) return;
  try {
    localStorage.setItem(`${KEY}.${viewer}`, JSON.stringify(s));
  } catch {
    // storage blocked or full: the choice lasts for this visit
  }
}

const drop = (list: HiddenPeople, userId: string) => {
  const next = { ...list };
  delete next[userId];
  return next;
};
const add = (list: HiddenPeople, userId: string, name: string): HiddenPeople =>
  Object.fromEntries([...Object.entries(drop(list, userId)), [userId, name]].slice(-MAX));

interface ModerationState extends Stored {
  /** The signed-in viewer the lists belong to; null keeps them in memory only. */
  viewer: string | null;
  load: (viewer: string | null) => void;
  setMuted: (userId: string, name: string, on: boolean) => void;
  setBlocked: (userId: string, name: string, on: boolean) => void;
}

/**
 * Who the viewer muted (their chat lines and bubbles are hidden) and blocked (their avatar, emotes and chat too), per
 * signed-in viewer on this device. Nobody else is told; the campus service never sees these lists.
 */
export const useModeration = create<ModerationState>()((set, get) => ({
  viewer: null,
  muted: {},
  blocked: {},
  load: (viewer) => {
    if (viewer === get().viewer) return;
    set({ viewer, ...(viewer ? read(viewer) : { muted: {}, blocked: {} }) });
  },
  setMuted: (userId, name, on) => {
    const { viewer, muted, blocked } = get();
    const next = { muted: on ? add(muted, userId, name) : drop(muted, userId), blocked };
    set(next);
    write(viewer, next);
  },
  setBlocked: (userId, name, on) => {
    const { viewer, muted, blocked } = get();
    const next = { muted, blocked: on ? add(blocked, userId, name) : drop(blocked, userId) };
    set(next);
    write(viewer, next);
  },
}));

/** A name folded for search: lower case, without Vietnamese marks, so "thao" finds "Thảo". */
export const foldName = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/gi, "d").toLowerCase().trim();
