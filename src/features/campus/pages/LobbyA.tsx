import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, Plus, Bell, BellRing, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock, Coffee, Lock, MapPin, Presentation, Shirt, Tent, Trophy, Users, WifiOff, UsersRound } from "lucide-react";
import type { CampusEvent, CampusZone } from "@/shared/types";
import { toApiError } from "@/shared/api/errors";
import { useToastStore } from "@/shared/stores/toast-store";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { closeHost } from "@/features/auth";
import { isHostEmbed } from "@/shared/config/embed";
import { useEventReminder } from "../api/queries";
import { AvatarStage } from "../components/AvatarStage";
import { FaceStack } from "../components/bits";
import { facesFor } from "../lib/answers";
import { clock, dayLabel, lengthLabel, untilLabel } from "../lib/time";
import { FriendsOnlineCard } from "../components/FriendsOnline";
import { MyStatusLine, StatusDialog } from "../components/MyStatus";
import type { LobbyProps } from "./lobby-types";
import { ViewToggle } from "./ViewToggle";

const UPCOMING_SHOWN = 3;
// the server sends the reminder 15 minutes before the start, so the bell closes then
const REMIND_BEFORE_MS = 15 * 60_000;

const startsSoon = (startsAt: string, now = Date.now()) => new Date(startsAt).getTime() - now < REMIND_BEFORE_MS;

/**
 * "Sân chơi ấm": the campus diorama in golden light is the lobby's backdrop. Three pieces float over it, and only
 * three: what is live (with a light running round its edge), where you can go, and you with the one way in.
 */
export function LobbyA({ name, look, onChangeLook, view, onView, lobby, channel, onChannel, onEnterPlaza, onEnterZone, onCreateClub, backdrop, friends, onJoinFriend }: LobbyProps) {
  const { t } = useTranslation("campus");
  const { presence, zones, events } = lobby;
  const loading = presence.isPending || zones.isPending || events.isPending;
  const failed = presence.isError || zones.isError || events.isError;
  const channels = presence.data?.plaza ?? [];
  const online = channels.reduce((n, c) => n + c.online, 0);
  const live = (events.data ?? []).filter((e) => e.live);
  const upcoming = (events.data ?? []).filter((e) => !e.live);
  const allZones = [...(zones.data ?? [])].sort((a, b) => Number(b.canEnter) - Number(a.canEnter));
  const current = channels.find((c) => c.channel === channel) ?? channels[0];
  const first = name.trim().split(/\s+/).pop() ?? name;
  const [statusOpen, setStatusOpen] = useState(false);

  return (
    <div className="relative h-dvh overflow-hidden bg-ink font-learn text-fg">
      {backdrop}
      <StatusDialog open={statusOpen} onClose={() => setStatusOpen(false)} handle={null} />
      <div className="campus-vignette pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-ink/60 via-ink/20 to-transparent md:w-[46rem]" />

      <div className="absolute inset-x-0 bottom-28 top-0 overflow-y-auto pb-8 [mask-image:linear-gradient(to_bottom,#000_calc(100%-1.5rem),transparent)] md:bottom-32">
        <header className="flex items-center gap-3 px-4 pt-4 md:px-6 md:pt-5">
          {isHostEmbed() ? (
            <Button variant="secondary" size="sm" className="campus-glass" onClick={closeHost}><ArrowLeft aria-hidden />{t("back")}</Button>
          ) : (
            <Button asChild variant="secondary" size="sm" className="campus-glass">
              <Link to="/my-learning"><ArrowLeft aria-hidden />{t("back")}</Link>
            </Button>
          )}
          <span className="flex items-center gap-2 text-xl font-extrabold text-white drop-shadow">
            <span className="grid size-8 place-items-center rounded-md bg-pop text-on-pop shadow-md"><Tent aria-hidden className="size-4" /></span>{t("title")}
          </span>
          <span className="ml-auto"><ViewToggle view={view} onView={onView} /></span>
        </header>

        {failed ? (
          <div className="mx-auto mt-16 max-w-md px-4">
            <div className="campus-chunk p-6">
              <StateCard tone="error" icon={<WifiOff aria-hidden />} title={t("lobby.errorTitle")} text={t("lobby.errorText")} actions={<Button onClick={() => lobby.refetch()}>{t("lobby.retry")}</Button>} />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 px-4 pt-6 md:grid-cols-[minmax(0,30rem)_1fr_minmax(0,22rem)] md:px-6 md:pt-6">
            <section className="flex min-w-0 flex-col gap-5">
              <div className="text-white">
                <h1 className="m-0 text-4xl font-extrabold tracking-tight drop-shadow-md">{t("lobby.greeting", { name: first })}</h1>
                {loading ? <Skeleton className="mt-2 h-5 w-56 bg-white/20" /> : (
                  <p className="m-0 mt-2 flex items-center gap-2.5 text-lg font-semibold text-white/90">
                    <FaceStack people={facesFor("lobby", 4)} />
                    <span className="campus-live-dot size-2 shrink-0 rounded-full bg-pop text-pop" />{t("lobby.sub", { count: online })}
                  </p>
                )}
              </div>
              {loading ? <Skeleton className="h-64 rounded-xl" /> : live.length ? <LiveTicket event={live[0]} onJoin={() => onEnterZone(live[0].zoneId)} /> : (
                <div className="campus-chunk p-5">
                  <b className="text-lg">{t("lobby.liveNone")}</b>
                  <p className="m-0 mt-1 text-base text-fg-muted">{t("lobby.liveNoneText")}</p>
                </div>
              )}
              <ZoneCarousel loading={loading} zones={allZones} live={live} onEnter={onEnterZone} onCreateClub={onCreateClub} />
            </section>

            <span aria-hidden className="max-md:hidden" />

            <div className="grid min-w-0 content-start gap-5">
              <FriendsOnlineCard
                query={friends}
                moves={{ onJoin: onJoinFriend }}
                footer={<div className="mt-3 border-t border-line pt-2"><MyStatusLine onEdit={() => setStatusOpen(true)} /></div>}
              />
              <Upcoming loading={loading} events={upcoming} />
            </div>
          </div>
        )}
      </div>

      {/* you, the channel, and the one way in */}
      <div className="absolute inset-x-0 bottom-0 flex justify-center px-4 pb-4 md:pb-6">
        <div className="campus-chunk flex w-full max-w-2xl items-center gap-3 p-2.5 pr-3 md:gap-4">
          <button type="button" onClick={onChangeLook} className="campus-spotlight group relative shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50" aria-label={t("lobby.changeLook")}>
            <AvatarStage look={look} size={76} />
            <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-ink text-white shadow-md transition-transform duration-fast group-hover:scale-110"><Shirt aria-hidden className="size-3.5" /></span>
          </button>
          <span className="min-w-0 flex-1">
            <b className="line-clamp-2 break-words text-lg leading-tight">{name}</b>
            {current && channels.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="mt-0.5 inline-flex items-center gap-1.5 rounded-full bg-soft px-2.5 py-1 text-sm font-semibold text-fg-muted hover:text-fg max-sm:hidden">
                    <Users aria-hidden className="size-3.5" />{t("lobby.channel", { n: current.channel })} · {t("lobby.channelLoad", { online: current.online, capacity: current.capacity })}<ChevronDown aria-hidden className="size-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {channels.map((c) => (
                    <DropdownMenuItem key={c.channel} disabled={c.online >= c.capacity} onSelect={() => onChannel(c.channel)}>
                      {t("lobby.channel", { n: c.channel })}<span className="ml-auto pl-6 text-xs tabular-nums text-fg-muted">{c.online >= c.capacity ? t("lobby.channelFull") : t("lobby.channelLoad", { online: c.online, capacity: c.capacity })}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : <span className="mt-0.5 block text-sm text-fg-muted">{t("lobby.changeLook")}</span>}
          </span>
          <span className="campus-halo shrink-0">
            <Button variant="tactile" size="lg" className="bg-pop text-on-pop hover:bg-pop max-sm:h-11 max-sm:px-4 max-sm:text-base" onClick={onEnterPlaza}>{t("lobby.enterPlaza")}</Button>
          </span>
        </div>
      </div>
    </div>
  );
}

function LiveTicket({ event, onJoin }: { event: CampusEvent; onJoin: () => void }) {
  const { t } = useTranslation("campus");
  return (
    <article className="campus-shine rounded-xl">
      <div className="campus-chunk-ink relative overflow-hidden p-5 md:p-6">
        <span aria-hidden className="absolute -right-12 -top-12 size-48 rounded-full bg-brand/50 blur-3xl" />
        <span aria-hidden className="absolute -bottom-16 left-10 size-40 rounded-full bg-pop/25 blur-3xl" />
        <div className="relative flex items-center gap-2">
          <Badge tone="bad" className="gap-1.5 bg-bad text-white"><span className="campus-live-dot size-1.5 rounded-full bg-white text-white" />{t("lobby.live")}</Badge>
          <Badge tone="solid" className="bg-white/15">{t(`kinds.${event.kind}`)}</Badge>
          <span className="ml-auto text-sm font-bold tabular-nums text-pop">{untilLabel(t, event.startsAt, event.endsAt)}</span>
        </div>
        <h2 className="relative m-0 mt-4 text-balance text-3xl font-extrabold leading-tight">{event.title}</h2>
        <p className="relative m-0 mt-2 text-base text-white/75">{event.zoneTitle} · {event.ownerName}</p>
        <div className="relative mt-5 flex items-center gap-3">
          <FaceStack people={facesFor(event.id, 4)} extra={19} />
          <span className="text-sm text-white/75">{t("lobby.inside", { count: 23 })}</span>
          {event.canEnter ? (
            <Button variant="tactile" size="lg" className="ml-auto bg-pop text-on-pop hover:bg-pop" onClick={onJoin}>{t("lobby.join")}</Button>
          ) : (
            <span className="ml-auto inline-flex items-center gap-1 text-sm text-white/75"><Lock aria-hidden className="size-3.5" />{t("lobby.locked", { owner: event.ownerName })}</span>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * The zones as a carousel of postcards: a cover in the zone's own colours, its host, what it teaches and who is
 * there now. Arrows page it on desktop, a swipe on touch; the edges fade where more cards wait.
 */
function ZoneCarousel({ loading, zones, live, onEnter, onCreateClub }: { loading: boolean; zones: CampusZone[]; live: CampusEvent[]; onEnter: (id: string) => void; onCreateClub: () => void }) {
  const { t } = useTranslation("campus");
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setEdge({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4 });
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", measure); ro.disconnect(); };
  }, [loading, zones.length]);

  const page = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: still ? "auto" : "smooth" });
  };

  if (loading) return <Skeleton className="h-64 rounded-xl" />;
  if (!zones.length) {
    return (
      <div className="grid gap-3">
        <div className="campus-chunk p-4">
          <b className="text-base">{t("lobby.emptyZones")}</b>
          <p className="m-0 mt-1 text-sm text-fg-muted">{t("lobby.emptyZonesText")}</p>
        </div>
        <NewClubCard onCreate={onCreateClub} />
      </div>
    );
  }
  const open = zones.filter((z) => z.canEnter).length;
  return (
    <section aria-labelledby="campus-zones">
      <div className="mb-2.5 flex items-center gap-2">
        <h2 id="campus-zones" className="m-0 text-sm font-extrabold uppercase tracking-wide text-white drop-shadow">{t("lobby.yourZones")}</h2>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold tabular-nums text-white backdrop-blur">{t("lobby.zonesCount", { open, count: zones.length })}</span>
        {!(edge.start && edge.end) && (
          <span className="ml-auto flex gap-1.5 max-md:hidden">
            <Button variant="secondary" size="iconSm" className="campus-arrow" aria-label={t("lobby.zonesPrev")} disabled={edge.start} onClick={() => page(-1)}><ChevronLeft aria-hidden /></Button>
            <Button variant="secondary" size="iconSm" className="campus-arrow" aria-label={t("lobby.zonesNext")} disabled={edge.end} onClick={() => page(1)}><ChevronRight aria-hidden /></Button>
          </span>
        )}
      </div>
      <ul ref={track} data-start={edge.start} data-end={edge.end} onFocus={(e) => e.target.scrollIntoView({ block: "nearest", inline: "nearest" })} className="campus-track m-0 flex list-none snap-x snap-mandatory gap-3 overflow-x-auto p-0 pb-2 pt-1">
        {zones.map((z, i) => <li key={z.id} className="w-60 shrink-0 snap-start"><Postcard zone={z} hue={i % 4} live={live.find((e) => e.zoneId === z.id)} onEnter={onEnter} /></li>)}
        <li className="w-60 shrink-0 snap-start"><NewClubCard onCreate={onCreateClub} /></li>
      </ul>
    </section>
  );
}

/** Clubs do not depend on zones, so the card stays when there is none. */
function NewClubCard({ onCreate }: { onCreate: () => void }) {
  const { t } = useTranslation("campus");
  return (
    <button type="button" onClick={onCreate} className="campus-postcard campus-newclub group flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl p-4 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pop">
      <span className="grid size-12 place-items-center rounded-full bg-pop text-on-pop shadow-md transition-transform duration-fast group-hover:scale-110"><Plus aria-hidden className="size-6" /></span>
      <b className="text-base">{t("lobby.createClub")}</b>
      <span className="text-sm text-fg-muted">{t("lobby.createClubText")}</span>
    </button>
  );
}

function Postcard({ zone: z, hue, live, onEnter }: { zone: CampusZone; hue: number; live?: CampusEvent; onEnter: (id: string) => void }) {
  const { t } = useTranslation("campus");
  const initial = z.title.split(/\s+/).pop()?.[0];
  const status = !z.canEnter ? (
    <span className="campus-cover-pill"><Lock aria-hidden className="size-3" />{t("lobby.zoneLocked")}</span>
  ) : live ? (
    <span className="campus-cover-pill" data-live="true"><span className="campus-live-dot size-1.5 rounded-full bg-white text-white" />{t("lobby.zoneLive", { kind: t(`kinds.${live.kind}`) })}</span>
  ) : z.online ? (
    <span className="campus-cover-pill"><span className="campus-live-dot size-1.5 rounded-full bg-ok text-ok" />{t("lobby.zoneHere", { count: z.online })}</span>
  ) : (
    <span className="campus-cover-pill">{t("lobby.zoneQuiet")}</span>
  );
  return (
    <button
      type="button"
      onClick={() => z.canEnter && onEnter(z.id)}
      aria-disabled={!z.canEnter}
      className={cn("campus-chunk campus-postcard group flex h-full w-full flex-col overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pop", !z.canEnter && "cursor-default")}
    >
      <span className="relative block shrink-0">
        <span className={cn("campus-cover relative block h-20", z.canEnter ? `campus-emblem-${hue}` : "campus-cover-locked")}>
          <span aria-hidden className="campus-cover-letter">{initial}</span>
          <span className="absolute left-2.5 top-2.5">{status}</span>
        </span>
        <span aria-hidden title={z.ownerName} className="absolute -bottom-4 left-3 grid size-9 place-items-center rounded-full bg-surface text-sm font-extrabold text-ink shadow-md ring-2 ring-surface">
          {z.ownerName.split(/\s+/).pop()?.[0]}
        </span>
      </span>
      <span className="flex flex-1 flex-col px-3 pb-3 pt-6">
        <b className="line-clamp-1 text-base leading-snug">{z.title}</b>
        <span className="truncate text-xs font-semibold text-fg-muted">{z.ownerName}</span>
        <span className="mt-1.5 line-clamp-2 text-sm leading-snug text-fg-muted">{z.subtitle}</span>
        {z.canEnter && z.sessions > 0 && (
          <span className="mt-2 flex items-center gap-1.5 text-xs font-bold text-brand"><UsersRound aria-hidden className="size-3.5 shrink-0" />{t("lobby.zoneSessions", { count: z.sessions })}</span>
        )}
        <span className="mt-auto flex items-center gap-2 pt-3">
          {z.canEnter ? (
            <>
              {z.online ? <FaceStack people={facesFor(z.id, 3)} extra={Math.max(0, z.online - 3)} /> : <span className="text-xs text-fg-muted">{t("lobby.zoneBeFirst")}</span>}
              <span className="ml-auto inline-flex items-center gap-1 text-sm font-bold text-brand transition-transform duration-fast group-hover:translate-x-0.5">{t("lobby.zoneEnter")}<ArrowRight aria-hidden className="size-3.5" /></span>
            </>
          ) : (
            <span className="text-xs font-semibold text-fg-muted">{t("lobby.locked", { owner: z.ownerName })}</span>
          )}
        </span>
      </span>
    </button>
  );
}

const KIND_ICON = { quiz: Trophy, lecture: Presentation, meetup: Coffee } as const;

/**
 * What is coming: the next event leads as its own card with a countdown and a reminder, the rest run down a
 * timeline grouped by day. A filter narrows it to the zones you can enter.
 */
export function Upcoming({ loading, events }: { loading: boolean; events: CampusEvent[] }) {
  const { t } = useTranslation("campus");
  const [all, setAll] = useState(false);
  const [mine, setMine] = useState(false);
  const toast = useToastStore((st) => st.addToast);
  const reminder = useEventReminder((error, on) => {
    if (toApiError(error)?.status === 409) toast(t("lobby.remindSoon"), "info");
    else toast(t(on ? "lobby.remindFailed" : "lobby.unremindFailed"), "error");
  });
  const remind = (e: CampusEvent) => reminder.mutate({ id: e.id, on: !e.reminded });
  const list = mine ? events.filter((e) => e.canEnter) : events;
  const [next, ...rest] = list;
  const shown = all ? rest : rest.slice(0, UPCOMING_SHOWN - 1);
  const days = shown.reduce<{ day: string; items: CampusEvent[] }[]>((acc, e) => {
    const day = dayLabel(t, e.startsAt);
    if (acc.at(-1)?.day === day) acc.at(-1)!.items.push(e); else acc.push({ day, items: [e] });
    return acc;
  }, []);

  return (
    <section aria-labelledby="campus-upcoming" className="campus-chunk flex min-w-0 flex-col self-start p-4 md:p-5">
      <header className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand text-on-brand shadow-sm"><CalendarDays aria-hidden className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <h2 id="campus-upcoming" className="m-0 text-lg font-extrabold leading-tight">{t("lobby.upcoming")}</h2>
          {!loading && <span className="block truncate text-xs font-semibold text-fg-muted">{t("lobby.upcomingCount", { count: events.length })}</span>}
        </span>
        {!loading && events.length > 0 && (
          <span role="group" aria-label={t("lobby.filter")} className="flex shrink-0 rounded-full bg-soft p-0.5">
            {([false, true] as const).map((v) => (
              <Button key={String(v)} variant="ghost" size="sm" aria-pressed={mine === v} onClick={() => setMine(v)} className={cn("h-7 rounded-full px-2.5 text-xs", mine === v && "bg-surface text-fg shadow-xs hover:bg-surface")}>
                {v ? t("lobby.filterMine") : t("lobby.filterAll")}
              </Button>
            ))}
          </span>
        )}
      </header>

      {loading ? <div className="mt-4 grid gap-3"><Skeleton className="h-36 rounded-lg" />{[0, 1].map((i) => <Skeleton key={i} className="h-12" />)}</div> : !next ? (
        <div className="mt-4 rounded-lg bg-soft p-4 text-center">
          <CalendarDays aria-hidden className="mx-auto size-6 text-fg-subtle" />
          <p className="m-0 mt-1.5 text-sm font-semibold text-fg-muted">{mine ? t("lobby.upcomingNoneMine") : t("lobby.upcomingNone")}</p>
        </div>
      ) : (
        <>
          <NextUp event={next} onRemind={() => remind(next)} />
          {days.map((g) => (
            <div key={g.day} className="mt-4 min-w-0">
              <h3 className="m-0 mb-1 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-fg-subtle">{g.day}<span aria-hidden className="h-px flex-1 bg-line" /></h3>
              <ol className="campus-timeline m-0 list-none p-0">
                {g.items.map((e) => <TimelineRow key={e.id} event={e} onRemind={() => remind(e)} />)}
              </ol>
            </div>
          ))}
          {rest.length > UPCOMING_SHOWN - 1 && (
            <Button variant="ghost" size="sm" className="mt-2 self-stretch" onClick={() => setAll(!all)}>
              {all ? t("lobby.showLess") : t("lobby.showMore", { count: rest.length - (UPCOMING_SHOWN - 1) })}<ChevronDown aria-hidden className={cn("transition-transform duration-fast", all && "rotate-180")} />
            </Button>
          )}
        </>
      )}
    </section>
  );
}

function KindChip({ kind }: { kind: CampusEvent["kind"] }) {
  const { t } = useTranslation("campus");
  const Icon = KIND_ICON[kind];
  return <span className={cn("campus-kind inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold", `campus-kind-${kind}`)}><Icon aria-hidden className="size-3" />{t(`kinds.${kind}`)}</span>;
}

/** The bell: a reminder 15 minutes before the start. Closed inside those 15 minutes, with a hint to go straight in. */
function RemindButton({ event: e, onRemind, full }: { event: CampusEvent; onRemind: () => void; full?: boolean }) {
  const { t } = useTranslation("campus");
  const reminded = e.reminded;
  const soon = startsSoon(e.startsAt);
  const icon = reminded ? <BellRing aria-hidden className="campus-bell" /> : <Bell aria-hidden />;
  const tip = soon ? t("lobby.remindSoon") : reminded ? t("lobby.remindedHint") : t("lobby.remindHint");
  const button = full ? (
    <Button variant={reminded ? "soft" : "secondary"} size="sm" aria-pressed={reminded} disabled={soon} onClick={onRemind} className={cn("shrink-0", !reminded && "ring-1 ring-line-strong")}>
      {icon}{reminded ? t("lobby.reminded") : t("lobby.remind")}
    </Button>
  ) : (
    <Button variant={reminded ? "soft" : "ghost"} size="iconSm" aria-label={t("lobby.remindHint")} aria-pressed={reminded} disabled={soon} onClick={onRemind}>{icon}</Button>
  );
  if (!soon) return <Tooltip content={tip}>{button}</Tooltip>;
  // a disabled button takes neither hover nor focus, so the hint hangs on a wrapper that does
  return (
    <Tooltip content={tip}>
      <span tabIndex={0} className="inline-flex shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50">{button}</span>
    </Tooltip>
  );
}

/** The next event, as a card of its own: when, how long, where, and the reminder as a real button. */
function NextUp({ event: e, onRemind }: { event: CampusEvent; onRemind: () => void }) {
  const { t } = useTranslation("campus");
  const until = untilLabel(t, e.startsAt, e.endsAt);
  // untilLabel counts down only inside three hours; past that it names the clock time
  const soon = until !== clock(e.startsAt);
  return (
    <article className={cn("campus-next relative mt-4 overflow-hidden rounded-lg p-3.5", `campus-next-${e.kind}`)}>
      <div className="flex items-center gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-fg-muted">{t("lobby.next")}</span>
        <span className={cn("ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums", soon ? "bg-ink text-white" : "bg-surface text-fg")}>
          <Clock aria-hidden className="size-3" />{soon ? until : dayLabel(t, e.startsAt)}
        </span>
      </div>
      <div className="mt-2.5 flex gap-3">
        <span className="grid w-14 shrink-0 content-center rounded-md bg-surface py-1.5 text-center shadow-xs">
          <b className="text-lg leading-tight tabular-nums">{clock(e.startsAt)}</b>
          <span className="text-xs font-semibold text-fg-muted">{lengthLabel(t, e.startsAt, e.endsAt)}</span>
        </span>
        <span className="min-w-0 flex-1">
          <KindChip kind={e.kind} />
          <b className="mt-1 line-clamp-2 text-base leading-snug">{e.title}</b>
          {e.courseTitle && <span className="mt-1 flex min-w-0 items-center gap-1 text-xs font-semibold text-fg-muted"><Users aria-hidden className="size-3 shrink-0" /><span className="truncate">{t("lobby.forCourse", { title: e.courseTitle })}</span></span>}
        </span>
      </div>
      <p className="m-0 mt-2 flex items-center gap-1.5 text-xs text-fg-muted"><MapPin aria-hidden className="size-3 shrink-0" /><span className="truncate">{e.zoneTitle} · {e.ownerName}</span></p>
      <div className="mt-3 flex items-center gap-2">
        {e.canEnter ? (
          <span className="text-xs font-semibold text-ok-strong">{t("lobby.canJoin")}</span>
        ) : (
          <Link to="/courses" className="inline-flex min-w-0 items-start gap-1 text-xs font-semibold leading-snug text-fg-muted underline-offset-2 hover:text-fg hover:underline">
            <Lock aria-hidden className="mt-0.5 size-3 shrink-0" /><span className="line-clamp-2">{t("lobby.locked", { owner: e.ownerName })}</span>
          </Link>
        )}
        <span className="ml-auto"><RemindButton full event={e} onRemind={onRemind} /></span>
      </div>
    </article>
  );
}

function TimelineRow({ event: e, onRemind }: { event: CampusEvent; onRemind: () => void }) {
  const { t } = useTranslation("campus");
  const Icon = KIND_ICON[e.kind];
  return (
    <li className="group flex min-w-0 items-start gap-2.5 rounded-md py-2 pl-1 pr-1 transition-colors duration-fast hover:bg-soft">
      <b className="w-11 shrink-0 pt-0.5 text-sm tabular-nums">{clock(e.startsAt)}</b>
      <span className={cn("campus-dot relative mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white", `campus-dot-${e.kind}`)}><Icon aria-hidden className="size-3" /></span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-bold leading-snug">{e.title}</span>
        <span className="mt-0.5 flex items-center gap-1 text-xs text-fg-muted">
          {!e.canEnter && <Lock aria-hidden className="size-3 shrink-0" />}
          <span className="truncate">{t(`kinds.${e.kind}`)} · {lengthLabel(t, e.startsAt, e.endsAt)} · {e.zoneTitle}</span>
        </span>
      </span>
      <RemindButton event={e} onRemind={onRemind} />
    </li>
  );
}
