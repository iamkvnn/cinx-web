import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Check, DoorOpen, GraduationCap, Lock, MessagesSquare, MoreHorizontal, Plus, Presentation, Sparkles, Trophy, Users, WifiOff } from "lucide-react";
import { clock, dayLabel, untilLabel, useCampusLobby, useCancelEvent, useMyCampusZone, useSaveMyZone } from "@/features/campus/entry";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import type { CampusEvent, CampusEventKind, MyCampusZone } from "@/shared/types";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Field, Input, Textarea } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { Progress } from "@/shared/ui/Progress";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { ScheduleDialog } from "./ScheduleDialog";
import "@/features/campus/campus.css";
import { localeOf } from "@/shared/i18n";

const KIND_ICON: Record<CampusEventKind, typeof Trophy> = { quiz: Trophy, lecture: Presentation, meetup: MessagesSquare };
const KIND_TINT: Record<CampusEventKind, string> = { quiz: "bg-warn-subtle text-warn-strong", lecture: "bg-brand-subtle text-brand", meetup: "bg-ok-subtle text-ok-strong" };
const KIND_EDGE: Record<CampusEventKind, string> = { quiz: "border-warn", lecture: "border-brand", meetup: "border-ok" };

/**
 * Studio › Campus: the week's schedule first (seven days, one click to add an event on a day), with the zone's details
 * and what the plan allows in a rail beside it.
 */
export function CampusStudioPage() {
  const { t } = useTranslation("campus");
  const mine = useMyCampusZone();
  const lobby = useCampusLobby();
  const [scheduling, setScheduling] = useState<{ open: boolean; day?: Date; event?: CampusEvent }>({ open: false });
  const m = mine.data;
  const events = (lobby.events.data ?? []).filter((e) => m?.zone && e.zoneId === m.zone.id);
  const left = m ? remaining(m.plan.eventsScheduled, m.usage.eventsScheduled) : null;

  useEffect(() => {
    document.title = `${t("studio.title")} | Cinx Studio`;
  }, [t]);

  const head = (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1">
        <p className="m-0 text-xs font-bold uppercase tracking-wide text-fg-muted">{t("studio.eyebrow")}</p>
        <h1 className="m-0 mt-1 text-3xl font-extrabold">{m?.zone?.title ?? t("studio.title")}</h1>
        {m?.zone && (
          <p className="m-0 mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
            <span className="inline-flex items-center gap-1.5"><span className="campus-live-dot size-2 rounded-full bg-ok text-ok" />{t("studio.online", { n: m.zone.online })}</span>
            {m.stats && <span className="inline-flex items-center gap-1.5"><GraduationCap aria-hidden className="size-4" />{t("studio.metaLearners", { n: m.stats.learners })}</span>}
            {m.stats && <span className="inline-flex items-center gap-1.5"><Trophy aria-hidden className="size-4" />{t("studio.metaGames", { n: m.stats.quizGames, avg: m.stats.avgPlayers })}</span>}
          </p>
        )}
      </div>
      {m?.zone && (
        <>
          <Button variant="secondary" disabled={left !== null && left <= 0} onClick={() => setScheduling({ open: true })}><Plus aria-hidden />{t("studio.schedule")}</Button>
          <Tooltip content={t("studio.openHint")}>
            <Button asChild><Link to={`/campus?zone=${m.zone.id}`}><DoorOpen aria-hidden />{t("studio.open")}</Link></Button>
          </Tooltip>
        </>
      )}
    </div>
  );

  let body;
  if (mine.isPending) body = <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]"><Skeleton className="h-80 rounded-lg" /><Skeleton className="h-80 rounded-lg" /></div>;
  else if (mine.isError || !m) body = <StateCard framed tone="error" icon={<WifiOff aria-hidden />} title={t("studio.errorTitle")} text={t("lobby.errorText")} actions={<Button onClick={() => void mine.refetch()}>{t("lobby.retry")}</Button>} />;
  else if (!m.zone) body = <NoZone mine={m} />;
  else body = <Schedule mine={m} events={events} left={left} onSchedule={(day) => setScheduling({ open: true, day })} onEdit={(event) => setScheduling({ open: true, event })} />;

  return (
    <div className="px-7 pb-14 pt-5 max-md:px-4">
      {head}
      {body}
      <ScheduleDialog key={scheduling.event?.id ?? scheduling.day?.toISOString() ?? "now"} open={scheduling.open} day={scheduling.day} event={scheduling.event} left={left} onClose={() => setScheduling({ open: false })} />
    </div>
  );
}

function remaining(limit: number | null, used: number) {
  return limit === null ? null : Math.max(0, limit - used);
}

function Schedule({ mine, events, left, onSchedule, onEdit }: { mine: MyCampusZone; events: CampusEvent[]; left: number | null; onSchedule: (day: Date) => void; onEdit: (event: CampusEvent) => void }) {
  const { t } = useTranslation("campus");
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i));
  const same = (a: Date, iso: string) => new Date(iso).toDateString() === a.toDateString();
  const later = events.filter((e) => new Date(e.startsAt) >= new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7));
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid min-w-0 gap-4">
        <section className="rounded-lg bg-surface p-4 shadow-sm">
          <header className="mb-3 flex items-center gap-2">
            <h2 className="m-0 text-lg font-bold">{t("studio.week")}</h2>
            <Badge>{events.length - later.length}</Badge>
          </header>
          <div className="grid grid-cols-7 gap-2 max-xl:grid-cols-1">
            {days.map((d, i) => {
              const list = events.filter((e) => same(d, e.startsAt));
              return (
                <div key={i} className={cn("flex min-w-0 flex-col gap-2 rounded-md p-2 xl:min-h-60", i === 0 ? "bg-brand-subtle/60" : "bg-soft/60")}>
                  <span className="flex items-baseline justify-between">
                    <b className={cn("text-xs uppercase", i === 0 ? "text-brand" : "text-fg-muted")}>{d.toLocaleDateString(localeOf(), { weekday: "short" })}</b>
                    <b className={cn("text-lg tabular-nums", i === 0 && "text-brand")}>{d.getDate()}</b>
                  </span>
                  {list.map((e) => <EventBlock key={e.id} event={e} onEdit={onEdit} />)}
                  <Tooltip content={t("studio.schedule")}>
                    <button type="button" onClick={() => onSchedule(d)} aria-label={`${t("studio.schedule")} ${d.toLocaleDateString(localeOf())}`} disabled={left !== null && left <= 0} className="mt-auto grid h-8 place-items-center rounded-sm text-fg-muted transition-colors duration-fast hover:bg-surface hover:text-brand disabled:opacity-40">
                      <Plus aria-hidden className="size-4" />
                    </button>
                  </Tooltip>
                </div>
              );
            })}
          </div>
          {later.length === 0 && <p className="m-0 mt-3 text-sm text-fg-muted">{t("studio.laterNone")}</p>}
        </section>
        {later.length > 0 && <Agenda events={later} title={t("studio.later")} onEdit={onEdit} />}
      </div>
      <aside className="grid gap-4">
        <ZoneCard mine={mine} />
        <section className="rounded-lg bg-surface p-5 shadow-sm">
          <h2 className="m-0 text-lg font-bold">{t("studio.plan")}</h2>
          <dl className="m-0 mt-3 grid gap-3">
            <Meter label={t("studio.capacity")} value={t("studio.people", { n: mine.plan.capacity })} />
            <Meter label={t("studio.quizGames")} value={usageSub(t, mine.plan.quizSessions, mine.usage.quizSessions)} limit={mine.plan.quizSessions} used={mine.usage.quizSessions} />
            <Meter label={t("studio.events")} value={usageSub(t, mine.plan.eventsScheduled, mine.usage.eventsScheduled)} limit={mine.plan.eventsScheduled} used={mine.usage.eventsScheduled} />
          </dl>
          <ul className="m-0 mt-4 grid list-none gap-2 p-0">
            <Feature on={mine.plan.lectureHall} label={t("studio.lectureHall")} />
            <Feature on={mine.plan.leaderboard} label={t("studio.leaderboard")} />
          </ul>
          <Upgrade mine={mine} left={left} />
        </section>
      </aside>
    </div>
  );
}

function EventBlock({ event: e, onEdit }: { event: CampusEvent; onEdit: (event: CampusEvent) => void }) {
  const { t } = useTranslation("campus");
  const Icon = KIND_ICON[e.kind];
  const cancel = useCancelEvent();
  const confirm = useConfirmStore((s) => s.confirm);
  const ask = async () => {
    const ok = await confirm({ title: t("studio.cancelConfirm", { title: e.title }), message: t("studio.cancelText"), confirmText: t("studio.cancelEvent"), cancelText: t("studio.keep"), type: "danger" });
    if (ok) cancel.mutate(e.id);
  };
  return (
    <div className={cn("group relative rounded-sm border-l-4 p-2 text-xs shadow-xs", e.live ? "border-pop bg-ink text-white" : cn("bg-surface", KIND_EDGE[e.kind]))}>
      <span className={cn("flex items-center gap-1 font-bold", !e.live && "text-fg-muted")}>
        {e.live ? <span className="campus-live-dot size-1.5 rounded-full bg-pop text-pop" /> : <Icon aria-hidden className="size-3" />}{clock(e.startsAt)}
      </span>
      <span className="mt-0.5 line-clamp-3 block break-words font-semibold leading-snug">{e.title}</span>
      {e.live && <span className="mt-1 block text-white/70">{untilLabel(t, e.startsAt, e.endsAt)}</span>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="iconSm" aria-label={t("studio.cancelEvent")} className={cn("absolute right-0.5 top-0.5 size-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100", e.live && "text-white hover:bg-white/10")}><MoreHorizontal aria-hidden className="size-3.5" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {e.live ? null : <DropdownMenuItem onSelect={() => onEdit(e)}>{t("studio.editEvent")}</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => void ask()} className="text-bad-strong">{t("studio.cancelEvent")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function Meter({ label, value, limit, used }: { label: string; value: string; limit?: number | null; used?: number }) {
  const out = limit !== undefined && limit !== null && (used ?? 0) >= limit;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <dt className="text-sm font-semibold">{label}</dt>
        <dd className={cn("m-0 text-sm tabular-nums", out ? "font-bold text-bad-strong" : "text-fg-muted")}>{value}</dd>
      </div>
      {limit !== undefined && limit !== null && limit > 0 && <Progress className="mt-1.5" value={used ?? 0} max={limit} label={label} size="sm" tone={out ? "pop" : "brand"} />}
    </div>
  );
}

function ZoneCard({ mine }: { mine: MyCampusZone }) {
  const { t } = useTranslation("campus");
  const save = useSaveMyZone();
  const [title, setTitle] = useState(mine.zone?.title ?? "");
  const [subtitle, setSubtitle] = useState(mine.zone?.subtitle ?? "");
  const dirty = title !== (mine.zone?.title ?? "") || subtitle !== (mine.zone?.subtitle ?? "");
  const commit = () => {
    if (dirty && title.trim()) save.mutate({ title: title.trim(), subtitle: subtitle.trim() });
  };
  return (
    <section className="rounded-lg bg-surface p-5 shadow-sm">
      <header className="flex items-center gap-2">
        <h2 className="m-0 text-lg font-bold">{t("studio.zone")}</h2>
        <span className="ml-auto inline-flex items-center gap-1 text-xs text-fg-muted" aria-live="polite">
          {save.isPending ? t("studio.saving") : save.isSuccess && !dirty ? <><Check aria-hidden className="size-3.5 text-ok" />{t("studio.saved")}</> : null}
        </span>
      </header>
      <div className="mt-4 grid gap-4">
        <Field label={t("studio.zoneTitle")} required counter={`${title.length}/60`}>
          <Input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} onBlur={commit} />
        </Field>
        <Field label={t("studio.zoneSubtitle")} hint={t("studio.zoneSubtitleHint")} counter={`${subtitle.length}/120`}>
          <Textarea value={subtitle} rows={2} maxLength={120} onChange={(e) => setSubtitle(e.target.value)} onBlur={commit} className="min-h-0 resize-none" />
        </Field>
      </div>
    </section>
  );
}

function Feature({ on, label }: { on: boolean; label: string }) {
  const { t } = useTranslation("campus");
  return (
    <li className="flex items-center gap-2.5 text-sm">
      <span className={cn("grid size-6 place-items-center rounded-full", on ? "bg-ok-subtle text-ok-strong" : "bg-soft text-fg-muted")}>{on ? <Check aria-hidden className="size-3.5" /> : <Lock aria-hidden className="size-3" />}</span>
      <span className="font-semibold">{label}</span>
      <span className={cn("ml-auto text-xs", on ? "text-fg-muted" : "font-semibold text-warn-strong")}>{on ? t("studio.included") : t("studio.notIncluded")}</span>
    </li>
  );
}

function Upgrade({ mine, left }: { mine: MyCampusZone; left: number | null }) {
  const { t } = useTranslation("campus");
  const quizOut = mine.plan.quizSessions !== null && mine.usage.quizSessions >= mine.plan.quizSessions;
  const tight = !mine.plan.lectureHall || !mine.plan.leaderboard || quizOut || (left !== null && left <= 0);
  if (!tight) return null;
  return (
    <div className="mt-4 flex items-start gap-3 rounded-md bg-pop-subtle p-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-pop text-on-pop"><Sparkles aria-hidden className="size-4" /></span>
      <span className="min-w-0 flex-1 text-sm text-on-pop">{t("studio.upgradeHint")}</span>
      <Button asChild size="sm" className="shrink-0 bg-ink text-white hover:bg-ink/90"><Link to="/plans?tab=creator">{t("studio.upgrade")}</Link></Button>
    </div>
  );
}

function Agenda({ events, title, onEdit }: { events: CampusEvent[]; title: string; onEdit: (event: CampusEvent) => void }) {
  const { t } = useTranslation("campus");
  const cancel = useCancelEvent();
  const confirm = useConfirmStore((s) => s.confirm);
  const groups = events.reduce<Record<string, CampusEvent[]>>((acc, e) => ((acc[dayLabel(t, e.startsAt)] ??= []).push(e), acc), {});
  const ask = async (e: CampusEvent) => {
    const ok = await confirm({ title: t("studio.cancelConfirm", { title: e.title }), message: t("studio.cancelText"), confirmText: t("studio.cancelEvent"), cancelText: t("studio.keep"), type: "danger" });
    if (ok) cancel.mutate(e.id);
  };
  return (
    <section className="rounded-lg bg-surface shadow-sm">
      <header className="flex items-center gap-2 border-b border-line px-5 py-3">
        <h2 className="m-0 text-lg font-bold">{title}</h2>
        <Badge>{events.length}</Badge>
      </header>
      <div className="divide-y divide-line">
        {Object.entries(groups).map(([day, list]) => (
          <div key={day} className="grid grid-cols-1 gap-1 px-5 py-3 max-sm:px-3 sm:grid-cols-[9rem_1fr]">
            <p className="m-0 pt-2 text-xs font-bold uppercase tracking-wide text-fg-muted">{day}</p>
            <ul className="m-0 grid min-w-0 list-none gap-1 p-0">
              {list.map((e) => {
                const Icon = KIND_ICON[e.kind];
                return (
                  <li key={e.id} className="group flex min-w-0 items-center gap-3 rounded-md px-2 py-2 hover:bg-soft/70 max-sm:gap-2 max-sm:px-0">
                    <b className="w-24 shrink-0 text-sm tabular-nums max-sm:hidden">{clock(e.startsAt)}–{clock(e.endsAt)}</b>
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-md", KIND_TINT[e.kind])}><Icon aria-hidden className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{e.title}</span>
                      <span className="block truncate text-xs text-fg-muted"><span className="sm:hidden">{clock(e.startsAt)} · </span>{t(`kinds.${e.kind}`)}{e.courseTitle ? ` · ${t("studio.forCourse", { title: e.courseTitle })}` : ""}</span>
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="iconSm" aria-label={t("studio.cancelEvent")} className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"><MoreHorizontal aria-hidden /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onEdit(e)}>{t("studio.editEvent")}</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => void ask(e)} className="text-bad-strong">{t("studio.cancelEvent")}</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function NoZone({ mine }: { mine: MyCampusZone }) {
  const { t } = useTranslation("campus");
  const { t: ts } = useTranslation("studio");
  const save = useSaveMyZone();
  const [title, setTitle] = useState("");
  return (
    <section className="grid items-center gap-6 rounded-lg bg-surface p-6 shadow-sm md:grid-cols-[1fr_22rem]">
      <div>
        <span className="grid size-12 place-items-center rounded-lg bg-brand-subtle text-brand"><Users aria-hidden className="size-6" /></span>
        <h2 className="m-0 mt-4 text-2xl font-extrabold">{t("studio.noZone")}</h2>
        <p className="m-0 mt-2 max-w-prose text-base text-fg-muted">{t("studio.noZoneText")}</p>
        <p className="m-0 mt-3 text-sm text-fg-muted">{t("studio.capacity")}: {t("studio.people", { n: mine.plan.capacity })}</p>
      </div>
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (title.trim()) save.mutate({ title: title.trim(), subtitle: "" }); }}>
        <Field label={t("studio.zoneTitle")} required>
          <Input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder={ts("campusPlaceholder.zoneTitle")} />
        </Field>
        <Button type="submit" loading={save.isPending} disabled={!title.trim() || !mine.canHost}>{t("studio.create")}</Button>
      </form>
    </section>
  );
}

function usageSub(t: (k: string, o?: Record<string, unknown>) => string, limit: number | null, used: number) {
  if (limit === null) return t("studio.unlimited");
  if (limit === 0) return t("studio.notIncluded");
  if (used >= limit) return t("studio.usedUp");
  return t("studio.left", { n: limit - used });
}

