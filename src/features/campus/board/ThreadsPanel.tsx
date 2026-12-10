import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CircleAlert, Lock, MessageSquare, MessagesSquare, PenLine, Pin, ShieldOff, WifiOff } from "lucide-react";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { BOARD_LIMITS, type BoardThread } from "@/shared/types/campus-board";
import { Avatar } from "@/shared/ui/Avatar";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Field, Input, Textarea } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { boardProblem, useCreateThread, useThreads, type BoardPlace } from "../api/board";
import { useRelativeTime } from "../clubs/club-lib";
import { useBoard } from "./board-store";
import type { BoardReportTarget } from "./BoardReport";
import { ThreadView } from "./ThreadView";

interface ThreadsPanelProps {
  place: BoardPlace;
  moderator: boolean;
  onReport: (target: BoardReportTarget) => void;
  /** Preview: the composer is open on arrival. */
  composeFirst?: boolean;
}

/**
 * The place's discussion: the list beside the open thread from `md` (one at a time on a phone), a composer in the
 * thread's place, and the next page loaded when the list's end scrolls into view.
 */
export function ThreadsPanel({ place, moderator, onReport, composeFirst = false }: ThreadsPanelProps) {
  const { t } = useTranslation("campus");
  const threadId = useBoard((s) => s.threadId);
  const setThread = useBoard((s) => s.setThread);
  const [composing, setComposing] = useState(composeFirst);
  const list = useThreads(place);
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const detail = composing || !!threadId;
  const open = (id: string) => { setComposing(false); setThread(id); };
  const write = () => { setThread(null); setComposing(true); };

  return (
    <div className="grid h-full min-h-0 md:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] md:gap-5">
      <section aria-label={t("board.tabs.threads")} className={cn("flex min-h-0 flex-col gap-3", detail && "max-md:hidden")}>
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1 text-sm font-semibold text-fg-muted">{list.isSuccess && !list.hasNextPage ? t("board.threads.count", { count: items.length }) : null}</span>
          <Button variant="tactile" size="sm" onClick={write}><PenLine aria-hidden />{t("board.threads.new")}</Button>
        </div>
        <ThreadList list={list} items={items} selected={composing ? null : threadId} onOpen={open} onWrite={write} />
      </section>
      <section className={cn("min-h-0 md:rounded-lg md:bg-canvas md:p-5", !detail && "max-md:hidden")}>
        {composing ? (
          <Composer place={place} onCancel={() => setComposing(false)} onPosted={(th) => open(th.id)} />
        ) : threadId ? (
          <ThreadView key={threadId} place={place} threadId={threadId} moderator={moderator} onBack={() => setThread(null)} onReport={onReport} />
        ) : (
          <div className="grid h-full place-items-center">
            <StateCard icon={<MessagesSquare aria-hidden />} title={t("board.threads.pick")} text={t("board.threads.pickText")}
              actions={<Button variant="secondary" onClick={write}><PenLine aria-hidden />{t("board.threads.new")}</Button>} />
          </div>
        )}
      </section>
    </div>
  );
}

function ThreadList({ list, items, selected, onOpen, onWrite }: {
  list: ReturnType<typeof useThreads>; items: BoardThread[]; selected: string | null; onOpen: (id: string) => void; onWrite: () => void;
}) {
  const { t } = useTranslation("campus");
  const when = useRelativeTime();
  const end = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  // the next page loads as the end of the list comes into view inside its scroll box
  useEffect(() => {
    const el = end.current;
    if (!el || !hasNextPage) return;
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage();
    }, { root: el.parentElement, rootMargin: "120px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (list.isPending) {
    return <div className="grid gap-2" aria-busy="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-md" />)}</div>;
  }
  if (list.isError) {
    const denied = boardProblem(list.error) === "denied";
    return (
      <StateCard tone={denied ? "neutral" : "error"} icon={denied ? <ShieldOff aria-hidden /> : <WifiOff aria-hidden />}
        title={t(denied ? "board.threads.denied" : "board.threads.error")} text={t(denied ? "board.threads.deniedText" : "board.threads.errorText")}
        actions={denied ? null : <Button variant="secondary" onClick={() => void list.refetch()}>{t("board.threads.retry")}</Button>} />
    );
  }
  if (!items.length) {
    return (
      <StateCard icon={<MessagesSquare aria-hidden />} title={t("board.threads.empty")} text={t("board.threads.emptyText")}
        actions={<Button variant="tactile" onClick={onWrite}><PenLine aria-hidden />{t("board.threads.emptyAction")}</Button>} />
    );
  }
  return (
    <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
      <ol className="m-0 grid list-none gap-1.5 p-0">
        {items.map((th) => {
          const active = th.id === selected;
          return (
            <li key={th.id}>
              <Button
                variant="ghost"
                aria-current={active ? "true" : undefined}
                onClick={() => onOpen(th.id)}
                className={cn(
                  "h-auto w-full flex-col items-stretch gap-1.5 whitespace-normal rounded-md px-3 py-2.5 text-left font-normal text-fg [&_svg]:size-3.5",
                  th.pinned ? "bg-pop-subtle/60 hover:bg-pop-subtle" : "hover:bg-soft",
                  active && "bg-brand-subtle ring-2 ring-brand/30 hover:bg-brand-subtle",
                )}
              >
                <span className="flex items-start gap-1.5">
                  {th.pinned && <><Pin aria-hidden className="mt-1 text-on-pop" /><span className="sr-only">{t("board.threads.pinned")}</span></>}
                  <b className="line-clamp-2 min-w-0 flex-1 text-base font-bold leading-snug">{th.title}</b>
                  {th.locked && <><Lock aria-hidden className="mt-1 text-fg-subtle" /><span className="sr-only">{t("board.threads.locked")}</span></>}
                </span>
                <span className="line-clamp-2 text-sm leading-snug text-fg-muted">{th.body}</span>
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-fg-subtle">
                  <Avatar name={th.authorName} size="xs" />
                  {th.mine ? <Badge tone="brand" size="sm">{t("board.threads.mine")}</Badge> : <span className="truncate font-semibold text-fg-muted">{th.authorName}</span>}
                  <span aria-hidden>·</span>
                  <time dateTime={th.lastActivityAt} className="shrink-0">{when(th.lastActivityAt)}</time>
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1 tabular-nums"><MessageSquare aria-hidden />{t("board.threads.replies", { count: th.replyCount })}</span>
                </span>
              </Button>
            </li>
          );
        })}
      </ol>
      <div ref={end} className="h-px" />
      {isFetchingNextPage && <Skeleton className="mt-2 h-20 rounded-md" />}
    </div>
  );
}

function Composer({ place, onCancel, onPosted }: { place: BoardPlace; onCancel: () => void; onPosted: (thread: BoardThread) => void }) {
  const { t } = useTranslation("campus");
  const toast = useToastStore((s) => s.addToast);
  const markPosted = useBoard((s) => s.markPosted);
  const create = useCreateThread(place);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const ready = !!title.trim() && !!body.trim();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready || create.isPending) return;
    create.mutate({ title: title.trim(), body: body.trim() }, {
      onSuccess: (thread) => {
        markPosted(thread.id);
        toast(thread.title, "success", t("board.composer.posted"));
        onPosted(thread);
      },
    });
  };
  return (
    <form onSubmit={submit} className="grid content-start gap-4" noValidate>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="iconSm" aria-label={t("board.threads.back")} onClick={onCancel} className="-ml-1 md:hidden"><ArrowLeft aria-hidden /></Button>
        <h3 className="m-0 text-lg font-extrabold">{t("board.composer.title")}</h3>
      </div>
      <Field label={t("board.composer.titleLabel")} counter={`${title.length}/${BOARD_LIMITS.title}`} required>
        <Input autoFocus value={title} maxLength={BOARD_LIMITS.title} placeholder={t("board.composer.titlePlaceholder")} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label={t("board.composer.body")} counter={`${body.length}/${BOARD_LIMITS.body}`} hint={t("board.composer.hint")} required>
        <Textarea rows={7} value={body} maxLength={BOARD_LIMITS.body} placeholder={t("board.composer.bodyPlaceholder")} onChange={(e) => setBody(e.target.value)} className="resize-y" />
      </Field>
      {create.isError && (
        <p role="alert" className="m-0 flex items-start gap-2 text-sm font-medium text-bad-strong"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{t(`board.errors.${boardProblem(create.error)}`)}</p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>{t("board.composer.cancel")}</Button>
        <Button type="submit" variant="tactile" disabled={!ready} loading={create.isPending}><PenLine aria-hidden />{t("board.composer.post")}</Button>
      </div>
    </form>
  );
}
