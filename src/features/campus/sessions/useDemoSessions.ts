import { useState } from "react";
import { previewProposal } from "@/shared/config/preview";
import { PINNABLE, SESSION_IN, SESSION_INVITE, SESSION_PRIVATE, SESSION_ROWS } from "./demo";
import type { SessionsProps } from "./SessionsHud";
import type { SessionView } from "./types";

/** The sessions UI on demo data, for the design preview: every action answers locally so the journey can be clicked. */
export function useDemoSessions(): Omit<SessionsProps, "busy"> | null {
  const on = previewProposal("cmp-ses");
  const [session, setSession] = useState<SessionView | null>(() => (previewProposal("cmp-ses-private") ? SESSION_PRIVATE : previewProposal("cmp-ses-mine") ? { ...SESSION_IN, owner: "me" } : previewProposal("cmp-ses-in") ? SESSION_IN : null));
  const [open, setOpen] = useState(() => !previewProposal("cmp-ses-folded") && window.matchMedia("(min-width: 1024px)").matches);
  const [invite, setInvite] = useState(() => (previewProposal("cmp-ses-invite") ? SESSION_INVITE : null));
  const [micOn, setMicOn] = useState(true);
  if (!on) return null;
  const change = (fn: (s: SessionView) => SessionView) => setSession((s) => (s ? fn(s) : s));
  return {
    rows: previewProposal("cmp-ses-none") ? [] : SESSION_ROWS,
    session,
    invite,
    lessons: PINNABLE,
    open,
    onOpen: setOpen,
    host: false,
    micOn,
    onMic: () => setMicOn((m) => !m),
    onCreate: (title) => setSession({ ...SESSION_IN, id: "new", title, owner: "me", members: SESSION_IN.members.filter((m) => m.id === "me"), pins: [], chat: [] }),
    onJoin: () => setSession(SESSION_IN),
    onLeave: () => setSession(null),
    onSay: (text) => change((s) => ({ ...s, chat: [...s.chat, { id: Date.now(), from: s.me, name: "", text, at: 0 }] })),
    onPin: (l) => change((s) => ({ ...s, pins: [...s.pins, { ...l, by: s.me }] })),
    onUnpin: (id) => change((s) => ({ ...s, pins: s.pins.filter((x) => x.lessonId !== id) })),
    onRemove: (id) => change((s) => ({ ...s, members: s.members.filter((m) => m.id !== id) })),
    onAnswer: (accept) => {
      setInvite(null);
      if (accept) setSession(SESSION_PRIVATE);
    },
    initial: {
      form: previewProposal("cmp-ses-form"),
      tab: previewProposal("cmp-ses-lessons") || previewProposal("cmp-ses-lesson") ? "lessons" : "chat",
      lesson: previewProposal("cmp-ses-lesson") ? "l5" : undefined,
    },
  };
}
