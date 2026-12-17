import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { AvatarLook } from "../scene/look";
import { createCampus, type CampusHandle, type CampusOptions, type CampusSnapshot } from "../scene/engine";
import { createFlatView, type FlatView } from "../scene/flat/view";
import { kitReady, loadKit } from "../scene/kit";
import { env } from "@/shared/config/env";
import { createLink, type CampusLink, type Ejection, type LinkStatus } from "../net/link";
import { attachVoice } from "../net/voice";
import type { AreaId } from "../scene/world";
import { flatTheme, ghibliTheme, isoTheme } from "../scene/theme";
import type { Hotspot, WorldCopy } from "../scene/world";
import { BOTS, QUIZ, SLIDES, TEXT } from "../demo";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";

/** Nobody walks the offline world in the real app: the people there are the ones the server reports. */
const NO_BOTS: CampusOptions["bots"] = { names: [], lines: [], replies: [] };

export type CampusView = "flat" | "iso" | "follow";

export type LinkNews =
  | { status: LinkStatus }
  | { refused: { area: AreaId; zoneId: string | null; reason: string } }
  | { ejected: { area: AreaId; zoneId: string | null; why: Ejection } }
  | { sitDenied: { reason: string } };

interface Props {
  view: CampusView;
  me: { name: string; look: AvatarLook };
  copy: WorldCopy;
  start?: CampusOptions["start"];
  /** The zone the viewer starts in, when `start` is in the zone area. */
  zoneId?: string;
  /** A club's title when `zoneId` is a club (zones take theirs from the world copy). */
  zoneTitle?: string;
  onHotspot?: (spot: Hotspot) => void;
  /** The 3D view ran below ~28 fps for its first seconds on this device. */
  onSlow?: () => void;
  /** Join the campus service's rooms (real people) instead of the offline simulation. */
  live?: { token: () => string | undefined; isClub: (id: string) => boolean; plazaRoom?: () => string | undefined };
  /** The connection's state, a zone or club that refused or ended the visit, and a seat the room refused. */
  onLink?: (e: LinkNews) => void;
  showcase?: boolean;
  showcaseZoom?: number;
  golden?: boolean;
  onSnapshot?: (s: CampusSnapshot) => void;
  onReady?: (handle: CampusHandle | null) => void;
  className?: string;
}

/**
 * The campus world in a canvas: live in the campus service's rooms, or the engine's offline simulation (bots, a local
 * quiz) for previews and when the service cannot be reached. The HUD reads the same snapshot either way. A new view,
 * zone list or season rebuilds the world where the viewer stood and keeps the room connection, so the viewer stays in
 * their seat, voice and session. A new look is sent to the room; only a new name reconnects.
 */
export function CampusCanvas({ view, me, copy, start, zoneId, zoneTitle, showcase, showcaseZoom, golden, onSnapshot, onReady, onHotspot, onSlow, live: liveOpts, onLink, className }: Props) {
  const { t } = useTranslation("campus");
  const host = useRef<HTMLDivElement>(null);
  const last = useRef<CampusSnapshot | null>(null);
  const lastKey = useRef("");
  const cb = useRef({ onSnapshot, onReady, onHotspot, onSlow, onLink, liveOpts });
  useEffect(() => {
    cb.current = { onSnapshot, onReady, onHotspot, onSlow, onLink, liveOpts };
  });
  const online = !!liveOpts && !showcase;
  const theme = useMemo(() => (view === "flat" ? flatTheme() : view === "iso" ? isoTheme() : ghibliTheme()), [view]);
  const lookKey = Object.values(me.look).join(":");
  // the gates are built from the zone list: when it arrives or changes, the world is rebuilt where the viewer stood
  const zonesKey = copy.zones.map((z) => `${z.id}:${z.locked}`).join("|");
  // a season that starts (or its query that arrives) dresses the world up: rebuilt where the viewer stood
  const seasonKey = copy.season?.kind ?? "";

  // the connection to the campus rooms and its voice, apart from the world that draws it
  const [link, setLink] = useState<CampusLink | null>(null);
  useEffect(() => {
    const lo = cb.current.liveOpts;
    if (!online || !lo) return;
    const made = createLink({ endpoint: env.campusUrl, token: lo.token, look: me.look, isClub: (id) => cb.current.liveOpts?.isClub(id) ?? false, plazaRoom: () => cb.current.liveOpts?.plazaRoom?.() });
    made.on({
      status: (status) => cb.current.onLink?.({ status }),
      refused: (area, zid, reason) => cb.current.onLink?.({ refused: { area, zoneId: zid, reason } }),
      ejected: (area, zid, why) => cb.current.onLink?.({ ejected: { area, zoneId: zid, why } }),
      sitDenied: (_seat, reason) => cb.current.onLink?.({ sitDenied: { reason } }),
    });
    const stopVoice = attachVoice(made);
    setLink(made);
    return () => {
      stopVoice();
      made.dispose();
      setLink(null);
    };
    // the room takes the name when the viewer joins, so a new one joins again; a new look is sent to the room below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, me.name]);

  // a look changed in the look sheet reaches the room the viewer is in, without leaving it
  const sentLook = useRef(lookKey);
  useEffect(() => {
    if (!link || sentLook.current === lookKey) return;
    sentLook.current = lookKey;
    link.setLook(me.look);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link, lookKey]);

  useEffect(() => {
    // online, the world waits for its connection
    if (online && !link) return;
    const prev = last.current;
    // the 2D view draws on its own canvas after each simulated frame
    let flatView: FlatView | null = null;
    let live: CampusHandle | null = null;
    let gone = false;
    // the world waits for the furniture kit (a small file); without it the world falls back to its own shapes
    const mount = () => {
      if (gone || !host.current) return;
      const handle = createCampus(host.current, {
      link: link ?? undefined,
      theme,
      me,
      world: copy,
      text: TEXT,
      bots: isPreviewFrame() && !previewProposal("cmp-empty") ? BOTS : NO_BOTS,
      quiz: QUIZ,
      slides: SLIDES,
      showcase,
      showcaseZoom,
      golden,
      start: prev ? { area: prev.area, x: prev.at.x, z: prev.at.z } : start,
      zoneId: prev?.zoneId ?? zoneId,
      zoneTitle,
      onHotspot: (spot) => cb.current.onHotspot?.(spot),
      onSnapshot: (s) => {
        last.current = s;
        // the engine reports several times a second; the HUD re-renders only when what it shows has changed
        const key = JSON.stringify(s);
        if (key === lastKey.current) return;
        lastKey.current = key;
        cb.current.onSnapshot?.(s);
      },
      onFrame: () => flatView?.draw(),
      });
      live = handle;
      if (theme.camera === "flat") flatView = createFlatView(host.current, () => live, theme.colors, !!showcase);
      cb.current.onReady?.(handle);
      if (theme.camera !== "flat") watchSpeed();
    };
    // count frames for a few seconds after the world settles: a slow 3D view asks to step down to 2D
    let raf = 0;
    const watchSpeed = () => {
      let frames = 0, t0 = 0;
      const tick = (t: number) => {
        if (gone) return;
        if (!t0) t0 = t + 1500;
        else if (t > t0) frames++;
        if (t < t0 + 4000) raf = requestAnimationFrame(tick);
        else if (frames / 4 < 28) cb.current.onSlow?.();
      };
      raf = requestAnimationFrame(tick);
    };
    if (kitReady()) mount();
    else void loadKit().catch(() => undefined).then(mount);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      cb.current.onReady?.(null);
      flatView?.dispose();
      live?.dispose();
      live = null;
    };
    // the world rebuilds only for a new view, look, mode or connection; copy and start are read once per build
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, lookKey, me.name, showcase, golden, zonesKey, seasonKey, online, link]);

  return <div ref={host} className={className} role="img" aria-label={t("title")} />;
}
