import { useEffect, useEffectEvent, useMemo, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Crown, Sparkle, Keyboard, Lock, LogOut, Map as MapIcon, MapPin, Maximize2, Send, Sparkles, UserRoundSearch, Tent } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { ClubDirectory } from "../clubs/ClubDirectory";
import { Kbd } from "@/shared/ui/Kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { CampusMap } from "../components/CampusMap";
import { crowdAt, placesOf } from "../lib/places";
import type { HudProps } from "./hud-types";
import { Joystick } from "./hud-shared";
import { quizXp } from "../lib/xp";
import { useToastStore } from "@/shared/stores/toast-store";
import type { QuizGame } from "../scene/engine";
import { HostPanel } from "./HostPanel";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { ZoneEventBanner } from "../components/ZoneEventBanner";
import { VoiceControl } from "../components/VoiceControl";

// the voice preview: a room with voice, the viewer's microphone on and speaking
const VOICE_PREVIEW = { available: true, mic: true, selfSpeaking: true };
import { ClubOwnerPanel } from "../clubs/ClubOwnerPanel";
import { BoardButton, BoardDock } from "../board/BoardDock";
import { selectUserId, useAuthStore } from "@/features/auth";
import { NearbyPeople, WorldPeople } from "../components/People";
import { FriendsOnlineGroup } from "../components/FriendsOnline";
import { MyStatusLine, StatusDialog } from "../components/MyStatus";
import { useFriendMoves, useOwnStatus } from "./hud-friends";
import { ReportDialog } from "../components/ReportDialog";
import { PREVIEW_PERSON, useBans, useHostMoves, useRoster, type CampusPerson } from "../lib/people";
import { ViewToggle } from "./ViewToggle";
import { SessionsButton, SessionsHud } from "../sessions/SessionsHud";
import { useDemoSessions } from "../sessions/useDemoSessions";
import { useRoomSessions } from "../sessions/useRoomSessions";
import { useSessionInviter } from "../sessions/inviter";
import { LectureCardA, QuizCardA, SummaryA } from "./hud-activity";
import { HotspotDialog } from "./hud-hotspot";
import { hotspotPrompt } from "./hud-prompt";
import { KeyList, MapDialog, MapTip, QuickTravel } from "./hud-map";
import { localeOf } from "@/shared/i18n";

const EMOTES = ["👋", "🎉", "👏", "❓"];
const MAP_TIP_KEY = "cinx.campus.mapTip";

function tipSeen() {
  try {
    return localStorage.getItem(MAP_TIP_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Concept A, "Sân chơi ấm": chunky pieces float over the world, the chat is a cream speech bubble in a dock, the
 * activity of the place you stand in rises as a card, and a game ends in a celebratory summary with the XP earned.
 */
export function HudA({ snap, handle, view, onView, onLeave, zoneTitle, channel, streakDays, forceSummary, isHost, hostOpen, quizLeft, lectureHall, copy, mapOpen: mapOpenAtFirst, zones, events, action, onAction, channels, club, clubs, onCreateClub, friends, onJoinFriend, pendingLesson, onPendingLessonDone }: HudProps) {
  const { t } = useTranslation("campus");
  const [message, setMessage] = useState("");
  const chat = useRef<HTMLInputElement>(null);
  // a summary opens only for a game the viewer played that ends while this HUD is up; the preview opens it at once
  const roundNow = snap?.quiz.round ?? 0;
  const [counted, setCounted] = useState<number | null>(null);
  const [summary, setSummary] = useState(forceSummary);
  // XP earned this visit: each game played adds its XP to the chip in the location card when it ends
  const [sessionXp, setSessionXp] = useState(0);
  if (snap && counted === null) setCounted(roundNow);
  else if (counted !== null && roundNow > counted) {
    setCounted(roundNow);
    const played = snap?.quiz.lastGame;
    if (played) {
      setSummary(true);
      setSessionXp((x) => x + quizXp(played.correct));
    }
  }
  const toast = useToastStore((st) => st.addToast);
  const queries = useQueryClient();
  useOnGrow(snap?.quiz.cancelled ?? 0, () => toast(t("quiz.cancelledText"), "warning", t("quiz.cancelled")));
  // the host hears from the room, not from the button: once the game runs, or why the room refused
  const running = snap?.quiz.phase === "question" || snap?.quiz.phase === "reveal";
  // the baseline waits for the first snapshot: a game already running on entry did not just start
  // the zone's owner and a club's owner run the room's quiz and lecture
  const runs = isHost || !!club?.mine;
  useOnGrow(!snap?.quiz.read ? null : running ? 1 : 0, () => {
    // asked here, not in the number: learning late that this is your club must not read as a new game
    if (!runs) return;
    toast(t("host.started"), "success");
    // a game spent one of the month's: the panel's count reloads
    void queries.invalidateQueries({ queryKey: ["campus", "mine"] });
    void queries.invalidateQueries({ queryKey: ["campus", "clubs", "mine"] });
  });
  const denial = snap?.denied;
  useOnGrow(denial?.n ?? 0, () => {
    if (denial) toast(t(`host.denied.${denial.what}.${denial.reason}`, { limit: denial.limit, defaultValue: t("host.denied.other") }), "error");
  });
  const [hostPanel, setHostPanel] = useState(hostOpen);
  const [hostTab, setHostTab] = useState<"quiz" | "lecture">(() => (previewProposal("cmp-hostlecture") ? "lecture" : "quiz"));
  const openHost = (tab: "quiz" | "lecture" = "quiz") => {
    setHostTab(tab);
    setHostPanel(true);
  };
  const [mapOpen, setMapOpen] = useState(mapOpenAtFirst);
  // a place picked on the map or in a list: walk there or hop there
  const [quick, setQuick] = useState(false);
  const [clubsOpen, setClubsOpen] = useState(false);
  const [owner, setOwner] = useState(() => previewProposal("cmp-owner"));
  // people: the host's roster and moves, the club's bans, and the report dialog any menu opens
  const viewer = useAuthStore(selectUserId) ?? null;
  const [reporting, setReporting] = useState<CampusPerson | null>(() => (previewProposal("cmp-report") ? PREVIEW_PERSON : null));
  const hostKind = snap?.area !== "zone" ? null : isHost ? "zone" : club?.mine ? "club" : null;
  const roster = useRoster(handle, (hostPanel && hostKind !== null) || (owner && hostKind === "club"));
  const bans = useBans(handle, owner && hostKind === "club");
  const moves = useHostMoves(handle?.host, hostKind, roster.refresh, handle?.micOf);
  const people = { roster, moves, onReport: setReporting };
  // the voice card preview opens over where a phone shows the first-visit tip
  const [tipDone, setTipDone] = useState(() => tipSeen() || previewProposal("cmp-voiceintro"));
  const area = snap?.area ?? "plaza";
  const places = useMemo(() => placesOf(area, copy, t), [area, copy, t]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA";
      // an Enter that another field used (quick travel's search, a form) must not land the focus in the chat
      if (e.key === "Enter" && !typing && !e.defaultPrevented) {
        e.preventDefault();
        chat.current?.focus();
      }
      if (e.key === "Escape") chat.current?.blur();
      if ((e.key === "m" || e.key === "M") && !typing) setMapOpen((o) => !o);
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setQuick((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const send = (e: FormEvent) => {
    e.preventDefault();
    handle?.say(message);
    setMessage("");
    chat.current?.blur();
  };

  const s = snap;
  const inZone = s?.area === "zone";
  const placeTitle = inZone ? zoneTitle : t("hud.plaza");
  const counts = s ? crowdAt(places, s.dots) : new Map<string, number>();
  const busy = [...counts].filter(([id, n]) => n >= 2 && !places.find((p) => p.id === id)?.locked).sort((a, b) => b[1] - a[1])[0];
  const busiest = busy && places.find((p) => p.id === busy[0]);
  // sessions from the room; the design preview runs them on demo data
  const demoSes = useDemoSessions();
  const roomSes = useRoomSessions(handle, { zoneId: s?.area === "zone" && !club ? (s.zoneId ?? null) : null, club: !!club, host: isHost || !!club?.mine, pending: pendingLesson, onPendingDone: onPendingLessonDone });
  const ses = demoSes ?? roomSes;
  const activity = s && (s.spot === "arena" || s.spot === "lecture");
  const docked = !!ses?.open;
  // the world is not drawn behind a lesson's frame; a rebuilt world (new view) is paused again
  const [covered, setCovered] = useState(false);
  useEffect(() => handle?.setPaused(covered), [handle, covered]);
  // a person's menu offers a private session only while the viewer is in none
  const demoInvite = !!demoSes && !demoSes.session;
  const inviter = roomSes?.inviter ?? null;
  useEffect(() => {
    useSessionInviter.setState({ invite: demoInvite ? (person) => toast(t("session.inviteSent", { name: person.name }), "success") : inviter });
    return () => useSessionInviter.setState({ invite: null });
  }, [demoInvite, inviter, toast, t]);
  const walk = (x: number, z: number) => handle?.walkTo(x, z);
  const [peopleOpen, setPeopleOpen] = useState(() => previewProposal("cmp-people"));
  const [statusOpen, setStatusOpen] = useState(() => previewProposal("cmp-status"));
  const confirmOpen = useConfirmStore((st) => st.isOpen);
  const friendMoves = useFriendMoves(s, handle, onJoinFriend, () => setPeopleOpen(false));
  useOwnStatus(handle);
  const live = events.find((e) => e.live && zones.find((z) => z.id === e.zoneId)?.canEnter);
  const next = live ? undefined : events.find((e) => !e.live);
  // inside a zone its own event (from the room) takes the strip's place; the preview borrows the zone's fixture event
  const demoEvent = previewProposal("cmp-event") ? events.find((e) => e.zoneId === s?.zoneId) : undefined;
  const zoneEvent = !inZone ? null : (s?.event ?? demoEvent ?? null);
  // a quiz is played in the arena, a lecture in the lecture hall
  const eventSpot = zoneEvent?.kind === "quiz" ? "arena" : zoneEvent?.kind === "lecture" ? "lecture" : null;
  const eventPlace = eventSpot ? places.find((p) => p.id === eventSpot) : undefined;
  const eventAction = !zoneEvent || zoneEvent.kind === "meetup" ? null
    : runs ? t(`zoneEvent.host.${zoneEvent.kind}`)
    : s?.spot !== eventSpot && eventPlace ? t(`zoneEvent.go.${zoneEvent.kind}`) : null;
  const actOnEvent = () => {
    if (!zoneEvent || zoneEvent.kind === "meetup") return;
    if (runs) return openHost(zoneEvent.kind);
    if (eventPlace) walk(eventPlace.go.x, eventPlace.go.z);
  };
  // previews have no video to play: a poster stands in, at a moment of a running lecture
  const demoVideo = previewProposal("cmp-video");
  // and one for a viewer who has not bought the lecture's course
  const demoLocked = previewProposal("cmp-locked");
  const lecture = s && demoLocked ? { ...s.lecture, locked: true, courseId: "c-demo", courseTitle: "HTML và CSS nền tảng" }
    : s && demoVideo ? { ...s.lecture, videoUrl: "demo", playing: true, position: 754 } : s?.lecture;
  const closeTip = () => {
    setTipDone(true);
    try {
      localStorage.setItem(MAP_TIP_KEY, "1");
    } catch {
      // storage blocked: the tip returns next visit
    }
  };
  const game: QuizGame | null = s?.quiz.lastGame ?? (forceSummary ? { myScore: 300, correct: 3, answered: 4, total: 5, rank: 3, players: 9, podium: [{ name: "Thảo Vy", score: 500, me: false }, { name: "Khoa", score: 400, me: false }, { name: "Bạn", score: 300, me: true }] } : null);

  return (
    <div data-moving={s?.moving ? "true" : undefined} className="contents">
      {/* where am I */}
      <div className="campus-hud-dim pointer-events-none absolute left-4 top-4 flex flex-col gap-2 md:left-6 md:top-5">
        <div className="campus-chunk pointer-events-auto flex items-center gap-3 py-2 pl-2 pr-4 max-sm:max-w-48">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand text-on-brand"><MapPin aria-hidden className="size-5" /></span>
          <span className="min-w-0">
            <b className="block truncate text-base leading-tight">{placeTitle}</b>
            {/* a dropped connection the SDK is resuming: the count would be stale, so the line says so instead */}
            {s?.link === "reconnecting" ? (
              <span role="status" className="flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-fg-muted">
                <span className="campus-live-dot size-1.5 rounded-full bg-warn text-warn" />
                {t("access.reconnecting")}
              </span>
            ) : (
              <span className="flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-fg-muted">
                <span className="campus-live-dot size-1.5 rounded-full bg-ok text-ok" />
                {s ? t("hud.online", { online: s.online, capacity: s.capacity }) : "…"}
                {!inZone && channels > 1 && <> · {t("lobby.channel", { n: channel })}</>}
                {inZone && s && s.spot !== "zone" && <> · {t(`hud.spots.${s.spot}`)}</>}
              </span>
            )}
          </span>
          {sessionXp > 0 && <span key={sessionXp} className="campus-pop ml-1 inline-flex items-center gap-1 rounded-full bg-pop px-2.5 py-1 text-xs font-extrabold text-on-pop"><Sparkles aria-hidden className="size-3" />{t("hud.xpToday", { xp: sessionXp })}</span>}
        </div>
        {inZone && (
          <Button variant="secondary" size="sm" onClick={() => handle?.leaveZone()} className={cn("campus-chunk pointer-events-auto self-start", (ses?.session ? "max-lg:hidden" : activity && "max-md:hidden"))}><ArrowLeft aria-hidden />{t("hud.toPlazaNow")}</Button>
        )}
        {zoneEvent && <ZoneEventBanner event={zoneEvent} action={eventAction} onAct={actOnEvent} className={cn((ses?.session ? "max-lg:hidden" : activity && "max-md:hidden"))} />}
        {!zoneEvent && (live || next) && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => (live ? handle?.enterZone(live.zoneId) : setQuick(true))}
            className={cn("campus-chunk pointer-events-auto h-auto max-w-72 justify-start gap-2 self-start py-1.5 text-left text-xs", (ses?.session ? "max-lg:hidden" : activity && "max-md:hidden"))}
          >
            <span className={cn("campus-live-dot size-2 shrink-0 rounded-full", live ? "bg-bad text-bad" : "bg-warn text-warn")} />
            <span className="truncate">{live ? t("hud.liveStrip", { title: live.title }) : t("hud.nextStrip", { title: next!.title, time: new Date(next!.startsAt).toLocaleTimeString(localeOf(), { hour: "2-digit", minute: "2-digit" }) })}</span>
            {live && <ArrowRight aria-hidden />}
          </Button>
        )}
        {inZone && (
          <span className={cn("pointer-events-auto flex gap-1.5 self-start", (ses?.session ? "max-lg:hidden" : activity && "max-md:hidden"))}>
            <BoardButton />
            {club?.mine && <Button variant="tactile" size="sm" className="bg-ink text-white hover:bg-ink/90" onClick={() => setOwner(true)}><Crown aria-hidden className="text-pop" />{t("hud.clubOwner")}</Button>}
          </span>
        )}
        {runs && inZone && (
          <Button variant="tactile" size="sm" className="pointer-events-auto self-start bg-ink text-white hover:bg-ink/90" onClick={() => openHost()}><Crown aria-hidden className="text-pop" />{t(club ? "host.openClub" : "host.open")}</Button>
        )}
      </div>

      {/* tools */}
      <div className="campus-hud-dim absolute right-4 top-4 flex items-center gap-2 md:right-6 md:top-5">
        <ViewToggle view={view} onView={onView} className="max-sm:hidden" />
        {/* clubs by name, so joining one does not need the walk to the signpost */}
        <button type="button" aria-label={t("hud.clubs")} onClick={() => setClubsOpen(true)} className="campus-chunk flex h-11 items-center gap-1.5 px-3 text-sm font-semibold hover:bg-soft">
          <Tent aria-hidden className="size-4" /><span className="max-md:sr-only">{t("hud.clubs")}</span>
        </button>
        <div className="campus-chunk flex items-center gap-0.5 p-1">
          <Tooltip content={<span className="flex items-center gap-1.5">{t("hud.quick")}<Kbd>⌘K</Kbd></span>}>
            <button type="button" aria-label={t("hud.quick")} onClick={() => setQuick(true)} className={cn("grid size-9 place-items-center rounded-full text-fg-muted hover:bg-soft hover:text-fg", ses && "max-sm:hidden")}><Sparkle aria-hidden className="size-4" /></button>
          </Tooltip>
          {ses && <><span aria-hidden className="mx-0.5 h-5 w-px bg-line" /><SessionsButton count={ses.rows.length} active={!!ses.session} open={ses.open} onOpen={ses.onOpen} /><span aria-hidden className="mx-0.5 h-5 w-px bg-line" /></>}
          <Tooltip content={<span className="flex items-center gap-1.5">{t("hud.map")}<Kbd>M</Kbd></span>}>
            <button type="button" aria-label={t("hud.map")} onClick={() => setMapOpen(true)} className="grid size-9 place-items-center rounded-full text-fg-muted hover:bg-soft hover:text-fg"><MapIcon aria-hidden className="size-4" /></button>
          </Tooltip>
          {/* modal, so a click beside it does not walk the avatar; closed under a confirm, as two focus traps fight */}
          <Popover
            modal
            open={peopleOpen && !confirmOpen}
            onOpenChange={(open) => {
              setPeopleOpen(open);
              if (open) void friends.refetch();
            }}
          >
            <Tooltip content={t("hud.people")}>
              <PopoverTrigger asChild>
                <button type="button" aria-label={t("hud.people")} className="relative grid size-9 place-items-center rounded-full text-fg-muted hover:bg-soft hover:text-fg">
                  <UserRoundSearch aria-hidden className="size-4" />
                  {s?.nearby.length ? <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-xs font-bold leading-none text-on-brand">{s.nearby.length}</span> : null}
                </button>
              </PopoverTrigger>
            </Tooltip>
            {/* the focus trap moves focus without scrolling; the list scrolls, so whatever gets focus is brought into view */}
            <PopoverContent align="end" collisionPadding={{ bottom: 96 }} onFocusCapture={(e) => (e.target as HTMLElement).scrollIntoView?.({ block: "nearest" })} className="grid max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-2rem)] gap-4 overflow-y-auto">
              <MyStatusLine onEdit={() => { setPeopleOpen(false); setStatusOpen(true); }} />
              <FriendsOnlineGroup query={friends} moves={friendMoves} />
              <div className="border-t border-line pt-3">
                <NearbyPeople snap={s} moves={moves} onReport={(p) => { setPeopleOpen(false); setReporting(p); }} friend={!!handle?.online || isPreviewFrame()} />
              </div>
            </PopoverContent>
          </Popover>
          <Popover>
            <Tooltip content={t("hud.keys")}>
              <PopoverTrigger asChild>
                <button type="button" aria-label={t("hud.keys")} className="grid size-9 place-items-center rounded-full text-fg-muted hover:bg-soft hover:text-fg max-md:hidden"><Keyboard aria-hidden className="size-4" /></button>
              </PopoverTrigger>
            </Tooltip>
            <PopoverContent align="end" className="w-72"><KeyList view={view} /></PopoverContent>
          </Popover>
          <Tooltip content={t("hud.leave")}>
            <button type="button" aria-label={t("hud.leave")} onClick={onLeave} className="grid size-9 place-items-center rounded-full text-fg-muted hover:bg-bad-subtle hover:text-bad-strong"><LogOut aria-hidden className="size-4" /></button>
          </Tooltip>
        </div>
      </div>

      {/* the round map, the liveliest place, and a first-visit tip */}
      {s && !activity && !docked && (
        <div className="campus-hud-dim pointer-events-none absolute right-4 top-20 flex w-52 flex-col items-end gap-2 max-md:hidden md:right-6">
          <div className="campus-chunk campus-round pointer-events-auto relative size-48 p-1.5">
            <div className="size-full overflow-hidden rounded-full"><CampusMap variant="mini" snap={s} places={places} counts={counts} onOpen={() => setMapOpen(true)} /></div>
            <Tooltip content={<span className="flex items-center gap-1.5">{t("hud.mapOpen")}<Kbd>M</Kbd></span>}>
              <Button variant="secondary" size="iconSm" aria-label={t("hud.mapOpen")} onClick={() => setMapOpen(true)} className="campus-arrow absolute bottom-1 left-1"><Maximize2 aria-hidden /></Button>
            </Tooltip>
          </div>
          {busiest && busy && (
            <Button variant="secondary" size="sm" onClick={() => walk(busiest.go.x, busiest.go.z)} className="campus-chunk pointer-events-auto h-auto max-w-full gap-1.5 py-1.5 text-xs">
              <span className="campus-live-dot size-1.5 shrink-0 rounded-full bg-bad text-bad" />
              <span className="truncate">{t("hud.busiest", { place: busiest.label, count: busy[1] })}</span>
              <ArrowRight aria-hidden />
            </Button>
          )}
          {!tipDone && <MapTip onClose={closeTip} />}
        </div>
      )}
      {s && !tipDone && !ses?.invite && <div className="absolute bottom-36 right-4 w-60 pointer-coarse:bottom-68 md:hidden"><MapTip touch onClose={closeTip} /></div>}

      {/* a gate ahead */}
      {s?.gate && (
        <div className={cn("campus-chunk absolute left-1/2 top-20 flex -translate-x-1/2 items-center gap-3 px-4 py-2.5 md:top-5", s.gate.blocked && "ring-2 ring-warn")}>
          {s.gate.locked ? <Lock aria-hidden className="size-5 text-warn" /> : <span className="campus-live-dot size-2.5 rounded-full bg-pop text-pop" />}
          <span>
            <b className="block text-sm">{s.gate.label}</b>
            <span className="block text-xs text-fg-muted">{s.gate.locked ? s.gate.sub : t("hud.gateOpen")}</span>
          </span>
        </div>
      )}

      {/* the activity where you stand */}
      {s && s.spot === "arena" && <QuizCardA snap={s} isHost={runs} below={!!ses?.session} />}
      {s && lecture && s.spot === "lecture" && <LectureCardA snap={s} lecture={lecture} handle={handle} isHost={runs} onHost={() => openHost("lecture")} demo={demoVideo} below={!!ses?.session} />}

      {/* the interactive place in reach: what E does here */}
      {s?.hotspot && !action && (
        <div className="absolute inset-x-4 bottom-24 flex justify-center max-sm:bottom-40 max-md:pointer-coarse:bottom-68 md:bottom-28">
          <Button variant="secondary" onClick={() => handle?.useHotspot()} className="campus-chunk campus-pop h-auto gap-2.5 py-2 pl-2 pr-4 text-sm">
            <Kbd className="max-md:hidden">E</Kbd>
            <span className="truncate font-bold">{hotspotPrompt(t, s.hotspot, zones)}</span>
            <ArrowRight aria-hidden />
          </Button>
        </div>
      )}

      {/* chat and emotes */}
      <div className={cn("campus-hud-dim absolute inset-x-4 bottom-4 flex justify-center md:bottom-6", docked && "lg:pr-94")}>
        <div className="campus-chunk flex w-full max-w-2xl items-center gap-2 p-2 max-sm:flex-col max-sm:items-stretch">
          <div className="flex items-center justify-center gap-1">
            <VoiceControl preview={previewProposal("cmp-voice") ? VOICE_PREVIEW : undefined} />
            {EMOTES.map((e, i) => (
              <Tooltip key={e} content={<span className="flex items-center gap-1.5">{t("hud.emotes")}<Kbd>{i + 1}</Kbd></span>}>
                <button type="button" onClick={() => handle?.emote(e)} aria-label={`${t("hud.emotes")} ${i + 1}`} className="grid size-11 place-items-center rounded-lg text-2xl transition-transform duration-fast ease-spring hover:scale-125 hover:bg-soft active:scale-95">{e}</button>
              </Tooltip>
            ))}
          </div>
          {/* inside a docked session the panel owns the chat: one input at a time, so a message never lands in the wrong place */}
          {docked && ses?.session ? null : <form onSubmit={send} className="campus-bubble flex min-w-0 flex-1 items-center gap-2 py-1 pl-4 pr-1">
            <input
              ref={chat} value={message} maxLength={120} onChange={(e) => setMessage(e.target.value)}
              placeholder={t("hud.chatPlaceholder")} aria-label={t("hud.chat")}
              className="min-w-0 flex-1 border-0 bg-transparent py-2 text-base outline-none placeholder:text-fg-muted focus:ring-0"
            />
            <Kbd className="max-md:hidden">Enter</Kbd>
            <Button type="submit" variant="tactile" size="icon" aria-label={t("hud.send")} className="rounded-full"><Send aria-hidden /></Button>
          </form>}
        </div>
      </div>

      {ses && <SessionsHud {...ses} busy={!!activity} onLessonShown={setCovered} />}

      <Joystick onMove={(x, y) => handle?.setStick(x, y)} className="bottom-32 left-6" />

      <div className={cn("pointer-events-none absolute inset-0 grid place-items-center bg-ink transition-opacity duration-slow", s?.transition ? "opacity-100" : "opacity-0")}>
        <p className="m-0 text-xl font-bold text-white">{s?.going === "hop" ? t("hud.hopping") : s?.going === "zone" ? t("hud.toZone", { zone: zoneTitle }) : t("hud.toPlaza")}</p>
      </div>

      <SummaryA open={summary && !!game} game={game} streakDays={streakDays} onClose={() => setSummary(false)} />
      {/* the HUD's button and the board in the world (E) open the same pin board */}
      <BoardDock
        place={inZone && s?.zoneId ? { kind: club ? "club" : "zone", id: s.zoneId } : null}
        placeTitle={zoneTitle}
        moderator={isHost || !!club?.mine}
        host={isHost}
        handle={handle}
        requested={action?.kind === "board"}
        onRequested={() => onAction(null)}
      />
      {club?.mine && (
        <ClubOwnerPanel
          open={owner}
          onClose={() => setOwner(false)}
          club={club}
          people={people}
          bans={bans}
          here={Math.max(0, (s?.online ?? 1) - 1)}
          defaultTab={previewProposal("cmp-owner") ? "members" : undefined}
          onArchived={() => { setOwner(false); handle?.leaveZone(); }}
        />
      )}
      <Dialog open={clubsOpen} onOpenChange={setClubsOpen}>
        <DialogContent size="md" title={t("hud.clubsTitle")} description={t("hud.clubsText")}>
          <ClubDirectory
            onEnter={(id) => { setClubsOpen(false); handle?.enterZone(id, clubs.find((c) => c.id === id)?.title); }}
            onCreate={() => { setClubsOpen(false); onCreateClub(); }}
          />
        </DialogContent>
      </Dialog>
      <HotspotDialog spot={action?.kind === "board" ? null : action} zones={zones} events={events} copy={copy} onCreateClub={() => { onAction(null); onCreateClub(); }} onEnterClub={(c) => { handle?.enterZone(c.id, c.title); onAction(null); }} clubs={clubs} onClose={() => onAction(null)} onWalk={(x, z) => { walk(x, z); onAction(null); }} onEnter={(id) => { handle?.enterZone(id); onAction(null); }} />
      {s && (
        <MapDialog
          open={mapOpen}
          onClose={() => setMapOpen(false)}
          snap={s}
          places={places}
          counts={counts}
          onWalk={(x, z) => { walk(x, z); setMapOpen(false); }}
          onHop={(x, z) => { handle?.teleport(x, z); setMapOpen(false); }}
        />
      )}
      {s && (
        <QuickTravel
          open={quick}
          onClose={() => setQuick(false)}
          places={places}
          zones={zones}
          clubs={clubs}
          inZone={!!inZone}
          onClub={(c) => { setQuick(false); handle?.enterZone(c.id, c.title); }}
          onPlace={(p) => { setQuick(false); handle?.teleport(p.go.x, p.go.z); }}
          onZone={(id) => { setQuick(false); handle?.enterZone(id); }}
          onPlaza={() => { setQuick(false); handle?.leaveZone(); }}
        />
      )}
      {runs && <HostPanel clubId={club?.id} open={hostPanel} tab={previewProposal("cmp-hostpeople") ? "people" : hostTab} onClose={() => setHostPanel(false)} snap={s} quizLeft={quizLeft} lectureHall={lectureHall} send={handle?.online ? handle.host : undefined} people={people} />}
      <WorldPeople handle={handle} viewer={viewer} moves={moves} onReport={setReporting} />
      <ReportDialog person={reporting} handle={handle} onClose={() => setReporting(null)} />
      <StatusDialog open={statusOpen} onClose={() => setStatusOpen(false)} handle={handle} />
    </div>
  );
}

/** Runs `fn` each time `n` grows; the value first seen is the baseline, so nothing fires for what happened before. */
function useOnGrow(n: number | null, fn: () => void) {
  const seen = useRef<number | null>(null);
  const fire = useEffectEvent(fn);
  useEffect(() => {
    // null is "not known yet": the next number is only a new starting point
    if (n !== null && seen.current !== null && n > seen.current) fire();
    seen.current = n;
  }, [n]);
}
