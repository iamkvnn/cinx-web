import { useEffect, useId, useState, type ReactNode, type Ref } from "react";
import { Link } from "react-router";
import { ArrowRight, RefreshCw, Search, UserCheck, UserMinus, Users, WifiOff, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  agoLabel,
  dayLabel,
  searchable,
  useAcceptFriendRequest,
  useCancelFriendRequest,
  useDeclineFriendRequest,
  useFriendRequests,
  useFriends,
  useUnfriend,
} from "@/features/friends";
import { cn } from "@/shared/lib/utils";
import { Avatar } from "@/shared/ui/Avatar";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Input } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { LoadMore } from "@/shared/ui/Pagination";
import { Tooltip } from "@/shared/ui/Tooltip";
import { SectionHead } from "./SettingsParts";

/** A group's small heading (with an optional count and control on the right) above one surface. */
function Group({ title, count, aside, children }: { title: string; count?: number; aside?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <div className="mb-2 flex flex-wrap items-center gap-2 px-1">
        <h3 id={id} className="m-0 mr-auto flex items-center gap-2 text-sm font-bold text-fg">
          {title}
          {count ? <Badge tone="brand" size="sm">{count}</Badge> : null}
        </h3>
        {aside}
      </div>
      <div className="rounded-lg bg-surface">{children}</div>
    </section>
  );
}

/** One person: photo, name, a line about the relation, and the actions (under the name on a phone when `stack`). */
function PersonRow({ name, avatarUrl, sub, stack, children }: { name: string; avatarUrl: string | null; sub: string; stack?: boolean; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5 max-sm:px-4">
      <Avatar name={name} src={avatarUrl} size="md" />
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-base font-bold leading-snug text-fg">{name}</p>
        <p className="m-0 mt-0.5 truncate text-sm text-fg-muted">{sub}</p>
      </div>
      <div className={cn("flex shrink-0 items-center gap-2", stack && "max-sm:w-full max-sm:justify-end")}>{children}</div>
    </li>
  );
}

function Rows({ n }: { n: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-2 p-3">
      {Array.from({ length: n }, (_, i) => <Skeleton key={i} className="h-14 rounded-md" />)}
    </div>
  );
}

/**
 * Bạn bè (contract J2): requests to answer first, then the friends with a search, then the requests I sent. Every
 * action shows at once and is undone with a toast when the server refuses it.
 */
export function FriendsSection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t, i18n } = useTranslation(["friends", "common"]);
  const friends = useFriends();
  const incoming = useFriendRequests("incoming");
  const outgoing = useFriendRequests("outgoing");
  const accept = useAcceptFriendRequest();
  const decline = useDeclineFriendRequest();
  const cancel = useCancelFriendRequest();
  const unfriend = useUnfriend();
  const [query, setQuery] = useState("");
  const [now] = useState(() => new Date());
  const q = searchable(query);
  const lang = i18n.language;
  const nameOf = (name: string) => name.trim() || t("section.noName");

  // a search covers every friend, so the pages not loaded yet are fetched
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = friends;
  useEffect(() => {
    if (q && hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [q, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const waiting = incoming.data ?? [];
  const sent = outgoing.data ?? [];
  const all = friends.items;
  const shown = q ? all.filter((f) => searchable(nameOf(f.name)).includes(q)) : all;
  const total = friends.isSuccess && !hasNextPage ? all.length : null;
  const meta = total === null ? undefined : waiting.length ? t("section.metaWaiting", { count: total, m: waiting.length }) : t("section.meta", { count: total });

  let requestsBody;
  if (incoming.isPending) requestsBody = <Rows n={1} />;
  else if (incoming.isError) {
    requestsBody = (
      <div role="alert" className="flex flex-wrap items-center gap-3 px-5 py-4 text-sm text-fg-muted">
        <WifiOff aria-hidden className="size-4 shrink-0 text-bad" />
        <span className="mr-auto">{t("section.incomingError")}</span>
        <Button size="sm" variant="secondary" onClick={() => void incoming.refetch()}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>
      </div>
    );
  } else if (!waiting.length) requestsBody = <p className="m-0 px-5 py-4 text-sm text-fg-muted">{t("section.incomingEmpty")}</p>;
  else {
    requestsBody = (
      <ul className="m-0 flex list-none flex-col p-0 divide-inset-17 sm:divide-inset-18 sm:[--divide-end:1.25rem]">
        {waiting.map((r) => {
          const name = nameOf(r.name);
          const target = { id: r.id, userId: r.userId, name, avatarUrl: r.avatarUrl };
          return (
            <PersonRow key={r.id} name={name} avatarUrl={r.avatarUrl} sub={t("section.asked", { when: agoLabel(r.createdAt, now, t, lang) })} stack>
              <Button size="sm" variant="ghost" aria-label={t("button.declineLabel", { name })} onClick={() => decline.mutate(target)}>{t("button.decline")}</Button>
              <Button size="sm" aria-label={t("button.acceptLabel", { name })} onClick={() => accept.mutate(target)}><UserCheck aria-hidden />{t("button.accept")}</Button>
            </PersonRow>
          );
        })}
      </ul>
    );
  }

  let friendsBody;
  if (friends.isPending) friendsBody = <Rows n={4} />;
  else if (friends.isError) {
    friendsBody = (
      <StateCard tone="error" icon={<WifiOff aria-hidden />} title={t("section.error")} text={t("section.errorText")} className="py-10"
        actions={<Button onClick={() => void friends.refetch()}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>} />
    );
  } else if (!all.length) {
    friendsBody = (
      <StateCard icon={<Users aria-hidden />} title={t("section.empty")} text={t("section.emptyText")} className="py-10"
        actions={<Button variant="tactile" asChild><Link to="/campus">{t("section.toCampus")}<ArrowRight aria-hidden /></Link></Button>} />
    );
  } else if (!shown.length && !isFetchingNextPage) {
    friendsBody = (
      <StateCard icon={<Search aria-hidden />} title={t("section.searchEmpty", { q: query.trim() })} className="py-10"
        actions={<Button variant="secondary" onClick={() => setQuery("")}>{t("section.clearSearch")}</Button>} />
    );
  } else {
    friendsBody = (
      <>
        <ul className="m-0 flex list-none flex-col p-0 divide-inset-17 sm:divide-inset-18 sm:[--divide-end:1.25rem]">
          {shown.map((f) => {
            const name = nameOf(f.name);
            return (
              <PersonRow key={f.userId} name={name} avatarUrl={f.avatarUrl} sub={t("section.since", { date: dayLabel(f.since, lang) })}>
                <Tooltip content={t("button.unfriendLabel", { name })}>
                  <Button size="sm" variant="ghost" aria-label={t("button.unfriendLabel", { name })} onClick={() => void unfriend.ask({ userId: f.userId, name, avatarUrl: f.avatarUrl })}>
                    <UserMinus aria-hidden /><span className="max-sm:sr-only">{t("button.unfriend")}</span>
                  </Button>
                </Tooltip>
              </PersonRow>
            );
          })}
        </ul>
        {hasNextPage && !q ? <LoadMore className="border-t border-line py-3" loading={isFetchingNextPage} onClick={() => void fetchNextPage()} /> : null}
        {q && isFetchingNextPage ? <Rows n={1} /> : null}
        <Link to="/campus" className="flex items-center gap-2 rounded-b-lg border-t border-line px-5 py-3 text-sm font-semibold text-brand hover:bg-soft max-sm:px-4">
          <Users aria-hidden className="size-4 shrink-0" />
          <span className="mr-auto">{t("section.moreAtCampus")}</span>
          <ArrowRight aria-hidden className="size-4 shrink-0" />
        </Link>
      </>
    );
  }

  const search = all.length || query ? (
    <div className="relative w-full sm:w-64">
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
      <Input size="sm" type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t("section.search")} placeholder={t("section.searchPlaceholder")} className="pl-9 pr-9" />
      {query ? (
        <Button size="iconSm" variant="ghost" aria-label={t("section.clearSearch")} onClick={() => setQuery("")} className="absolute right-0 top-0"><X aria-hidden /></Button>
      ) : null}
    </div>
  ) : null;

  return (
    <>
      <SectionHead title={t("section.title")} meta={meta} headingRef={headingRef} />
      <Group title={t("section.incoming")} count={waiting.length}>{requestsBody}</Group>
      <Group title={t("section.friends")} aside={search}>{friendsBody}</Group>
      {sent.length ? (
        <Group title={t("section.outgoing")} count={sent.length}>
          <p className="m-0 border-b border-line px-5 py-2.5 text-xs text-fg-muted max-sm:px-4">{t("section.outgoingHint")}</p>
          <ul className="m-0 flex list-none flex-col p-0 divide-inset-17 sm:divide-inset-18 sm:[--divide-end:1.25rem]">
            {sent.map((r) => {
              const name = nameOf(r.name);
              return (
                <PersonRow key={r.id} name={name} avatarUrl={r.avatarUrl} sub={t("section.asked", { when: agoLabel(r.createdAt, now, t, lang) })}>
                  <Button size="sm" variant="ghost" aria-label={t("button.cancelLabel", { name })} onClick={() => cancel.mutate({ id: r.id, userId: r.userId, name, avatarUrl: r.avatarUrl })}>
                    {t("button.cancel")}
                  </Button>
                </PersonRow>
              );
            })}
          </ul>
        </Group>
      ) : null}
    </>
  );
}
