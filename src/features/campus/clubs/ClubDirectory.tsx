import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, CircleAlert, KeyRound, Lock, Plus, Search, Tent, Users, WifiOff } from "lucide-react";
import type { CampusClub } from "@/shared/types/campus-club";
import { useToastStore } from "@/shared/stores/toast-store";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { useCampusClubs, useJoinClub, useMyClubs } from "../api/clubs";
import { ClubSign } from "./club-bits";
import { useClubErrorText } from "./club-lib";

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/gi, "d").toLowerCase();

/**
 * The clubs section of the campus directory: a search, one row per club (yours first, then the busiest), "Vào" for the
 * ones you may enter and an invite-code field for private ones you may not. Entering is the caller's (`onEnter`).
 */
export function ClubDirectory({ onEnter, onCreate, className }: { onEnter: (clubId: string) => void; onCreate: () => void; className?: string }) {
  const { t } = useTranslation("campusClub");
  const id = useId();
  const clubs = useCampusClubs();
  const mine = useMyClubs();
  const [query, setQuery] = useState("");
  const [codeOpen, setCodeOpen] = useState(false);

  const shown = useMemo(() => {
    const q = fold(query.trim());
    return [...(clubs.data ?? [])]
      .filter((c) => !q || fold(`${c.title} ${c.ownerName} ${c.subtitle}`).includes(q))
      .sort((a, b) => Number(b.mine) - Number(a.mine) || Number(b.canEnter) - Number(a.canEnter) || b.online - a.online);
  }, [clubs.data, query]);
  const plan = mine.data?.plan;

  return (
    <section aria-labelledby={`${id}-title`} className={cn("grid gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={`${id}-title`} className="m-0 flex items-center gap-2 text-lg font-extrabold">
          <span aria-hidden className="grid size-7 place-items-center rounded-md bg-pop text-on-pop"><Tent className="size-4" /></span>{t("directory.title")}
        </h2>
        {plan && <span className="text-xs tabular-nums text-fg-muted">{t("meter", { used: mine.data?.clubs.length ?? 0, max: plan.create })}</span>}
        <Button size="sm" variant="soft" className="ml-auto" onClick={onCreate}><Plus aria-hidden />{t("directory.create")}</Button>
      </div>

      {clubs.data?.length !== 0 && <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
        <Input type="search" aria-label={t("directory.search")} placeholder={t("directory.searchPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
      </div>}

      {clubs.isPending ? (
        <ul className="m-0 grid list-none gap-2 p-0" aria-busy="true">{[0, 1, 2, 3].map((i) => <li key={i}><Skeleton className="h-16 rounded-lg" /></li>)}</ul>
      ) : clubs.isError ? (
        <StateCard tone="error" icon={<WifiOff aria-hidden />} title={t("directory.error")} actions={<Button size="sm" variant="secondary" onClick={() => clubs.refetch()}>{t("directory.retry")}</Button>} />
      ) : !clubs.data.length ? (
        <StateCard icon={<Tent aria-hidden />} title={t("directory.empty")} text={t("directory.emptyText")} actions={<Button size="sm" variant="tactile" onClick={onCreate}><Plus aria-hidden />{t("directory.create")}</Button>} />
      ) : !shown.length ? (
        <StateCard icon={<Search aria-hidden />} title={t("directory.noMatch", { query: query.trim() })} actions={<Button size="sm" variant="secondary" onClick={() => setQuery("")}>{t("directory.clear")}</Button>} />
      ) : (
        <ul className="m-0 grid max-h-[56vh] list-none gap-2 overflow-y-auto p-0 pr-1">
          {shown.map((c) => <ClubRow key={c.id} club={c} onEnter={onEnter} />)}
        </ul>
      )}

      <div className="grid gap-2">
        {codeOpen ? <CodeForm onJoined={(club) => onEnter(club.id)} onCancel={() => setCodeOpen(false)} /> : (
          <Button variant="link" size="sm" className="justify-self-start" onClick={() => setCodeOpen(true)}><KeyRound aria-hidden />{t("directory.haveCode")}</Button>
        )}
      </div>
    </section>
  );
}

function ClubRow({ club: c, onEnter }: { club: CampusClub; onEnter: (clubId: string) => void }) {
  const { t } = useTranslation("campusClub");
  const [joining, setJoining] = useState(false);
  const full = c.online >= c.capacity;
  const locked = c.privacy === "private" && !c.canEnter;
  return (
    <li className="campus-chunk grid gap-2 p-2.5 pr-3">
      <div className="flex items-center gap-3">
        <ClubSign template={c.template} title={c.title} locked={c.privacy === "private"} />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <b className="truncate text-sm">{c.title}</b>
            {c.privacy === "private" && <Lock aria-label={t("directory.private")} className="size-3.5 shrink-0 text-fg-muted" />}
            {c.mine && <Badge size="sm" tone="brand">{t("directory.mine")}</Badge>}
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-fg-muted">
            <span className="truncate">{c.ownerName}</span>
            <span className={cn("inline-flex items-center gap-1 tabular-nums", full && "font-semibold text-warn-strong")}>
              <span aria-hidden className={cn("size-1.5 rounded-full", c.online ? (full ? "bg-warn" : "bg-ok") : "bg-line-strong")} />
              <Users aria-hidden className="size-3" />{t("directory.online", { online: c.online, capacity: c.capacity })}
            </span>
          </span>
        </div>
        {c.canEnter ? (
          full ? (
            <Tooltip content={t("directory.enterFull")}>
              <span tabIndex={0} className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"><Badge tone="warn">{t("directory.full")}</Badge></span>
            </Tooltip>
          ) : (
            <Button size="sm" variant={c.mine ? "tactile" : "secondary"} aria-label={`${t("directory.enter")} ${c.title}`} onClick={() => onEnter(c.id)}>{t("directory.enter")}<ArrowRight aria-hidden /></Button>
          )
        ) : locked ? (
          !joining && <Button size="sm" variant="soft" onClick={() => setJoining(true)}><KeyRound aria-hidden /><span className="max-sm:sr-only">{t("directory.joinByCode")}</span></Button>
        ) : (
          <span className="text-xs font-semibold text-fg-muted">{t("directory.noEntry")}</span>
        )}
      </div>
      {joining && <CodeForm compact onJoined={(club) => onEnter(club.id)} onCancel={() => setJoining(false)} />}
    </li>
  );
}

/** An invite code field; on success the club is joined and the caller enters it. */
function CodeForm({ onJoined, onCancel, compact }: { onJoined: (club: CampusClub) => void; onCancel: () => void; compact?: boolean }) {
  const { t } = useTranslation("campusClub");
  const id = useId();
  const addToast = useToastStore((s) => s.addToast);
  const join = useJoinClub();
  const errorText = useClubErrorText();
  const [code, setCode] = useState("");
  const form = useRef<HTMLFormElement>(null);
  // inside the scrolling list the field and its error may sit below the fold
  useEffect(() => {
    if (join.isError) form.current?.scrollIntoView({ block: "nearest" });
  }, [join.isError]);
  const ready = code.trim().length >= 6 && !join.isPending;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    join.mutate(code, { onSuccess: (club) => { addToast(t("directory.joined", { name: club.title }), "success"); onJoined(club); } });
  };
  return (
    <form ref={form} onSubmit={submit} className={cn("grid gap-1.5", !compact && "campus-chunk p-3")} noValidate>
      <label htmlFor={`${id}-code`} className={cn("text-sm font-semibold", compact && "sr-only")}>{t("directory.code")}</label>
      <div className="flex items-center gap-2">
        <Input
          id={`${id}-code`} size="sm" value={code} maxLength={12} autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false}
          placeholder={t("directory.codePlaceholder")} aria-invalid={join.isError || undefined} aria-describedby={join.isError ? `${id}-err` : undefined}
          onChange={(e) => { setCode(e.target.value.toUpperCase()); if (join.isError) join.reset(); }}
          onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onCancel())}
          className="min-w-0 flex-1 font-mono tracking-widest"
        />
        <Button type="submit" size="sm" disabled={!ready} loading={join.isPending}>{t("directory.join")}</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>{t("create.cancel")}</Button>
      </div>
      {join.isError && <p id={`${id}-err`} role="alert" className="m-0 flex items-start gap-1.5 text-xs font-medium text-bad-strong"><CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" />{errorText(join.error)}</p>}
    </form>
  );
}
