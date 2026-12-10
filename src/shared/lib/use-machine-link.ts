import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import type { LabSessionTicket } from "@/shared/types/lab-environment";
import { MachineSocket, type LinkEvents, type LinkState, type MachineLink, type SessionFrame } from "./machine-socket";

interface Options {
  sessionId: string | null;
  /** True while the session is READY: the link opens then and closes when it stops being so. */
  enabled: boolean;
  /** `POST …/lab-sessions/{id}/ticket`, asked again for every connection. */
  fetchTicket: (sessionId: string) => Promise<LabSessionTicket>;
  onSession?: (frame: SessionFrame) => void;
  /** A dev preview's fixture machine instead of a socket; undefined outside a preview frame. */
  preview?: (events: LinkEvents) => Promise<MachineLink>;
}

/** The ticket is refused for good when the session is not READY any more (400), gone (404) or not the caller's (401, 403). */
const refused = (error: unknown) => [400, 401, 403, 404, 409].includes(toApiError(error)?.status ?? 0);

/**
 * One socket to a lab machine for as long as the session is READY: tickets, reconnects and the `session` frames are the
 * socket's own; this keeps the link and its state for the screen. `previewUrls` holds each port's address from the first
 * ticket that named it; `previewUrl` is the first port's.
 */
export function useMachineLink({ sessionId, enabled, fetchTicket, onSession, preview }: Options) {
  const { t } = useTranslation("player");
  const [link, setLink] = useState<MachineLink | null>(null);
  const [state, setState] = useState<LinkState>("connecting");
  const [previewUrls, setPreviewUrls] = useState<Record<number, string>>({});
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const latest = useRef({ fetchTicket, onSession, preview, t });
  useEffect(() => { latest.current = { fetchTicket, onSession, preview, t }; });

  useEffect(() => {
    if (!enabled || !sessionId) return;
    let live = true;
    let mine: MachineLink | null = null;
    const events: LinkEvents = {
      onState: (s) => { if (live) setState(s); },
      onSession: (f) => { if (live) latest.current.onSession?.(f); },
      onTicket: (ticket) => {
        if (!live) return;
        setPreviewUrl((cur) => cur ?? ticket.previewUrl);
        // a preview ticket lasts the session, so the first address of each port is kept
        if (ticket.previews?.length) setPreviewUrls((cur) => ({ ...Object.fromEntries(ticket.previews!.map((p) => [p.port, p.url])), ...cur }));
      },
    };
    const open = latest.current.preview
      ? latest.current.preview(events)
      : Promise.resolve<MachineLink>(new MachineSocket({
          ...events,
          ticket: () => latest.current.fetchTicket(sessionId),
          refused,
          notes: { exited: latest.current.t("lab.env.link.exited"), reconnecting: latest.current.t("lab.env.link.reconnecting"), lost: latest.current.t("lab.env.link.lost") },
        }));
    void open.then((l) => {
      if (!live) { l.close(); return; }
      mine = l;
      setLink(l);
    });
    return () => {
      live = false;
      mine?.close();
      setLink(null);
      setState("connecting");
      setPreviewUrl(null);
      setPreviewUrls({});
    };
  }, [enabled, sessionId]);

  return { link, state, previewUrl, previewUrls };
}
