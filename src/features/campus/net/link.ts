import { Client, CloseCode, type Room } from "@colyseus/sdk";
import type { AvatarLook } from "../scene/look";
import { normalizeLook } from "../scene/look";
import { ZX, type AreaId } from "../scene/world";

/** Someone else in the room, in the world's coordinates (a zone's room is centred at 0; the world puts it at ZX). */
export interface NetPlayer {
  id: string;
  userId: string;
  name: string;
  look: AvatarLook;
  x: number;
  z: number;
  ry: number;
  sitting: boolean;
  seat: string;
  hand: boolean;
  /** Their status line, "" for none. */
  status: string;
  /** Their microphone: `on`, `off`, or `muted` by the host. */
  mic: VoiceMic;
  /** The id of the session they are in, "" for none. */
  session: string;
}

export type VoiceMic = "off" | "on" | "muted";
const micOf = (v: unknown): VoiceMic => (v === "on" || v === "muted" ? v : "off");

/** The viewer's own avatar as the room holds it, in the world's coordinates. */
export interface NetSelf { x: number; z: number; activity: string; mic: VoiceMic }

export interface NetQuiz {
  phase: "idle" | "question" | "reveal" | "done";
  index: number;
  total: number;
  question: string;
  options: string[];
  left: number;
  /** -1 until the reveal. */
  answer: number;
  scores: Map<string, number>;
}

/** `position` is the room's playback second; the server advances it once a second while `playing`. */
export interface NetLecture { live: boolean; title: string; videoUrl: string; hasVideo: boolean; locked: boolean; courseId: string; courseTitle: string; slides: string[]; slide: number; playing: boolean; position: number }
/** A zone's live event, or its next one within a day; times are epoch milliseconds. */
/** `courseTitle` is "" when the event is for all of the owner's learners. */
export interface NetEvent { id: string; title: string; kind: "quiz" | "lecture" | "meetup"; startsAt: number; endsAt: number; courseTitle: string }

export interface QuizSummary {
  correct: number;
  answered: number;
  total: number;
  score: number;
  /** Null when the owner's plan has no leaderboard; ties share a rank. */
  rank: number | null;
  players: number;
  /** Top three by account id; empty without a leaderboard. */
  podium: { userId: string; name: string; score: number }[];
}

/** One person in the host's roster (the room's `members` answer): everyone connected, near or not. */
export interface RosterPlayer {
  /** The room's session id: what `kick` and `report` take. */
  id: string;
  userId: string;
  name: string;
  color: string;
  /** The seat id taken (`lecture:r:c`, `study:t:n`), or "" when standing. */
  seat: string;
  hand: boolean;
  /** When the hand went up (epoch ms on the server); null while it is down. The server lists hands in this order. */
  handAt: number | null;
  host: boolean;
  /** Absent offline. */
  mic?: VoiceMic;
}

/** One ban of a club, as the owner's list shows it; `name` is "" when the ban kept none. */
export interface BannedUser { userId: string; name: string; bannedAt: string }

export type LinkStatus = "connecting" | "live" | "reconnecting" | "offline";

/** The room the viewer is in, as the engine reads it every frame and talks to it. */
export interface CampusLink {
  status: () => LinkStatus;
  /** Leaves the current room and joins the one for `area` (a zone or a club by id, a Plaza channel by `plazaRoom`), standing at (x, z) once in. */
  travel: (area: AreaId, zoneId: string | null, at: { x: number; z: number }, plazaRoom?: string) => void;
  me: () => string | null;
  /** The viewer's account id as the room knows it (quiz scores are keyed by it). */
  myUserId: () => string | null;
  players: () => NetPlayer[];
  /** The viewer's own avatar as the room holds it; null outside a room. */
  self: () => NetSelf | null;
  quiz: () => NetQuiz | null;
  lecture: () => NetLecture | null;
  /** The zone's scheduled event from the room; null in the Plaza, a club, or when nothing is due within a day. */
  event: () => NetEvent | null;
  /** The room's seats from the owner's plan (zone, club); null in the Plaza, whose size is fixed. */
  capacity: () => number | null;
  /** Everyone connected to the room, near or not; null until the room says. */
  online: () => number | null;
  /** The Plaza channel the viewer is in, as its room says; null elsewhere or until it says. */
  channel: () => number | null;
  move: (x: number, z: number, ry: number, sitting: boolean) => void;
  teleport: (x: number, z: number) => void;
  send: (type: string, payload?: unknown) => void;
  /** The viewer's new look: told to the room they are in (`look:set`, at most one per 2 s) and worn into the next. */
  setLook: (look: AvatarLook) => void;
  /** The id of the room the viewer is in; null between rooms. */
  roomId: () => string | null;
  /** True when the viewer is in the room of that area (and of that zone or club): a rebuilt world takes the room as it is. */
  isIn: (area: AreaId, zoneId: string | null) => boolean;
  /** The room's public sessions as last listed; null until the room has said. */
  sessionRows: () => NetSessionRow[] | null;
  /** Lines said within earshot, emotes, and this viewer's quiz results and summary; returns a function that stops listening. */
  on: (handlers: Partial<LinkEvents>) => () => void;
  dispose: () => void;
}

export interface LinkEvents {
  chat: (from: string, name: string, text: string) => void;
  emote: (from: string, emoji: string) => void;
  quizResult: (r: { index: number; pad: number; correct: boolean; score: number }) => void;
  /** The viewer's own game summary; the server sends it only to those who answered at least once. */
  quizSummary: (s: QuizSummary) => void;
  /** The host stopped a game the viewer was playing. */
  quizCancelled: () => void;
  /** The room refused one of the host's commands; `limit` is the plan's monthly games when the reason is `quota`. */
  denied: (what: "quiz" | "lecture", reason: string, limit: number | null) => void;
  status: (s: LinkStatus) => void;
  /** The room refused the viewer at the door; `reason` is the server's key (`no-course`, `full`, `banned`…). */
  refused: (area: AreaId, zoneId: string | null, reason: string) => void;
  /** A zone or club ended the visit: the host removed or banned the viewer, or the connection was lost for good. */
  ejected: (area: AreaId, zoneId: string | null, why: Ejection) => void;
  /** The room refused a seat the viewer already sat down on; `reason` is `taken`, `reach` or `unknown`. */
  sitDenied: (seat: string, reason: string) => void;
  /** The host's roster, answering `members`; only the room's host ever gets one. */
  members: (players: RosterPlayer[]) => void;
  /** The club owner's ban list, answering `bans` and after each ban or unban; `ok` false when it could not be read. */
  bans: (r: { ok: boolean; users: BannedUser[] }) => void;
  /** Whether the room stored the viewer's report. */
  report: (ok: boolean) => void;
  /** Someone posted a thread on the place's board. */
  threadNew: (n: { threadId: string; title: string; authorName: string }) => void;
  /** Someone replied to a thread on the place's board. */
  threadReply: (n: { threadId: string; authorName: string }) => void;
  /** Someone in the zone asked a question in one of its owner's courses (never the question itself). */
  qnaAsked: (n: { name: string; courseTitle: string }) => void;
  /** The viewer is in a new room (`roomId`); voice joins that room's channel. */
  joined: (roomId: string) => void;
  /** The room's answer to `voice:join`: where and how to join its voice channel. */
  voiceToken: (t: { url: string; token: string; earshot: number | null }) => void;
  /** The room has no voice (not configured, or the voice server failed). */
  voiceUnavailable: () => void;
  /** The room's public sessions, on entry and on every change. */
  sessionList: (rows: NetSessionRow[]) => void;
  /** The session the viewer is in, on every change; `chat` comes only when the viewer has just joined. */
  sessionState: (s: NetSession) => void;
  sessionChat: (line: NetSessionLine) => void;
  /** The viewer is out of their session: they `left`, it was `closed`, or they were `removed`. */
  sessionLeft: (reason: string) => void;
  /** Someone asks the viewer into a private session; `from` is their session id in the room. */
  sessionInvited: (i: { from: string; userId: string; name: string }) => void;
  sessionDeclined: () => void;
  /** The room refused a session message; `reason` is the server's key (`sessions.ts` › `Denial`). */
  sessionDenied: (reason: string) => void;
}

export interface NetSessionRow { id: string; title: string; owner: string; ownerName: string; members: number; studying: string | null }
export interface NetSessionLine { id: number; from: string; name: string; text: string; at: number }
export interface NetSessionPin { courseId: string; lessonId: string; title: string; type: string; by: string }
export interface NetSession {
  id: string;
  title: string;
  owner: string;
  private: boolean;
  members: { sessionId: string; userId: string; name: string }[];
  pins: NetSessionPin[];
  chat?: NetSessionLine[];
}

export type Ejection = "removed" | "banned" | "lost";

interface Options {
  endpoint: string;
  token: () => string | undefined;
  look: AvatarLook;
  /** True for a learner club's id (its room is `club`, a zone's is `zone`). */
  isClub: (id: string) => boolean;
  /** The Plaza channel's room id the viewer picked, if any. */
  plazaRoom?: () => string | undefined;
}

type AnyRoom = Room<unknown, Record<string, unknown>>;
type Schema = Record<string, unknown> & { forEach?: (cb: (v: unknown, k: string) => void) => void; get?: (k: string) => unknown };

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const arr = (v: unknown): unknown[] => (v && typeof (v as { forEach?: unknown }).forEach === "function" ? Array.from(v as Iterable<unknown>) : []);

/** Moves are sent at most this often; the server checks each step against walking speed. */
const MOVE_EVERY = 100;
/** A viewer who stands still says so this often instead of ten times a second. */
const MOVE_KEEP_ALIVE = 2000;
/** The close code of a viewer the host removed or banned (campus `REMOVED_CLOSE`), with `removed` or `banned` as the reason. */
const REMOVED_CLOSE = 4403;

/**
 * The campus service's rooms over Colyseus: the Plaza, a zone, a club. One room at a time; walking through a gate
 * leaves one and joins the next. Coordinates are translated so the engine keeps its world layout.
 */
function lineOf(v: unknown): NetSessionLine {
  const l = (v ?? {}) as Record<string, unknown>;
  return { id: typeof l.id === "number" ? l.id : 0, from: typeof l.from === "string" ? l.from : "", name: typeof l.name === "string" ? l.name : "", text: typeof l.text === "string" ? l.text : "", at: typeof l.at === "number" ? l.at : 0 };
}

export function createLink(o: Options): CampusLink {
  const client = new Client(o.endpoint);
  let room: AnyRoom | null = null;
  let area: AreaId = "plaza";
  let placeId: string | null = null;
  // the Plaza channel last joined: coming back from a zone returns there
  let plazaId: string | undefined;
  let status: LinkStatus = "connecting";
  // several parts listen (the canvas, the engine): every handler is kept
  const listeners: Partial<LinkEvents>[] = [];
  const emit = <K extends keyof LinkEvents>(k: K, ...args: Parameters<LinkEvents[K]>) =>
    listeners.forEach((l) => (l[k] as ((...a: Parameters<LinkEvents[K]>) => void) | undefined)?.(...args));
  let lastMove = 0;
  let sentMove: { x: number; z: number; ry: number; sitting: boolean } | null = null;
  // the room's people as the engine reads them several times a frame; rebuilt after the next state patch
  let playersCache: NetPlayer[] | null = null;
  // public sessions by id: someone in one wears its title under their name
  let sessionTitles = new Map<string, string>();
  let sessionRows: NetSessionRow[] | null = null;
  let myLook = o.look;
  let lookSentAt = 0;
  let lookTimer = 0;
  let pendingTeleport: { x: number; z: number } | null = null;
  let teleportAt = 0;
  let gone = false;
  let seq = 0;
  // delayed retries; dispose clears them so none fires into a room that has gone
  const pending = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      pending.delete(id);
      fn();
    }, ms);
    pending.add(id);
  };

  const setStatus = (s: LinkStatus) => {
    if (s === status) return;
    status = s;
    emit("status", s);
  };
  const ox = () => (area === "zone" ? ZX : 0);

  // a club does not share the lesson link: each viewer asks, and only a buyer is given it (an empty url means locked)
  let grant: { round: number; url: string } | null = null;
  let asked = { round: -1, at: 0 };
  const myLink = (round: number) => {
    const mine = grant?.round === round ? grant : null;
    // asked again while locked, so buying the course opens the video without leaving the room
    const wait = asked.round !== round ? 0 : mine ? 15_000 : 3_000;
    if (!mine?.url && Date.now() - asked.at >= wait) {
      asked = { round, at: Date.now() };
      room?.send("lecture:watch");
    }
    return mine;
  };

  const wire = (r: AnyRoom) => {
    sentMove = null;
    playersCache = null;
    grant = null;
    asked = { round: -1, at: 0 };
    r.onMessage("lecture:video", (m: { round?: unknown; url?: unknown }) => { grant = { round: num(m.round), url: str(m.url) }; });
    r.onStateChange(() => {
      playersCache = null;
    });
    r.onMessage("chat", (m: { from?: string; name?: string; text?: string }) => emit("chat", str(m.from), str(m.name), str(m.text)));
    r.onMessage("emote", (m: { from?: string; emoji?: string }) => emit("emote", str(m.from), str(m.emoji)));
    r.onMessage("quiz:result", (m: { index?: number; pad?: number; correct?: boolean; score?: number }) =>
      emit("quizResult", { index: num(m.index), pad: num(m.pad, -1), correct: !!m.correct, score: num(m.score) }));
    r.onMessage("quiz:summary", (m: Record<string, unknown>) => emit("quizSummary", {
      correct: num(m.correct), answered: num(m.answered), total: num(m.total), score: num(m.score),
      rank: typeof m.rank === "number" ? m.rank : null, players: num(m.players),
      podium: arr(m.podium).map((p) => { const r = p as Record<string, unknown>; return { userId: str(r.userId), name: str(r.name), score: num(r.score) }; }),
    }));
    r.onMessage("quiz:cancelled", () => emit("quizCancelled"));
    // denials the HUD may explain later; teleports retry once the cooldown has passed
    r.onMessage("teleport:denied", () => later(() => flushTeleport(), 2100));
    for (const what of ["quiz", "lecture"] as const) {
      r.onMessage(`${what}:denied`, (m: { reason?: unknown; limit?: unknown }) => emit("denied", what, str(m.reason), typeof m.limit === "number" ? m.limit : null));
    }
    r.onMessage("sit:denied", (m: { seat?: unknown; reason?: unknown }) => emit("sitDenied", str(m.seat), str(m.reason)));
    r.onMessage("kicked", () => undefined);
    r.onMessage("report", (m: { ok?: unknown }) => emit("report", m?.ok === true));
    r.onMessage("thread:new", (m: { threadId?: unknown; title?: unknown; authorName?: unknown }) => emit("threadNew", { threadId: str(m?.threadId), title: str(m?.title), authorName: str(m?.authorName) }));
    r.onMessage("thread:reply", (m: { threadId?: unknown; authorName?: unknown }) => emit("threadReply", { threadId: str(m?.threadId), authorName: str(m?.authorName) }));
    r.onMessage("qna:asked", (m: { name?: unknown; courseTitle?: unknown }) => emit("qnaAsked", { name: str(m?.name), courseTitle: str(m?.courseTitle) }));
    r.onMessage("members", (m: { players?: unknown }) => emit("members", arr(m?.players).map((v) => {
      const p = v as Record<string, unknown>;
      return { id: str(p.sessionId), userId: str(p.userId), name: str(p.name), color: str(p.color), seat: str(p.seat), hand: !!p.hand, handAt: typeof p.handAt === "number" ? p.handAt : null, host: !!p.host, mic: micOf(p.mic) };
    })));
    r.onMessage("voice:token", (m: { url?: unknown; token?: unknown; earshot?: unknown }) =>
      emit("voiceToken", { url: str(m?.url), token: str(m?.token), earshot: typeof m?.earshot === "number" && m.earshot > 0 ? m.earshot : null }));
    r.onMessage("voice:unavailable", () => emit("voiceUnavailable"));
    r.onMessage("session:list", (m: { sessions?: unknown }) => {
      const rows = arr(m?.sessions).map((v) => {
        const s = v as Record<string, unknown>;
        return { id: str(s.id), title: str(s.title), owner: str(s.owner), ownerName: str(s.ownerName), members: num(s.members), studying: typeof s.studying === "string" ? s.studying : null };
      });
      sessionTitles = new Map(rows.map((s) => [s.id, s.title]));
      playersCache = null;
      sessionRows = rows;
      emit("sessionList", rows);
    });
    r.onMessage("session:state", (m: Record<string, unknown>) => emit("sessionState", {
      id: str(m.id), title: str(m.title), owner: str(m.owner), private: m.private === true,
      members: arr(m.members).map((v) => { const p = v as Record<string, unknown>; return { sessionId: str(p.sessionId), userId: str(p.userId), name: str(p.name) }; }),
      pins: arr(m.pins).map((v) => { const p = v as Record<string, unknown>; return { courseId: str(p.courseId), lessonId: str(p.lessonId), title: str(p.title), type: str(p.type), by: str(p.by) }; }),
      ...(Array.isArray(m.chat) ? { chat: m.chat.map(lineOf) } : {}),
    }));
    r.onMessage("session:chat", (m: unknown) => emit("sessionChat", lineOf(m)));
    r.onMessage("session:left", (m: { reason?: unknown }) => emit("sessionLeft", str(m?.reason)));
    r.onMessage("session:invited", (m: { from?: unknown; userId?: unknown; name?: unknown }) => emit("sessionInvited", { from: str(m?.from), userId: str(m?.userId), name: str(m?.name) }));
    r.onMessage("session:declined", () => emit("sessionDeclined"));
    r.onMessage("session:denied", (m: { reason?: unknown }) => emit("sessionDenied", str(m?.reason)));
    r.onMessage("bans", (m: { ok?: unknown; users?: unknown }) => emit("bans", {
      ok: m?.ok === true,
      users: arr(m?.users).map((v) => { const b = v as Record<string, unknown>; return { userId: str(b.userId), name: str(b.name), bannedAt: str(b.bannedAt) }; }),
    }));
    r.onLeave((code: number, reason?: string) => {
      // a consented leave is ours (travel); anything else is the host or a drop the SDK could not resume
      if (r !== room || gone || code === CloseCode.CONSENTED) return;
      if (area === "plaza") return setStatus("offline");
      // a zone or club that is gone sends the viewer back to the Plaza, which decides whether the campus is reachable
      room = null;
      setStatus("connecting");
      emit("ejected", area, placeId, code === REMOVED_CLOSE ? (reason === "banned" ? "banned" : "removed") : "lost");
    });
    r.onDrop(() => r === room && setStatus("reconnecting"));
    r.onReconnect(() => r === room && setStatus("live"));
  };

  const flushTeleport = () => {
    if (!room || !pendingTeleport) return;
    const now = Date.now();
    if (now - teleportAt < 2050) return void later(flushTeleport, 2050 - (now - teleportAt));
    teleportAt = now;
    room.send("teleport", { x: pendingTeleport.x - ox(), z: pendingTeleport.z });
    pendingTeleport = null;
  };

  const travel: CampusLink["travel"] = (to, zoneId, at, plazaRoom) => {
    const mine = ++seq;
    const old = room;
    room = null;
    playersCache = null;
    setStatus("connecting");
    void (async () => {
      try {
        await old?.leave(true);
      } catch {
        // already gone
      }
      client.auth.token = o.token() ?? "";
      const look = myLook;
      try {
        let next: AnyRoom;
        if (to === "plaza") {
          const id = plazaRoom ?? plazaId ?? o.plazaRoom?.();
          // a picked channel that closed or filled up meanwhile: matchmaking seats the viewer in another
          next = (id ? await client.joinById(id, { look }).catch(() => client.joinOrCreate("plaza", { look })) : await client.joinOrCreate("plaza", { look })) as AnyRoom;
        } else {
          const [name, opts] = zoneId && o.isClub(zoneId) ? ["club", { clubId: zoneId, look }] : ["zone", { zoneId: zoneId ?? "", look }];
          // `busy`: someone else opened the room a moment earlier, so a second try joins theirs
          next = (await client.joinOrCreate(name, opts).catch((e: unknown) =>
            e instanceof Error && e.message === "busy" ? client.joinOrCreate(name, opts) : Promise.reject(e))) as AnyRoom;
        }
        if (mine !== seq || gone) return void next.leave(true);
        room = next;
        area = to;
        placeId = to === "plaza" ? null : zoneId;
        if (to === "plaza") plazaId = next.roomId;
        sessionRows = null;
        sessionTitles = new Map();
        wire(next);
        setStatus("live");
        emit("joined", next.roomId);
        // the server spawns everyone at the room's entrance; the viewer stands where the world put them
        pendingTeleport = at;
        teleportAt = 0;
        flushTeleport();
      } catch (e) {
        if (mine !== seq || gone) return;
        const reason = e instanceof Error ? e.message : String(e);
        // no Plaza means no service: the world goes offline; a zone or club that refuses leaves the viewer outside
        if (to === "plaza") return setStatus("offline");
        setStatus("live");
        emit("refused", to, zoneId, reason);
      }
    })();
  };

  const state = () => (room?.state ?? null) as Schema | null;

  return {
    status: () => status,
    travel,
    me: () => room?.sessionId ?? null,
    myUserId() {
      const self = room ? (state()?.players as Schema | undefined)?.get?.(room.sessionId) : undefined;
      return self ? str((self as Record<string, unknown>).userId) : null;
    },
    players() {
      if (playersCache) return playersCache;
      const s = state();
      const map = s?.players as Schema | undefined;
      if (!map?.forEach) return [];
      const out: NetPlayer[] = [];
      const self = room?.sessionId;
      map.forEach((v, id) => {
        if (id === self) return;
        const p = v as Record<string, unknown>;
        if (p.connected === false) return;
        out.push({
          id, userId: str(p.userId), name: str(p.name),
          look: normalizeLook({ skin: p.skin, hair: p.hair, hairColor: p.hairColor, top: p.top, bottom: p.bottom, accessory: p.accessory, outfit: p.outfit }),
          x: num(p.x) + ox(), z: num(p.z), ry: num(p.ry), sitting: !!p.sitting, seat: str(p.seat), hand: !!p.hand, status: sessionTitles.get(str(p.session)) ?? str(p.status),
          mic: micOf(p.mic), session: str(p.session),
        });
      });
      playersCache = out;
      return out;
    },
    self() {
      const p = room ? ((state()?.players as Schema | undefined)?.get?.(room.sessionId) as Record<string, unknown> | undefined) : undefined;
      return p ? { x: num(p.x) + ox(), z: num(p.z), activity: str(p.activity), mic: micOf(p.mic) } : null;
    },
    quiz() {
      const q = state()?.quiz as Record<string, unknown> | undefined;
      if (!q) return null;
      const scores = new Map<string, number>();
      (q.scores as Schema | undefined)?.forEach?.((v, k) => scores.set(k, num(v)));
      const phase = str(q.phase);
      // the server always sets a phase: none yet means the room has not been read
      if (!phase) return null;
      return {
        phase: phase === "question" || phase === "reveal" || phase === "done" ? phase : "idle",
        index: num(q.index), total: num(q.total), question: str(q.question), options: arr(q.options).map(str),
        left: num(q.left), answer: num(q.answer, -1), scores,
      };
    },
    lecture() {
      const l = state()?.lecture as Record<string, unknown> | undefined;
      if (!l) return null;
      const shared = str(l.videoUrl);
      const mine = l.live && l.hasVideo && !shared ? myLink(num(l.round)) : null;
      return {
        hasVideo: !!l.hasVideo, locked: !!mine && !mine.url, courseId: str(l.courseId), courseTitle: str(l.courseTitle),
        live: !!l.live, title: str(l.title), videoUrl: shared || mine?.url || "", slides: arr(l.slides).map(str), slide: num(l.slide),
        playing: !!l.playing, position: num(l.position),
      };
    },
    event() {
      const e = state()?.event as Record<string, unknown> | undefined;
      const kind = str(e?.kind);
      if (!e || !str(e.id) || (kind !== "quiz" && kind !== "lecture" && kind !== "meetup")) return null;
      return { id: str(e.id), title: str(e.title), kind, startsAt: num(e.startsAt), endsAt: num(e.endsAt), courseTitle: str(e.courseTitle) };
    },
    capacity() {
      const c = num(state()?.capacity);
      return c > 0 ? c : null;
    },
    online() {
      const n = num(state()?.online);
      return n > 0 ? n : null;
    },
    channel() {
      const n = area === "plaza" ? num(state()?.channel) : 0;
      return n > 0 ? n : null;
    },
    move(x, z, ry, sitting) {
      const now = performance.now();
      if (!room || now - lastMove < MOVE_EVERY) return;
      const still = sentMove !== null && Math.abs(sentMove.x - x) < 0.01 && Math.abs(sentMove.z - z) < 0.01
        && Math.abs(sentMove.ry - ry) < 0.01 && sentMove.sitting === sitting;
      if (still && now - lastMove < MOVE_KEEP_ALIVE) return;
      lastMove = now;
      sentMove = { x, z, ry, sitting };
      room.send("move", { x: x - ox(), z, ry, sitting });
    },
    teleport(x, z) {
      pendingTeleport = { x, z };
      flushTeleport();
    },
    send(type, payload) {
      room?.send(type, payload ?? {});
    },
    setLook(look) {
      myLook = look;
      // the room takes one look per 2 s: a second save inside that waits, and only the latest is sent
      window.clearTimeout(lookTimer);
      const send = () => {
        lookSentAt = Date.now();
        room?.send("look:set", { look: myLook });
      };
      const wait = lookSentAt + 2100 - Date.now();
      if (wait <= 0) send();
      else lookTimer = window.setTimeout(send, wait);
    },
    roomId: () => room?.roomId ?? null,
    isIn: (a, zoneId) => !!room && area === a && (a === "plaza" || placeId === zoneId),
    sessionRows: () => sessionRows,
    on(h) {
      listeners.push(h);
      return () => {
        const i = listeners.indexOf(h);
        if (i >= 0) listeners.splice(i, 1);
      };
    },
    dispose() {
      gone = true;
      window.clearTimeout(lookTimer);
      pending.forEach((id) => window.clearTimeout(id));
      pending.clear();
      seq++;
      void room?.leave(true);
      room = null;
    },
  };
}
