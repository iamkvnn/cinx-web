import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CampusBoardApi } from "@/shared/api/endpoints/campus-board-api";
import { MyCoursesApi } from "@/shared/api/endpoints/learning-api";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { useToastStore } from "@/shared/stores/toast-store";
import { useModeration } from "../lib/moderation";
import type { CampusPerson } from "../lib/people";
import type { NetSession, NetSessionLine, NetSessionRow } from "../net/link";
import { useVoice } from "../net/voice";
import type { CampusHandle } from "../scene/engine";
import { TOP_COLORS } from "../scene/look";
import type { SessionsProps } from "./SessionsHud";
import type { PinnableLesson, SessionInvite } from "./types";

const INVITE_SECONDS = 30, CHAT_KEEP = 100;

/** A steady colour for a face from the person's account id; the room does not send looks with a session. */
function colorOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + (id.codePointAt(i) ?? 0)) >>> 0;
  return TOP_COLORS[h % TOP_COLORS.length];
}

/** A lesson the viewer came from ("Học cùng ở campus"): pinned to their session once they are in the room. */
export interface PendingLesson { courseId: string; lessonId: string }

interface Options {
  /** The zone the viewer is in, for the lessons they may pin; null in a club or the Plaza. */
  zoneId: string | null; club: boolean;
  /** The viewer hosts the room: they may close any public session and take its pins down. */
  host: boolean;
  pending: PendingLesson | null;
  onPendingDone: () => void;
}

/** Courses whose lessons a club session can pin; each costs one curriculum read. */
const CLUB_COURSES = 8;

/**
 * Sessions as the room holds them: what `SessionsHud` shows and the messages its actions send. Null offline, where
 * the simulation has no sessions. `inviter` is what a person's menu calls.
 */
export function useRoomSessions(current: CampusHandle | null, o: Options): (Omit<SessionsProps, "busy"> & { inviter: ((p: CampusPerson) => void) | null }) | null {
  const { t } = useTranslation("campus");
  const toast = useToastStore((s) => s.addToast);
  // a rebuilt world (new view, zone list, season) is without a handle for a moment while the room stays: the last
  // handle keeps serving, so the panel and an open lesson are not torn down
  const [handle, setHandle] = useState(current);
  if (current && current !== handle) setHandle(current);
  const [rows, setRows] = useState<NetSessionRow[]>([]);
  const [session, setSession] = useState<NetSession | null>(null);
  const [chat, setChat] = useState<NetSessionLine[]>([]);
  const [invite, setInvite] = useState<SessionInvite | null>(null);
  const [open, setOpen] = useState(false);
  const [listed, setListed] = useState(false);
  const live = !!handle?.online;
  // a connection dropped for good joins the room again as a new member, out of their session: what they were in
  // is kept here and taken up again when the same room is back (a new view or look keeps the connection)
  const room = useRef<string | null>(null);
  const kept = useRef<{ room: string; session: NetSession; mine: boolean } | null>(null);
  const back = useRef<{ session: NetSession; mine: boolean } | null>(null);
  const repin = useRef<NetSession["pins"]>([]);
  const voice = useVoice();

  useEffect(() => {
    if (!handle?.online) return;
    const entered = (roomId: string) => {
      back.current = kept.current?.room === roomId ? kept.current : null;
      kept.current = null;
      room.current = roomId;
    };
    const listedNow = (r: NetSessionRow[]) => {
      setRows(r);
      setListed(true);
      const was = back.current;
      back.current = null;
      if (!was || was.session.private) return;
      if (r.some((x) => x.id === was.session.id)) return handle.host("session:join", { id: was.session.id });
      // the viewer was alone in it, so it closed behind them: open it again with what was pinned
      if (!was.mine) return;
      repin.current = was.session.pins;
      handle.host("session:open", { title: was.session.title });
    };
    const stop = handle.listen({
      // a new room knows nothing of the last one's sessions
      joined: (roomId) => {
        entered(roomId);
        setRows([]);
        setSession(null);
        setChat([]);
        setInvite(null);
        setListed(false);
      },
      sessionList: listedNow,
      sessionState: (s) => {
        setSession((was) => {
          // joining opens the panel; a change to the session the viewer is already in leaves it as it is
          if (was?.id !== s.id) setOpen(true);
          return s;
        });
        if (s.chat) setChat(s.chat);
        setInvite(null);
        if (room.current) kept.current = { room: room.current, session: s, mine: s.owner === handle.me() };
        for (const pin of repin.current.splice(0)) handle.host("session:pin", { courseId: pin.courseId, lessonId: pin.lessonId });
      },
      sessionChat: (line) => setChat((c) => [...c, line].slice(-CHAT_KEEP)),
      sessionLeft: (reason) => {
        kept.current = null;
        setSession(null);
        setChat([]);
        if (reason === "closed" || reason === "removed") toast(t(`session.left.${reason}`), "info");
      },
      // block is the viewer's own list, so an invite from someone blocked is dropped here
      sessionInvited: (i) => {
        if (i.userId in useModeration.getState().blocked) return handle.host("session:answer", { from: i.from, accept: false });
        setInvite({ from: i.from, name: i.name, color: colorOf(i.userId), left: INVITE_SECONDS });
      },
      sessionDeclined: () => toast(t("session.declined"), "info"),
      sessionDenied: (reason) => toast(t(`session.denied.${reason}`, { defaultValue: t("session.denied.other") }), "error"),
    });
    // a handle that is already in its room has said both before anyone listened
    const roomNow = handle.roomId(), rowsNow = handle.sessionRows();
    if (roomNow && room.current !== roomNow) entered(roomNow);
    if (rowsNow) listedNow(rowsNow);
    return stop;
  }, [handle, t, toast]);

  // the invite's 30 seconds, counted here; the room forgets it on its own
  const inviting = !!invite;
  useEffect(() => {
    if (!inviting) return;
    const id = window.setInterval(() => setInvite((i) => (i && i.left > 1 ? { ...i, left: i.left - 1 } : null)), 1000);
    return () => window.clearInterval(id);
  }, [inviting]);

  // the lesson the viewer came from: pinned to their session, opening one first when they are in none
  const { pending, onPendingDone } = o;
  const sessionId = session?.id ?? null;
  const asked = useRef(false);
  useEffect(() => {
    if (!pending || !handle?.online || !listed) return;
    if (sessionId) {
      handle.host("session:pin", pending);
      onPendingDone();
    } else if (!asked.current) {
      asked.current = true;
      handle.host("session:open", { title: t("session.defaultTitle") });
    }
  }, [pending, handle, listed, sessionId, onPendingDone, t]);

  const lessons = usePinnableLessons(o.zoneId, o.club, live && !!session && open);

  return useMemo(() => {
    if (!handle?.online) return null;
    const me = handle.me() ?? "";
    const send = handle.host;
    return {
      rows: rows.map((r) => ({ id: r.id, title: r.title, ownerName: r.ownerName, members: r.members, faces: [{ name: r.ownerName || "?", color: colorOf(r.owner) }], studying: r.studying ?? undefined })),
      session: session && {
        id: session.id, title: session.title, private: session.private, owner: session.owner, me,
        members: session.members.map((m) => {
          const mic = m.sessionId === me ? voice.mic : handle.micOf(m.sessionId) === "on";
          return { id: m.sessionId, name: m.name, color: colorOf(m.userId), mic, speaking: mic && voice.speaking.has(m.sessionId) };
        }),
        pins: session.pins,
        chat,
      },
      invite,
      lessons,
      open,
      onOpen: setOpen,
      host: o.host,
      micOn: voice.mic,
      onMic: voice.toggleMic,
      onCreate: (title) => send("session:open", { title }),
      onJoin: (id) => send("session:join", { id }),
      onLeave: () => send("session:leave"),
      onSay: (text) => send("session:chat", { text }),
      onPin: (l) => send("session:pin", { courseId: l.courseId, lessonId: l.lessonId }),
      onUnpin: (lessonId) => send("session:unpin", { lessonId }),
      onRemove: (memberId) => send("session:remove", { sessionId: memberId }),
      onAnswer: (accept) => {
        if (invite) send("session:answer", { from: invite.from, accept });
        setInvite(null);
      },
      inviter: session ? null : (p: CampusPerson) => {
        if (!p.id) return;
        send("session:invite", { sessionId: p.id });
        toast(t("session.inviteSent", { name: p.name }), "success");
      },
    };
  }, [handle, rows, session, chat, invite, lessons, open, o.host, voice.mic, voice.speaking, voice.toggleMic, t, toast]);
}

/** The lessons the viewer holds (in a zone, of its owner's courses), read when the session panel first needs them. */
function usePinnableLessons(zoneId: string | null, club: boolean, enabled: boolean): PinnableLesson[] {
  const q = useQuery({
    queryKey: ["campus", "pinnable", club ? "club" : zoneId],
    enabled: enabled && (club || !!zoneId),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const courses = club
        ? ((await MyCoursesApi.list()).data ?? []).slice(0, CLUB_COURSES)
        : ((await CampusBoardApi.zoneCourses(zoneId!)).data ?? []).filter((c) => c.enrolled).slice(0, 4);
      const outlines = await Promise.all(courses.map(async (c) => ({ c, sections: (await CourseApi.getReadableCurriculum(c.courseId)).data?.sections ?? [] })));
      return outlines.flatMap(({ c, sections }) =>
        sections.flatMap((s) => (s.lessons ?? []).filter((l) => l.id).map((l) => ({
          courseId: c.courseId, lessonId: l.id!, title: l.title ?? "", type: l.lessonType ?? "VIDEO",
          section: outlines.length > 1 ? `${c.title} · ${s.title ?? ""}` : s.title ?? "",
        }))));
    },
  });
  return q.data ?? [];
}
