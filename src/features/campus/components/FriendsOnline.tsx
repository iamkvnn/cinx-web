import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, DoorOpen, Footprints, Lock, MapPin, Presentation, Sparkle, Trophy, Users, UsersRound, X as Close, type LucideIcon } from "lucide-react";
import type { CampusActivity, OnlineFriend } from "@/shared/types/campus-presence";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { refusalCopy } from "../lib/access";
import { friendDoing, type FriendsQuery } from "../lib/friends";

const ACTIVITY_ICON: Record<CampusActivity, LucideIcon> = { plaza: MapPin, zone: DoorOpen, club: Users, quiz: Trophy, lecture: Presentation, session: UsersRound };
// the lobby card shows this many, then a toggle for the rest
const CARD_SHOWN = 4;
// the people popover keeps the people nearby in reach below the list
const GROUP_SHOWN = 5;

/** How the viewer gets to a friend: walk or hop within the same room, else join their room. */
export interface FriendMoves {
  /** Seconds on foot when the friend is in the viewer's room; null when they are elsewhere. */
  near?: (f: OnlineFriend) => number | null;
  onJoin: (f: OnlineFriend) => void;
  onWalk?: (f: OnlineFriend) => void;
  onHop?: (f: OnlineFriend) => void;
}

/** A friend's face: their initial on their avatar's colour, with the online dot. */
export function FriendFace({ friend, className }: { friend: Pick<OnlineFriend, "name" | "look">; className?: string }) {
  return (
    <span aria-hidden className={cn("relative grid size-10 shrink-0 place-items-center rounded-full text-base font-extrabold text-ink ring-2 ring-surface", className)} style={{ background: `color-mix(in srgb, ${friend.look.top || "var(--color-brand)"} 42%, white)` }}>
      {friend.name.split(/\s+/).pop()?.[0]}
      <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-ok ring-2 ring-surface" />
    </span>
  );
}

/** One friend: face, name, status line, where and what, and the way to join them. */
function FriendRow({ friend: f, moves, choosing, onChoose }: { friend: OnlineFriend; moves: FriendMoves; choosing: boolean; onChoose: (on: boolean) => void }) {
  const { t } = useTranslation("campus");
  const seconds = moves.near?.(f) ?? null;
  const Icon = ACTIVITY_ICON[f.activity] ?? MapPin;
  // the Plaza never turns anyone away: a full channel seats the viewer in the next
  const locked = f.place.kind !== "plaza" && !f.canJoin;
  const why = locked ? t(refusalCopy(f.place.kind === "club", f.reason ?? "").key) : "";
  const join = () => (seconds !== null ? onChoose(true) : moves.onJoin(f));
  const button = (
    <Button
      size="sm"
      variant={locked ? "ghost" : "soft"}
      aria-label={t("friendsOnline.joinLabel", { name: f.name })}
      aria-expanded={seconds !== null ? choosing : undefined}
      onClick={join}
      className="h-7 shrink-0 px-2.5"
    >
      {locked && <Lock aria-hidden />}{t("friendsOnline.join")}
    </Button>
  );
  return (
    <li className="min-w-0 rounded-md transition-colors duration-fast hover:bg-soft">
      <div className="flex min-w-0 items-start gap-3 px-1.5 py-2">
        <FriendFace friend={f} className="mt-0.5" />
        <span className="min-w-0 flex-1">
          {/* the button shares the name's line, so the status and the place below get the full width */}
          <span className="flex min-w-0 items-center gap-1.5">
            <b className="truncate text-sm leading-snug">{f.name}</b>
            <span className="ml-auto shrink-0 pl-1">{locked ? <Tooltip content={why}>{button}</Tooltip> : button}</span>
          </span>
          {f.status && <span className="block truncate text-sm leading-snug text-fg">{f.status}</span>}
          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-fg-muted">
            {seconds !== null && <Badge tone="ok" size="sm" className="mr-0.5">{t("friendsOnline.sameRoom")}</Badge>}
            <Icon aria-hidden className="size-3 shrink-0" /><span className="truncate">{friendDoing(t, f)}</span>
          </span>
        </span>
      </div>
      {choosing && seconds !== null && (
        <div role="group" aria-label={t("friendsOnline.goTo", { name: f.name })} className="campus-pop flex items-center gap-2 px-1.5 pb-2">
          <Button variant="secondary" size="sm" className="flex-1" onClick={() => { onChoose(false); moves.onWalk?.(f); }}><Footprints aria-hidden />{t("hud.walkFor", { s: seconds })}</Button>
          <Button variant="tactile" size="sm" className="flex-1" autoFocus onClick={() => { onChoose(false); moves.onHop?.(f); }}><Sparkle aria-hidden />{t("hud.hop")}</Button>
          <Button variant="ghost" size="iconSm" aria-label={t("hud.close")} onClick={() => onChoose(false)}><Close aria-hidden /></Button>
        </div>
      )}
    </li>
  );
}

/** The list itself, its loading rows, its error with a retry, and the empty state that says how friends get here. */
function FriendList({ query, moves, limit, card }: { query: FriendsQuery; moves: FriendMoves; limit?: number; card?: boolean }) {
  const { t } = useTranslation("campus");
  const [choosing, setChoosing] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  if (query.isPending) {
    return <div className="grid gap-2 py-1">{[0, 1].map((i) => <Skeleton key={i} className="h-12 rounded-md" />)}</div>;
  }
  if (query.isError) {
    return (
      <div className="flex items-center gap-2 rounded-md bg-soft p-3">
        <p className="m-0 flex-1 text-sm text-fg-muted">{t("friendsOnline.error")}</p>
        <Button variant="ghost" size="sm" onClick={() => void query.refetch()}>{t("friendsOnline.retry")}</Button>
      </div>
    );
  }
  const friends = query.data ?? [];
  if (!friends.length) {
    return (
      <div className={cn("rounded-lg bg-soft text-center", card ? "p-4" : "p-3")}>
        <UsersRound aria-hidden className="mx-auto size-6 text-fg-subtle" />
        <p className="m-0 mt-1.5 text-sm font-semibold text-fg">{t("friendsOnline.emptyTitle")}</p>
        <p className="m-0 mt-0.5 text-sm text-fg-muted">{t("friendsOnline.empty")}</p>
      </div>
    );
  }
  const shown = limit && !all ? friends.slice(0, limit) : friends;
  return (
    <>
      <ul className="-mx-1.5 m-0 grid list-none gap-0.5 p-0">
        {shown.map((f) => (
          <FriendRow key={f.userId} friend={f} moves={moves} choosing={choosing === f.userId} onChoose={(on) => setChoosing(on ? f.userId : null)} />
        ))}
      </ul>
      {limit && friends.length > limit && (
        <Button variant="ghost" size="sm" className="mt-1 self-stretch" onClick={() => setAll(!all)}>
          {all ? t("friendsOnline.less") : t("friendsOnline.more", { count: friends.length })}<ChevronDown aria-hidden className={cn("transition-transform duration-fast", all && "rotate-180")} />
        </Button>
      )}
    </>
  );
}

/** The lobby's card: friends on the campus now, and the viewer's own status at the foot. */
export function FriendsOnlineCard({ query, moves, footer }: { query: FriendsQuery; moves: FriendMoves; footer?: ReactNode }) {
  const { t } = useTranslation("campus");
  const count = query.data?.length ?? 0;
  return (
    <section aria-labelledby="campus-friends" className="campus-chunk flex min-w-0 flex-col self-start p-4 md:p-5">
      <header className="mb-2 flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-pop text-on-pop shadow-sm"><Users aria-hidden className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <h2 id="campus-friends" className="m-0 text-lg font-extrabold leading-tight">{t("friendsOnline.title")}</h2>
          {query.isSuccess && count > 0 && <span className="block truncate text-xs font-semibold text-fg-muted">{t("friendsOnline.count", { count })}</span>}
        </span>
      </header>
      <FriendList query={query} moves={moves} limit={CARD_SHOWN} card />
      {footer}
    </section>
  );
}

/** The people popover's group: friends on the campus now, above the people near the viewer. */
export function FriendsOnlineGroup({ query, moves }: { query: FriendsQuery; moves: FriendMoves }) {
  const { t } = useTranslation("campus");
  const count = query.data?.length ?? 0;
  return (
    <section aria-labelledby="campus-friends-hud" className="grid gap-1.5">
      <h3 id="campus-friends-hud" className="m-0 flex items-center gap-2 text-sm font-bold">
        {t("friendsOnline.title")}
        {count > 0 && <span className="rounded-full bg-ok-subtle px-2 py-0.5 text-xs font-bold tabular-nums text-ok-strong">{count}</span>}
      </h3>
      <FriendList query={query} moves={moves} limit={GROUP_SHOWN} />
    </section>
  );
}

