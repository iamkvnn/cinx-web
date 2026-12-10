import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Ban, Ellipsis, Hand, Mic, MicOff, Search, UserX, VolumeX } from "lucide-react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { Tooltip } from "@/shared/ui/Tooltip";
import { foldName, useModeration } from "../lib/moderation";
import type { BansView, CampusPerson, HostMoves, RosterView } from "../lib/people";
import type { RosterPlayer } from "../net/link";
import { PersonMenu } from "./PersonMenu";
import { localeOf } from "@/shared/i18n";

const personOf = (p: RosterPlayer): CampusPerson => ({ id: p.id, userId: p.userId, name: p.name, color: p.color, mic: p.mic });
const initial = (name: string) => name.trim().split(/\s+/).pop()?.[0]?.toUpperCase() ?? "?";

/** A person's initial with their avatar's colour as a dot, the same mark the map and the nearby list use. */
function Face({ name, color }: { name: string; color: string }) {
  return (
    <span aria-hidden className="relative grid size-8 shrink-0 place-items-center rounded-full bg-brand-subtle text-sm font-extrabold text-brand">
      {initial(name)}
      <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-surface" style={{ background: color }} />
    </span>
  );
}

type RosterProps = {
  roster: RosterView;
  /** The host's moves on one person (remove, and ban in a club). */
  moves: (p: CampusPerson) => HostMoves | undefined;
  onReport: (p: CampusPerson) => void;
};

/**
 * The room's people for its host, near or not: search by name, raised hands first in the order they went up, then
 * everyone by name. Each row offers the host's moves and the viewer's own mute, block and report.
 */
export function RoomRoster({ roster, moves, onReport }: RosterProps) {
  const { t } = useTranslation("campus");
  const [query, setQuery] = useState("");
  const { players, failed } = roster;
  if (!players) {
    if (failed) return <RosterError onRetry={roster.retry} />;
    return (
      <div className="grid gap-2" role="status" aria-label={t("people.roster.loading")}>
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-11 rounded-md" />)}
      </div>
    );
  }
  // the host is the viewer; the roster lists everyone else
  const others = players.filter((p) => !p.host);
  const byHand = (a: RosterPlayer, b: RosterPlayer) => (a.handAt ?? Infinity) - (b.handAt ?? Infinity);
  const order = new Map(others.filter((p) => p.hand).sort(byHand).map((p, i) => [p.id, i + 1]));
  const q = foldName(query);
  const shown = q ? others.filter((p) => foldName(p.name).includes(q)) : others;
  const hands = shown.filter((p) => p.hand).sort(byHand);
  const rest = shown.filter((p) => !p.hand).sort((a, b) => a.name.localeCompare(b.name, "vi"));

  return (
    <div className="grid gap-3">
      {failed && <RosterError onRetry={roster.retry} />}
      {others.length > 0 && (
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("people.roster.search")} aria-label={t("people.roster.search")} className="pl-9" />
        </div>
      )}
      {!others.length ? (
        <p className="m-0 rounded-lg bg-soft/70 p-4 text-sm text-fg-muted">{t("people.roster.nobody")}</p>
      ) : !shown.length ? (
        <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-soft/70 p-4 text-sm text-fg-muted">
          {t("people.roster.noMatch", { q: query.trim() })}
          <Button variant="link" size="sm" onClick={() => setQuery("")}>{t("people.roster.clear")}</Button>
        </p>
      ) : (
        <div className="grid max-h-[46vh] gap-3 overflow-y-auto pr-1">
          {hands.length > 0 && (
            <RosterGroup title={<><Hand aria-hidden className="size-3.5 text-warn" />{t("people.roster.hands", { count: hands.length })}</>}>
              {hands.map((p) => <RosterRow key={p.id} p={p} order={order.get(p.id)} moves={moves} onReport={onReport} />)}
            </RosterGroup>
          )}
          {rest.length > 0 && (
            <RosterGroup title={t("people.roster.everyone", { count: rest.length })}>
              {rest.map((p) => <RosterRow key={p.id} p={p} moves={moves} onReport={onReport} />)}
            </RosterGroup>
          )}
        </div>
      )}
    </div>
  );
}

function RosterError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation("campus");
  return (
    <p role="alert" className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-warn-subtle px-4 py-3 text-sm font-medium text-warn-strong">
      {t("people.roster.error")}
      <Button variant="secondary" size="sm" onClick={onRetry}>{t("people.roster.retry")}</Button>
    </p>
  );
}

function RosterGroup({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-1">
      <h3 className="m-0 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-fg-muted">{title}</h3>
      <ul className="m-0 grid list-none gap-0.5 p-0">{children}</ul>
    </section>
  );
}

function RosterRow({ p, order, moves, onReport }: { p: RosterPlayer; order?: number } & Pick<RosterProps, "moves" | "onReport">) {
  const { t } = useTranslation("campus");
  const muted = useModeration((s) => p.userId in s.muted);
  const blocked = useModeration((s) => p.userId in s.blocked);
  const person = personOf(p);
  const host = moves(person);
  const seat = p.seat.startsWith("lecture:") ? t("people.roster.seatLecture")
    : p.seat.startsWith("study:") ? t("people.roster.seatStudy", { n: Number(p.seat.split(":")[1]) + 1 }) : null;
  return (
    <li className="group flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-soft">
      <Face name={p.name} color={p.color} />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <b className="truncate text-sm">{p.name}</b>
        {(order || seat || muted || blocked || p.mic === "muted") && (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-fg-muted">
            {order && <Badge tone="warn" size="sm" className="gap-1"><Hand aria-hidden className="size-3" />{t("people.roster.handOrder", { n: order })}</Badge>}
            {seat && <span>{seat}</span>}
            {(muted || blocked) && <span className="inline-flex items-center gap-1"><VolumeX aria-hidden className="size-3" />{blocked ? t("people.blockedList") : t("people.mutedTag")}</span>}
            {p.mic === "muted" && <span className="inline-flex items-center gap-1 text-bad-strong"><MicOff aria-hidden className="size-3" />{t("people.micMutedTag")}</span>}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-0.5">
        <span className="flex gap-0.5 opacity-0 transition-opacity duration-fast group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          {host?.mic && (
            <Tooltip content={host.mic.muted ? t("people.micAllow") : t("people.micMute")}>
              <Button size="iconSm" variant="ghost" className={host.mic.muted ? "text-bad-strong" : undefined} aria-pressed={host.mic.muted} aria-label={`${host.mic.muted ? t("people.micAllow") : t("people.micMute")} ${p.name}`} onClick={host.mic.toggle}>
                {host.mic.muted ? <MicOff aria-hidden /> : <Mic aria-hidden />}
              </Button>
            </Tooltip>
          )}
          {host?.kick && (
            <Tooltip content={t("people.kick")}>
              <Button size="sm" variant="ghost" aria-label={`${t("people.kick")} ${p.name}`} onClick={host.kick}><UserX aria-hidden /><span className="max-sm:sr-only">{t("people.kick")}</span></Button>
            </Tooltip>
          )}
          {host?.ban && (
            <Tooltip content={t("people.ban")}>
              <Button size="sm" variant="ghost" className="text-bad-strong" aria-label={`${t("people.ban")} ${p.name}`} onClick={host.ban}><Ban aria-hidden /><span className="max-sm:sr-only">{t("people.ban")}</span></Button>
            </Tooltip>
          )}
        </span>
        <PersonMenu
          person={person}
          onReport={onReport}
          trigger={<Button size="iconSm" variant="ghost" aria-label={t("people.options", { name: p.name })}><Ellipsis aria-hidden /></Button>}
        />
      </span>
    </li>
  );
}

/** A club's bans for its owner, newest first, each with "Bỏ cấm". */
export function BanList({ bans }: { bans: BansView }) {
  const { t, i18n } = useTranslation("campus");
  const { users, failed } = bans;
  const date = (iso: string) => new Date(iso).toLocaleDateString(localeOf(i18n.language), { day: "2-digit", month: "2-digit", year: "numeric" });
  return (
    <section className="grid gap-1.5">
      <h3 className="m-0 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-fg-muted">
        <Ban aria-hidden className="size-3.5 text-bad" />{users?.length ? t("people.bans.title", { count: users.length }) : t("people.bans.heading")}
      </h3>
      {failed ? (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-warn-strong">
          {t("people.bans.error")}
          <Button variant="secondary" size="sm" onClick={bans.retry}>{t("people.roster.retry")}</Button>
        </p>
      ) : !users ? (
        <Skeleton className="h-10 rounded-md" />
      ) : !users.length ? (
        <p className="m-0 text-sm text-fg-muted">{t("people.bans.none")}</p>
      ) : (
        <ul className="m-0 grid max-h-48 list-none gap-0.5 overflow-y-auto p-0">
          {users.map((u) => {
            const name = u.name || t("people.bans.unnamed");
            return (
              <li key={u.userId} className="flex items-center gap-3 rounded-md px-2 py-1.5">
                <span className="grid min-w-0 flex-1">
                  <span className="truncate text-sm font-semibold">{name}</span>
                  <span className="text-xs text-fg-muted">{t("people.bans.since", { date: date(u.bannedAt) })}</span>
                </span>
                <Button size="sm" variant="secondary" loading={bans.pending.has(u.userId)} aria-label={`${t("people.unban")} ${name}`} onClick={() => bans.unban(u)}>{t("people.unban")}</Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
