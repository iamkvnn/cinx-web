import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useVoice } from "../net/voice";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { BOTS } from "../demo";
import type { BannedUser, RosterPlayer } from "../net/link";
import type { CampusHandle } from "../scene/engine";
import { TOP_COLORS } from "../scene/look";
import { useModeration } from "./moderation";

/** Someone the viewer can act on; `id` is the room's session id while they are in the room (what `report` and `kick` take). */
/** `mic` when known (the host's roster); otherwise the room's state is asked. */
export interface CampusPerson { id?: string; userId: string; name: string; color: string; status?: string; mic?: "off" | "on" | "muted" }

/** What the room's host may also do to a person; each one asks first. */
export interface HostMoves { kick?: () => void; ban?: () => void; mic?: { muted: boolean; toggle: () => void } }

export interface RosterView { players: RosterPlayer[] | null; failed: boolean; retry: () => void; refresh: () => void }
export interface BansView { users: BannedUser[] | null; failed: boolean; retry: () => void; unban: (u: BannedUser) => void; pending: ReadonlySet<string> }

/** A stand-in person for previews: the first offline bot. */
export const PREVIEW_PERSON: CampusPerson = { id: BOTS.names[0], userId: BOTS.names[0], name: BOTS.names[0], color: TOP_COLORS[3], status: BOTS.statuses[BOTS.names[0]] };

// the roster is asked again this often while a host panel shows it
const ROSTER_EVERY = 3000;
// no answer by then: the room did not take the viewer as its host, or the connection is down
const ANSWER_MS = 6000;

/** Mute and block for this viewer, each with a toast; turning one on offers to undo it. */
export function usePersonToggles() {
  const { t } = useTranslation("campus");
  const toast = useToastStore((s) => s.addToast);
  const setMuted = useModeration((s) => s.setMuted);
  const setBlocked = useModeration((s) => s.setBlocked);
  return {
    mute(p: Pick<CampusPerson, "userId" | "name">, on: boolean) {
      setMuted(p.userId, p.name, on);
      toast(t(on ? "people.muteDone" : "people.unmuteDone", { name: p.name }), "success", undefined, undefined,
        on ? { label: t("people.undo"), onClick: () => setMuted(p.userId, p.name, false) } : undefined);
    },
    block(p: Pick<CampusPerson, "userId" | "name">, on: boolean) {
      setBlocked(p.userId, p.name, on);
      toast(t(on ? "people.blockDone" : "people.unblockDone", { name: p.name }), "success", undefined, undefined,
        on ? { label: t("people.undo"), onClick: () => setBlocked(p.userId, p.name, false) } : undefined);
    },
  };
}

/**
 * The room host's moves on a person, each behind a confirm that says what happens: a zone host removes someone until the
 * zone closes; a club owner removes or bans. `after` runs once the command is sent (the roster refreshes).
 */
export function useHostMoves(send: ((type: string, payload?: unknown) => void) | undefined, kind: "zone" | "club" | null, after?: () => void, micOf?: (id: string) => "off" | "on" | "muted") {
  const { t } = useTranslation("campus");
  const confirm = useConfirmStore((s) => s.confirm);
  // a room without voice has no microphone to mute
  const voice = useVoice((s) => s.available);
  return (p: CampusPerson): HostMoves | undefined => {
    if (!send || !kind) return undefined;
    const id = p.id;
    const kick = id ? () => {
      const ask = kind === "zone"
        ? { title: t("host.kickConfirm", { name: p.name }), message: t("host.kickText"), confirmText: t("host.kick"), type: "danger" as const }
        : { title: t("people.kickClub", { name: p.name }), message: t("people.kickClubText"), confirmText: t("people.kick"), type: "warning" as const };
      void confirm(ask).then((ok) => {
        if (!ok) return;
        send("kick", { sessionId: id });
        after?.();
      });
    } : undefined;
    const ban = kind === "club" ? () => {
      void confirm({ title: t("people.banConfirm", { name: p.name }), message: t("people.banText"), confirmText: t("people.ban"), type: "danger" }).then((ok) => {
        if (!ok) return;
        send("ban", { userId: p.userId });
        after?.();
      });
    } : undefined;
    // muting is undone from the same menu, so it does not ask first
    const muted = !!id && (p.mic ?? micOf?.(id)) === "muted";
    const mic = id && micOf && voice ? { muted, toggle: () => { send("voice:mute", { sessionId: id, muted: !muted }); after?.(); } } : undefined;
    return { kick, ban, mic };
  };
}

/** Everyone in the room, asked of the room every few seconds while `active` (a host panel is open). */
export function useRoster(handle: CampusHandle | null, active: boolean): RosterView {
  const [players, setPlayers] = useState<RosterPlayer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const ask = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!handle || !active) return;
    let answered = false;
    const stop = handle.listen({ members: (list) => { answered = true; setFailed(false); setPlayers(list); } });
    ask.current = () => handle.host("members");
    ask.current();
    const every = window.setInterval(() => ask.current(), ROSTER_EVERY);
    const late = window.setTimeout(() => { if (!answered) setFailed(true); }, ANSWER_MS);
    return () => {
      stop();
      window.clearInterval(every);
      window.clearTimeout(late);
      ask.current = () => undefined;
    };
  }, [handle, active, attempt]);
  return {
    players,
    failed,
    retry: () => { setFailed(false); setAttempt((n) => n + 1); },
    // after a kick or a ban, so the list does not wait for the next round
    refresh: () => window.setTimeout(() => ask.current(), 400),
  };
}

/** The club's ban list while `active`: asked once, then pushed by the room after each ban or unban. */
export function useBans(handle: CampusHandle | null, active: boolean): BansView {
  const { t } = useTranslation("campus");
  const toast = useToastStore((s) => s.addToast);
  const [users, setUsers] = useState<BannedUser[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  // unbans waiting for the room's list, by user id, with the name the toast says
  const waiting = useRef(new Map<string, string>());
  useEffect(() => {
    if (!handle || !active) return;
    let answered = false;
    const stop = handle.listen({
      bans: (r) => {
        answered = true;
        if (r.ok) {
          for (const [userId, name] of waiting.current) if (!r.users.some((u) => u.userId === userId)) toast(t("people.unbanDone", { name }), "success");
          setUsers(r.users);
        }
        setFailed(!r.ok);
        waiting.current.clear();
        setPending(new Set());
      },
    });
    handle.host("bans");
    const late = window.setTimeout(() => { if (!answered) setFailed(true); }, ANSWER_MS);
    return () => {
      stop();
      window.clearTimeout(late);
    };
  }, [handle, active, attempt, t, toast]);
  return {
    users,
    failed,
    pending,
    retry: () => { setFailed(false); setAttempt((n) => n + 1); },
    unban: (u) => {
      waiting.current.set(u.userId, u.name || t("people.bans.unnamed"));
      setPending((s) => new Set(s).add(u.userId));
      handle?.host("unban", { userId: u.userId });
    },
  };
}
