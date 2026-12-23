import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { X } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { useQuery } from "@tanstack/react-query";
import { closeHost, selectUserId, useAuthStore } from "@/features/auth";
import { isHostEmbed } from "@/shared/config/embed";
import { StreakApi } from "@/shared/api/endpoints/learning-api";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";
import { getAccessToken } from "@/shared/api/http";
import { useCurrentUser } from "@/features/profile/api/queries";
import { useCampusLobby, useCampusSeason, useMyCampusZone } from "../api/queries";
import { useCampusClubs, useMyClubs } from "../api/clubs";
import { useOnlineFriends } from "../api/presence";
import { besideFriend } from "../lib/friends";
import type { OnlineFriend } from "@/shared/types/campus-presence";
import { useToastStore } from "@/shared/stores/toast-store";
import { ClubCreateDialog } from "../clubs/ClubCreateDialog";
import { CampusCanvas, type CampusView, type LinkNews } from "../components/CampusCanvas";
import { LookSheet } from "../components/LookSheet";
import { ejectionCopy, refusalCopy, type AccessCopy, type AccessNext } from "../lib/access";
import { storedLook, storeLook } from "../lib/look";
import { worldCopy } from "../lib/world-copy";
import type { CampusHandle, CampusOptions, CampusSnapshot } from "../scene/engine";
import { ZONE_SPOTS, ZX, type Hotspot } from "../scene/world";
import { useBoardDeepLink } from "../board/deep-link";
import { HudA } from "./HudA";
import { LobbyA } from "./LobbyA";
import "../campus.css";

const VIEW_KEY = "cinx.campus.view";

/** A line over the world, with the next step when there is one. */
interface Notice { text: string; next?: { kind: AccessNext; zoneId: string } }

/** The device's own pick when the viewer has not chosen: 2D without WebGL, on phones and on small machines; else the 3D overview. */
function deviceView(): CampusView {
  const gl = (() => {
    try {
      return !!document.createElement("canvas").getContext("webgl2");
    } catch {
      return false;
    }
  })();
  const nav = navigator as Navigator & { deviceMemory?: number };
  const phone = window.matchMedia("(pointer: coarse)").matches && Math.min(window.innerWidth, window.innerHeight) < 600;
  const small = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return !gl || phone || small ? "flat" : "iso";
}

/** The viewer's own choice if they made one (it wins), else the device's pick; `auto` marks the device's pick. */
function initialView(): { view: CampusView; auto: boolean } {
  if (previewProposal("cmp-flat")) return { view: "flat", auto: false };
  // previews stay on one view so their shots are stable
  if (isPreviewFrame()) return { view: "iso", auto: false };
  try {
    const v = localStorage.getItem(VIEW_KEY);
    if (v === "follow" || v === "flat" || v === "iso") return { view: v, auto: false };
  } catch {
    // storage blocked: decide for this visit
  }
  return { view: deviceView(), auto: true };
}

/** Preview flags place the viewer straight in the world, at a place of the zone, or with a game summary open. */
function previewStart(): { phase: "lobby" | "world"; start?: CampusOptions["start"] } {
  if (previewProposal("cmp-arena") || previewProposal("cmp-summary")) return { phase: "world", start: { area: "zone", x: ARENA_PAD.x, z: ARENA_PAD.z, yaw: Math.PI } };
  if (previewProposal("cmp-lecture")) return { phase: "world", start: { area: "zone", x: ZONE_SPOTS.lecture.x, z: ZONE_SPOTS.lecture.z - 2.5, yaw: Math.PI } };
  if (previewProposal("cmp-study")) return { phase: "world", start: { area: "zone", x: ZONE_SPOTS.study.x, z: ZONE_SPOTS.study.z - 1.5, yaw: 0 } };
  if (previewProposal("cmp-world")) return { phase: "world" };
  return { phase: "lobby" };
}
// standing on pad B (the second answer) of the arena
const ARENA_PAD = { x: ZX - 13 + 3.2, z: -3 - 3.2 };

/** From the player's "Học cùng ở campus": the lesson to pin once the viewer is in the zone. */
function usePendingLesson(params: URLSearchParams) {
  const [pending, setPending] = useState(() => {
    const courseId = params.get("course"), lessonId = params.get("lesson");
    return courseId && lessonId ? { courseId, lessonId } : null;
  });
  const done = useCallback(() => setPending(null), []);
  return [pending, done] as const;
}

/** The live rooms: joined in the app unless the Plaza refused; previews stay offline unless they ask (`cmp-live`). */
function useCampusRooms(clubs: { id: string }[], pickedRoom: string | undefined) {
  const [offline, setOffline] = useState(false);
  const wantsLive = !offline && (isPreviewFrame() ? import.meta.env.DEV && previewProposal("cmp-live") : !!getAccessToken());
  const clubIds = useMemo(() => new Set(clubs.map((c) => c.id)), [clubs]);
  // joining a friend from the lobby enters their Plaza channel
  const [friendRoom, setFriendRoom] = useState<string | undefined>();
  const live = useMemo(() => (wantsLive ? {
    token: () => (isPreviewFrame() ? (window as Window & { __campusToken?: string }).__campusToken : getAccessToken()),
    isClub: (id: string) => clubIds.has(id),
    plazaRoom: () => friendRoom ?? pickedRoom,
  } : undefined), [wantsLive, clubIds, pickedRoom, friendRoom]);
  return { setOffline, clubIds, setFriendRoom, live };
}

/** 2D or 3D: the viewer's choice, else the device's, stepping down when 3D runs slowly. */
function useCampusView() {
  const [{ view, auto }, setViewState] = useState(initialView);
  const [switched, setSwitched] = useState(false);
  // a 3D view that runs slowly on this device steps down to 2D, unless the viewer chose the view themselves
  const onSlow = useCallback(() => {
    if (!auto) return;
    setViewState({ view: "flat", auto: true });
    setSwitched(true);
  }, [auto]);
  useEffect(() => {
    if (!switched) return;
    const id = window.setTimeout(() => setSwitched(false), 6000);
    return () => window.clearTimeout(id);
  }, [switched]);
  const onView = (v: CampusView) => {
    setViewState({ view: v, auto: false });
    setSwitched(false);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      // storage blocked: the view lasts for this visit
    }
  };
  return { view, switched, onSlow, onView };
}

/** What the rooms answer: a refusal or ejection sends the viewer back to the Plaza and says why. */
function useCampusLink({ snap, handle, clubs, clubIds, setOffline }: {
  snap: CampusSnapshot | null; handle: CampusHandle | null; clubs: { id: string; title?: string }[];
  clubIds: Set<string>; setOffline: (offline: boolean) => void;
}) {
  const { t } = useTranslation("campus");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [bounce, setBounce] = useState(false);
  // the bounce ends once the trip back has landed in the Plaza; until then it waits out any running transition
  if (bounce && snap?.area === "plaza" && snap.going === "plaza") setBounce(false);
  useEffect(() => {
    if (bounce && snap?.area === "zone" && !snap.transition) handle?.leaveZone();
  }, [bounce, snap, handle]);
  const tell = (copy: AccessCopy, zoneId: string | null) => {
    setNotice({ text: t(copy.key), next: copy.next && zoneId ? { kind: copy.next, zoneId } : undefined });
    setBounce(true);
  };
  const retry = (zoneId: string) => {
    setNotice(null);
    setBounce(false);
    handle?.enterZone(zoneId, clubs.find((c) => c.id === zoneId)?.title);
  };
  const onLink = (e: LinkNews) => {
    if ("status" in e) {
      // the Plaza could not be joined: the world carries on offline, with bots, and says so
      if (e.status === "offline") { setOffline(true); setBounce(false); setNotice({ text: t("live.offline") }); }
      return;
    }
    if ("refused" in e) return tell(refusalCopy(clubIds.has(e.refused.zoneId ?? ""), e.refused.reason), e.refused.zoneId);
    if ("ejected" in e) return tell(ejectionCopy(clubIds.has(e.ejected.zoneId ?? ""), e.ejected.why), e.ejected.zoneId);
    if (e.sitDenied.reason === "taken" || e.sitDenied.reason === "reach") setNotice({ text: t(`access.sit.${e.sitDenied.reason}`) });
  };
  return { notice, setNotice, onLink, retry };
}

/**
 * /campus: the lobby, then the world with its HUD, in the "Sân chơi ấm" direction. `?zone=<id>` (from a notification
 * or the Studio's "Mở khu") goes straight into that zone; `&thread=<id>` then opens its board on that thread.
 */
export function CampusRoute() {
  const { t } = useTranslation("campus");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [initial] = useState(previewStart);
  // the profile's name, like the header and the campus server; the token's until the profile loads
  const profile = useCurrentUser();
  const tokenName = useAuthStore((s) => s.claims?.name) ?? "";
  const name = profile.data?.name?.trim() || tokenName;
  const userId = useAuthStore(selectUserId);
  const lobbyQueries = useCampusLobby();
  const streak = useQuery({ queryKey: ["campus", "streak"], queryFn: async () => (await StreakApi.getMyStreak()).data ?? null, retry: false });

  const [phase, setPhase] = useState<"lobby" | "world">(params.get("zone") ? "world" : initial.phase);
  const [start, setStart] = useState<CampusOptions["start"]>(params.get("zone") ? { area: "zone", x: ZX, z: 12, yaw: Math.PI } : initial.start);
  const { view, switched, onSlow, onView } = useCampusView();
  // the world keeps its bottom for the chat bar and controls: toasts drop from the top while it is open
  useEffect(() => {
    document.body.dataset.toastTop = "";
    return () => void delete document.body.dataset.toastTop;
  }, []);
  const [look, setLook] = useState(storedLook);
  const [lookOpen, setLookOpen] = useState(() => previewProposal("cmp-look"));
  // the viewer's pick, else the channel matchmaking would seat them in: the first one that is not full
  const [picked, setChannel] = useState<number | null>(null);
  const openChannels = lobbyQueries.presence.data?.plaza ?? [];
  const channel = picked ?? openChannels.find((c) => c.online < c.capacity)?.channel ?? 1;
  const [snap, setSnap] = useState<CampusSnapshot | null>(null);
  const [handle, setHandle] = useState<CampusHandle | null>(null);
  const [startZone, setStartZone] = useState<string | undefined>(params.get("zone") ?? undefined);
  const [pendingLesson, pendingDone] = usePendingLesson(params);
  const [action, setAction] = useState<Hotspot | null>(null);
  // `&thread=` (a reply's notification) opens the board on that thread once the viewer is in the place
  useBoardDeepLink(params.get("thread"), params.get("zone"), snap);

  const zones = useMemo(() => lobbyQueries.zones.data ?? [], [lobbyQueries.zones.data]);
  const events = useMemo(() => lobbyQueries.events.data ?? [], [lobbyQueries.events.data]);
  // the season dresses the world up (decor and its signs); between seasons it is null
  const season = useCampusSeason().data?.season ?? null;
  const copy = useMemo(() => worldCopy(t, zones, events, season), [t, zones, events, season]);
  // the zone the viewer is in (the world reports it once they pass a gate), else the one they were sent to
  const clubsQuery = useCampusClubs();
  const clubs = useMemo(() => clubsQuery.data ?? [], [clubsQuery.data]);
  // the channel picked in the lobby is joined by its room id; without a pick matchmaking seats the viewer
  const pickedRoom = picked === null ? undefined : openChannels.find((c) => c.channel === picked)?.roomId;
  const { setOffline, clubIds, setFriendRoom, live } = useCampusRooms(clubs, pickedRoom);
  const friends = useOnlineFriends();
  const toast = useToastStore((s) => s.addToast);
  const [creating, setCreating] = useState(false);
  // the viewer is in a club when the world's current zone id is a club's
  const club = clubs.find((c) => c.id === (snap?.zoneId ?? startZone)) ?? null;
  const zone = zones.find((z) => z.id === (snap?.zoneId ?? startZone)) ?? zones.find((z) => z.canEnter);
  const isHost = !club && !!zone && (zone.ownerId === userId || previewProposal("cmp-host"));
  const mine = useMyCampusZone();
  const plan = mine.data?.plan;
  // a club runs on its own allowance: quizzes per day instead of the zone's per month
  const ownClubs = useMyClubs(!!club?.mine);
  const clubPlan = ownClubs.data?.plan;
  const liveEvent = events.find((e) => e.live && e.zoneId === zone?.id) ?? null;
  const me = useMemo(() => ({ name: name || t("look.title"), look }), [name, look, t]);

  const lobby = useMemo(() => ({ ...lobbyQueries, refetch: () => { void lobbyQueries.presence.refetch(); void lobbyQueries.zones.refetch(); void lobbyQueries.events.refetch(); } }), [lobbyQueries]);

  const { notice, setNotice, onLink, retry } = useCampusLink({ snap, handle, clubs, clubIds, setOffline });
  const coursesOf = (zoneId: string) => {
    const owner = zones.find((z) => z.id === zoneId)?.ownerId;
    return owner ? `/instructors/${owner}` : "/courses";
  };

  useEffect(() => {
    document.title = `${t("title")} | Cinx`;
  }, [t]);

  const onReady = useCallback((h: CampusHandle | null) => setHandle(h), []);
  const enterZone = (id: string) => {
    setStartZone(id);
    setStart({ area: "zone", x: ZX, z: 12, yaw: Math.PI });
    setPhase("world");
  };
  const enterPlaza = () => {
    setStart(undefined);
    setPhase("world");
  };
  // a friend in another room: their channel or their zone or club, a step beside them, or why the door would refuse
  const joinFriend = (f: OnlineFriend) => {
    const at = besideFriend(f);
    if (f.place.kind !== "plaza" && !f.canJoin) {
      const why = refusalCopy(f.place.kind === "club", f.reason ?? "");
      if (phase === "world") return setNotice({ text: t(why.key), next: why.next ? { kind: why.next, zoneId: f.place.id } : undefined });
      const id = f.place.id;
      return void toast(t(why.key), "info", undefined, undefined, why.next === "courses" ? { label: t("access.seeCourses"), onClick: () => navigate(coursesOf(id)) } : undefined);
    }
    if (phase === "lobby") {
      if (f.place.kind === "plaza") setFriendRoom(f.place.roomId);
      else setStartZone(f.place.id);
      setStart({ area: f.place.kind === "plaza" ? "plaza" : "zone", x: at.x, z: at.z, yaw: Math.PI });
      return setPhase("world");
    }
    if (f.place.kind === "plaza") handle?.joinPlaza(f.place.roomId, at.x, at.z);
    else handle?.enterZone(f.place.id, f.place.kind === "club" ? f.place.title : undefined, at);
  };

  const lookSheet = (
    <LookSheet open={lookOpen} look={look} name={me.name} onClose={() => setLookOpen(false)} onSave={(l) => { setLook(l); storeLook(l); setLookOpen(false); }} />
  );

  if (phase === "lobby") {
    const backdrop = <CampusCanvas key="lobby" view={view} me={me} copy={copy} showcase golden onSlow={onSlow} className="absolute inset-0" />;
    const props = { name: me.name, look, onChangeLook: () => setLookOpen(true), view, onView, lobby, channel, onChannel: setChannel, onEnterPlaza: enterPlaza, onEnterZone: enterZone, onCreateClub: () => setCreating(true), backdrop, friends, onJoinFriend: joinFriend };
    return (
      <>
        <LobbyA {...props} />
        <ClubCreateDialog open={creating} onClose={() => setCreating(false)} onCreated={(c) => { setCreating(false); enterZone(c.id); }} />
        {switched && <ViewNotice />}
        {lookSheet}
      </>
    );
  }

  const hud = {
    // the channel the Plaza's room reports, else the lobby's pick until it does
    snap, handle, view, onView, onLeave: () => (isHostEmbed() ? closeHost() : navigate("/my-learning")), zoneTitle: club?.title ?? zone?.title ?? copy.zoneTitle, channel: snap?.channel || channel,
    liveEvent, streakDays: streak.data?.currentStreak ?? 0, forceSummary: previewProposal("cmp-summary"),
    isHost, hostOpen: previewProposal("cmp-hostopen"),
    quizLeft: club
      ? (clubPlan && clubPlan.quizPerDay !== null ? Math.max(0, clubPlan.quizPerDay - (ownClubs.data?.usage.quizToday ?? 0)) : null)
      : plan ? (plan.quizSessions === null ? null : Math.max(0, plan.quizSessions - (mine.data?.usage.quizSessions ?? 0))) : null,
    lectureHall: club ? (clubPlan?.lecture ?? false) : (plan?.lectureHall ?? false),
    copy, mapOpen: previewProposal("cmp-map"), zones, events, action, onAction: setAction, channels: lobbyQueries.presence.data?.plaza.length ?? 1, club, clubs, onCreateClub: () => setCreating(true),
    friends, onJoinFriend: joinFriend, pendingLesson, onPendingLessonDone: pendingDone,
  };
  return (
    <div className="relative h-dvh overflow-hidden bg-ink font-learn text-fg">
      <CampusCanvas key="world" view={view} me={me} copy={copy} start={start} zoneId={startZone ?? zone?.id} zoneTitle={club?.title} onSnapshot={setSnap} onReady={onReady} onHotspot={setAction} onSlow={onSlow} live={live} onLink={onLink} className="absolute inset-0" />
      <HudA {...hud} />
      {notice && (
        <div role="status" className="campus-chunk campus-pop absolute left-1/2 top-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 py-2 pl-4 pr-2 text-sm font-semibold">
          {notice.text}
          {notice.next?.kind === "courses" && (
            <Button asChild variant="soft" size="sm" className="shrink-0"><Link to={coursesOf(notice.next.zoneId)}>{t("access.seeCourses")}</Link></Button>
          )}
          {notice.next?.kind === "retry" && (
            <Button variant="soft" size="sm" className="shrink-0" onClick={() => retry(notice.next!.zoneId)}>{t("access.retry")}</Button>
          )}
          <Button variant="ghost" size="iconSm" aria-label={t("hud.close")} onClick={() => setNotice(null)}><X aria-hidden /></Button>
        </div>
      )}
      <ClubCreateDialog open={creating} onClose={() => setCreating(false)} onCreated={(c) => { setCreating(false); handle?.enterZone(c.id, c.title); }} />
      {switched && <ViewNotice />}
      {lookSheet}
    </div>
  );
}

/** Says once that the campus stepped down to 2D on this device; the view button still switches back. */
function ViewNotice() {
  const { t } = useTranslation("campus");
  return (
    <div role="status" className="campus-chunk campus-pop pointer-events-none absolute left-1/2 top-20 -translate-x-1/2 px-4 py-2 text-sm font-semibold">
      {t("hud.viewAuto")}
    </div>
  );
}
