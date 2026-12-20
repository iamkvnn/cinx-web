import { create } from "zustand";
import { Room, RoomEvent, Track, type Participant, type RemoteParticipant, type RemoteTrack, type RemoteTrackPublication } from "livekit-client";
import { useModeration } from "../lib/moderation";
import type { CampusLink } from "./link";

export type MicError = "denied" | "nodevice" | "failed";

interface VoiceState {
  /** The room has a voice channel and the viewer is connected to it. */
  available: boolean;
  /** The viewer's microphone is on. */
  mic: boolean;
  /** The host muted the viewer in this room; the microphone cannot be turned on. */
  hostMuted: boolean;
  /** Turning the microphone on is in progress. */
  pending: boolean;
  /** Why the microphone could not be turned on, until the next try. */
  micError: MicError | null;
  /** The browser holds back sound until the viewer clicks something; `startAudio` lets it play. */
  audioBlocked: boolean;
  /** Session ids speaking right now, the viewer's own included. */
  speaking: ReadonlySet<string>;
  /** The viewer is speaking right now. */
  selfSpeaking: boolean;
  toggleMic: () => void;
  startAudio: () => void;
}

const idle = { available: false, mic: false, hostMuted: false, pending: false, micError: null, audioBlocked: false, speaking: new Set<string>(), selfSpeaking: false };

/** Voice as the HUD and the world read it; `attachVoice` drives it for the current room. */
export const useVoice = create<VoiceState>()(() => ({ ...idle, toggleMic: () => undefined, startAudio: () => undefined }));

/** Full volume within this many metres, fading to `FAR_VOLUME` at earshot, the server's radius (it sends it with the voice token). */
const NEAR = 2;
const DEFAULT_EARSHOT = 16;
let earshot = DEFAULT_EARSHOT;
const FAR_VOLUME = 0.15;
/** Activities whose players hear their whole group at full volume (`hearing.ts` on the server). */
const GROUPED = new Set(["quiz", "lecture"]);

/** Volume for a speaker `d` metres away; a group, or someone out of sight (the server only routes group members there), is full. */
export function volumeAt(d: number | null, grouped: boolean) {
  if (grouped || d === null || d <= NEAR) return 1;
  return Math.max(FAR_VOLUME, 1 - ((d - NEAR) / (earshot - NEAR)) * (1 - FAR_VOLUME));
}

/**
 * Joins the voice channel of each room the link enters, listening only, with the microphone off. The server decides
 * whom the viewer hears; this side sets each speaker's volume by distance and silences those the viewer muted or blocked.
 * Returns a function that leaves voice for good.
 */
export function attachVoice(link: CampusLink): () => void {
  let room: Room | null = null;
  let seq = 0;
  let gone = false;
  const sink = document.createElement("div");
  sink.hidden = true;
  document.body.appendChild(sink);
  const set = useVoice.setState;

  const leave = () => {
    const r = room;
    room = null;
    sink.replaceChildren();
    set({ ...idle });
    if (r) void r.disconnect();
  };

  const join = async (url: string, token: string) => {
    const mine = ++seq;
    leave();
    const r = new Room({ adaptiveStream: false, dynacast: false });
    // the SDK has already detached a track by the time it reports the unsubscribe, so the elements are kept here
    const players = new Map<string, HTMLMediaElement>();
    r.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, pub: RemoteTrackPublication) => {
      if (track.kind !== Track.Kind.Audio) return;
      players.get(pub.trackSid)?.remove();
      const el = track.attach();
      players.set(pub.trackSid, el);
      sink.appendChild(el);
    });
    r.on(RoomEvent.TrackUnsubscribed, (_track: RemoteTrack, pub: RemoteTrackPublication) => {
      players.get(pub.trackSid)?.remove();
      players.delete(pub.trackSid);
    });
    r.on(RoomEvent.ActiveSpeakersChanged, (who: Participant[]) =>
      set({ speaking: new Set(who.map((p) => p.identity)), selfSpeaking: who.some((p) => p === r.localParticipant) }));
    r.on(RoomEvent.AudioPlaybackStatusChanged, () => set({ audioBlocked: !r.canPlaybackAudio }));
    // subscriptions the server sent while the connection was down are lost: it sends them again on ready
    r.on(RoomEvent.Reconnected, () => {
      if (room === r) link.send("voice:ready");
    });
    r.on(RoomEvent.Disconnected, () => {
      if (room === r) set({ ...idle });
    });
    try {
      // the server picks every subscription; nothing is taken on the client's own say
      await r.connect(url, token, { autoSubscribe: false });
    } catch {
      if (mine === seq) set({ ...idle });
      return;
    }
    if (mine !== seq || gone) return void r.disconnect();
    room = r;
    set({ available: true, audioBlocked: !r.canPlaybackAudio });
    link.send("voice:ready");
  };

  const toggleMic = async () => {
    const r = room;
    const s = useVoice.getState();
    if (!r || s.hostMuted || s.pending) return;
    const on = !s.mic;
    set({ pending: true, micError: null });
    try {
      await r.localParticipant.setMicrophoneEnabled(on);
      if (room !== r) return;
      set({ mic: on, pending: false });
      link.send("voice:mic", { on });
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      set({ pending: false, mic: false, micError: name === "NotAllowedError" ? "denied" : name === "NotFoundError" || name === "OverconstrainedError" ? "nodevice" : "failed" });
    }
  };

  const tick = () => {
    const r = room;
    if (!r) return;
    const self = link.self();
    // the host's mute lands in the room's state; the server already took the right to publish away
    const hostMuted = self?.mic === "muted";
    if (hostMuted !== useVoice.getState().hostMuted) {
      set({ hostMuted, ...(hostMuted ? { mic: false } : {}) });
      if (hostMuted) void r.localParticipant.setMicrophoneEnabled(false).catch(() => undefined);
    }
    const { muted, blocked } = useModeration.getState();
    const grouped = !!self && GROUPED.has(self.activity);
    const near = new Map(link.players().map((p) => [p.id, p]));
    r.remoteParticipants.forEach((p: RemoteParticipant) => {
      const userId = p.metadata ?? "";
      if (muted[userId] !== undefined || blocked[userId] !== undefined) return p.setVolume(0);
      const n = near.get(p.identity);
      p.setVolume(volumeAt(n && self ? Math.hypot(n.x - self.x, n.z - self.z) : null, grouped));
    });
  };
  const timer = window.setInterval(tick, 200);

  useVoice.setState({
    toggleMic: () => void toggleMic(),
    startAudio: () => void room?.startAudio().then(() => set({ audioBlocked: false })).catch(() => undefined),
  });

  const off = link.on({
    // a new room: leave the old channel and ask the new room for its own
    joined: () => {
      seq++;
      leave();
      link.send("voice:join");
    },
    voiceToken: ({ url, token, earshot: radius }) => {
      earshot = radius !== null && radius > NEAR ? radius : DEFAULT_EARSHOT;
      if (url && token) void join(url, token);
    },
    voiceUnavailable: () => {
      seq++;
      leave();
    },
  });
  // the link may already be in a room when voice attaches
  if (link.status() === "live" && link.me()) link.send("voice:join");

  return () => {
    gone = true;
    seq++;
    off();
    window.clearInterval(timer);
    leave();
    sink.remove();
    useVoice.setState({ toggleMic: () => undefined, startAudio: () => undefined });
  };
}
