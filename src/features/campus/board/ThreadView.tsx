import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Flag, Lock, LockOpen, MessageSquareOff, Pencil, Pin, PinOff, Send, Trash, WifiOff } from "lucide-react";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { BOARD_LIMITS, type BoardReply, type BoardThread } from "@/shared/types/campus-board";
import { Avatar } from "@/shared/ui/Avatar";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Field, Input, Textarea } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { Tooltip } from "@/shared/ui/Tooltip";
import { boardProblem, useDeleteReply, useDeleteThread, useEditReply, useEditThread, useModerateThread, useReply, useThread, type BoardPlace } from "../api/board";
import { useRelativeTime } from "../clubs/club-lib";
import type { BoardReportTarget } from "./BoardReport";

interface ThreadViewProps {
  place: BoardPlace;
  threadId: string;
  /** The place's host or owner: pin, lock and delete any post. */
  moderator: boolean;
  onBack: () => void;
  onReport: (target: BoardReportTarget) => void;
}

/** One thread: its post, the replies oldest first with "more" at the end, and the reply box (or why there is none). */
export function ThreadView({ place, threadId, moderator, onBack, onReport }: ThreadViewProps) {
  const { t } = useTranslation("campus");
  const view = useThread(threadId);
  const back = (
    <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 self-start md:hidden"><ArrowLeft aria-hidden />{t("board.threads.back")}</Button>
  );

  if (view.isPending) {
    return (
      <div className="grid content-start gap-3" aria-busy="true">
        {back}
        <Skeleton className="h-7 w-3/4 rounded-sm" />
        <Skeleton className="h-5 w-48 rounded-sm" />
        <Skeleton className="h-28 rounded-md" />
        {[0, 1].map((i) => <Skeleton key={i} className="h-16 rounded-md" />)}
      </div>
    );
  }
  if (view.isError) {
    const gone = boardProblem(view.error) === "gone";
    return (
      <div className="grid content-start gap-3">
        {back}
        <StateCard tone={gone ? "neutral" : "error"} icon={gone ? <MessageSquareOff aria-hidden /> : <WifiOff aria-hidden />}
          title={t(gone ? "board.thread.gone" : "board.thread.loadError")} text={gone ? t("board.thread.goneText") : t("board.threads.errorText")}
          actions={gone ? null : <Button variant="secondary" onClick={() => void view.refetch()}>{t("board.threads.retry")}</Button>} />
      </div>
    );
  }

  const thread = view.data.pages[0].thread;
  const replies = view.data.pages.flatMap((p) => p.replies);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto pb-4 pr-1">
        {back}
        <ThreadPost place={place} thread={thread} moderator={moderator} onReport={onReport} onDeleted={onBack} />
        <h4 className="m-0 mt-5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-fg-subtle">
          {t("board.thread.replies", { count: thread.replyCount })}<span aria-hidden className="h-px flex-1 bg-line" />
        </h4>
        {replies.length === 0 ? (
          <p className="m-0 mt-3 text-sm text-fg-subtle">{t("board.thread.noReplies")}</p>
        ) : (
          <ol className="m-0 mt-2 grid list-none gap-1 p-0">
            {replies.map((r) => <ReplyItem key={r.id} place={place} reply={r} moderator={moderator} onReport={onReport} />)}
          </ol>
        )}
        {view.hasNextPage && (
          <Button variant="ghost" size="sm" className="mt-2" loading={view.isFetchingNextPage} onClick={() => void view.fetchNextPage()}>{t("board.thread.moreReplies")}</Button>
        )}
      </div>
      <div className="shrink-0 border-t border-line pt-3">
        {thread.locked ? (
          <p className="m-0 flex items-center gap-2 rounded-md bg-warn-subtle px-3 py-2.5 text-sm font-semibold text-warn-strong"><Lock aria-hidden className="size-4 shrink-0" />{t("board.thread.lockedNotice")}</p>
        ) : (
          <ReplyBox place={place} threadId={thread.id} />
        )}
      </div>
    </div>
  );
}

/** The thread's own post: title, author line, body, and what the viewer may do with it. */
function ThreadPost({ place, thread, moderator, onReport, onDeleted }: { place: BoardPlace; thread: BoardThread; moderator: boolean; onReport: (r: BoardReportTarget) => void; onDeleted: () => void }) {
  const { t } = useTranslation("campus");
  const when = useRelativeTime();
  const confirm = useConfirmStore((s) => s.confirm);
  const toast = useToastStore((s) => s.addToast);
  const moderate = useModerateThread(place, thread.id);
  const remove = useDeleteThread(place, thread.id);
  const edit = useEditThread(place, thread.id);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(thread.title);
  const [body, setBody] = useState(thread.body);
  const fail = (e: unknown) => toast(t(`board.errors.${boardProblem(e)}`), "error");

  const togglePin = async () => {
    if (!thread.pinned && !(await confirm({ title: t("board.confirm.pin"), message: t("board.confirm.pinText"), confirmText: t("board.confirm.pinOk"), cancelText: t("board.confirm.cancel") }))) return;
    moderate.mutate({ pinned: !thread.pinned }, { onSuccess: () => toast(t(thread.pinned ? "board.thread.unpinnedDone" : "board.thread.pinnedDone"), "success"), onError: fail });
  };
  const toggleLock = async () => {
    if (!thread.locked && !(await confirm({ title: t("board.confirm.lock"), message: t("board.confirm.lockText"), confirmText: t("board.confirm.lockOk"), cancelText: t("board.confirm.cancel") }))) return;
    moderate.mutate({ locked: !thread.locked }, { onSuccess: () => toast(t(thread.locked ? "board.thread.unlockedDone" : "board.thread.lockedDone"), "success"), onError: fail });
  };
  const drop = async () => {
    if (!(await confirm({ title: t("board.confirm.deleteThread", { title: thread.title }), message: t("board.confirm.deleteThreadText"), confirmText: t("board.confirm.deleteThreadOk"), cancelText: t("board.confirm.cancel"), type: "danger" }))) return;
    remove.mutate(undefined, { onSuccess: () => { toast(t("board.thread.deleted"), "success"); onDeleted(); }, onError: fail });
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    edit.mutate({ title: title.trim(), body: body.trim() }, { onSuccess: () => { setEditing(false); toast(t("board.thread.saved"), "success"); }, onError: fail });
  };

  const actions: { key: string; icon: ReactNode; label: string; run: () => void; danger?: boolean; busy?: boolean }[] = [
    ...(moderator ? [
      { key: "pin", icon: thread.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />, label: t(thread.pinned ? "board.thread.unpin" : "board.thread.pin"), run: () => void togglePin(), busy: moderate.isPending && moderate.variables?.pinned !== undefined },
      { key: "lock", icon: thread.locked ? <LockOpen aria-hidden /> : <Lock aria-hidden />, label: t(thread.locked ? "board.thread.unlock" : "board.thread.lock"), run: () => void toggleLock(), busy: moderate.isPending && moderate.variables?.locked !== undefined },
    ] : []),
    ...(thread.mine ? [{ key: "edit", icon: <Pencil aria-hidden />, label: t("board.thread.edit"), run: () => { setTitle(thread.title); setBody(thread.body); setEditing(true); } }] : []),
    ...(thread.mine || moderator ? [{ key: "delete", icon: <Trash aria-hidden />, label: t("board.thread.delete"), run: () => void drop(), danger: true, busy: remove.isPending }] : []),
    ...(!thread.mine ? [{ key: "report", icon: <Flag aria-hidden />, label: t("board.thread.report"), run: () => onReport({ target: "threads", id: thread.id, authorName: thread.authorName }) }] : []),
  ];

  return (
    <article className="grid gap-3">
      {(thread.pinned || thread.locked) && (
        <div className="flex gap-1.5">
          {thread.pinned && <Badge tone="pop"><Pin aria-hidden />{t("board.threads.pinned")}</Badge>}
          {thread.locked && <Badge tone="warn"><Lock aria-hidden />{t("board.threads.locked")}</Badge>}
        </div>
      )}
      {editing ? (
        <form onSubmit={save} className="grid gap-3 rounded-md bg-surface p-3 shadow-xs ring-1 ring-line">
          <Field label={t("board.composer.titleLabel")} counter={`${title.length}/${BOARD_LIMITS.title}`}>
            <Input autoFocus value={title} maxLength={BOARD_LIMITS.title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label={t("board.composer.body")} counter={`${body.length}/${BOARD_LIMITS.body}`}>
            <Textarea rows={6} value={body} maxLength={BOARD_LIMITS.body} onChange={(e) => setBody(e.target.value)} className="resize-y" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(false)}>{t("board.thread.cancel")}</Button>
            <Button type="submit" variant="tactile" disabled={!title.trim() || !body.trim()} loading={edit.isPending}>{t("board.thread.save")}</Button>
          </div>
        </form>
      ) : (
        <>
          <h3 className="m-0 text-balance text-xl font-extrabold leading-snug text-fg">{thread.title}</h3>
          <Byline name={thread.authorName} mine={thread.mine} at={thread.createdAt} edited={!!thread.editedAt} when={when} />
          <p className="m-0 whitespace-pre-line break-words text-base leading-relaxed text-fg">{thread.body}</p>
        </>
      )}
      {!editing && actions.length > 0 && (
        <div role="group" aria-label={t("board.thread.actions")} className="-ml-2 flex flex-wrap gap-0.5">
          {actions.map((a) => (
            <Tooltip key={a.key} content={a.label}>
              <Button variant="ghost" size="sm" onClick={a.run} loading={a.busy} className={cn("text-fg-muted", a.danger && "hover:bg-bad-subtle hover:text-bad-strong")}>
                {a.busy ? null : a.icon}<span className="max-sm:sr-only">{a.label}</span>
              </Button>
            </Tooltip>
          ))}
        </div>
      )}
    </article>
  );
}

/** The face, the name ("Của bạn" on one's own), when, and whether it was edited. */
function Byline({ name, mine, at, edited, when, small }: { name: string; mine: boolean; at: string; edited: boolean; when: (iso: string) => string; small?: boolean }) {
  const { t } = useTranslation("campus");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-fg-muted">
      <Avatar name={name} size={small ? "xs" : "sm"} />
      <b className="truncate font-bold text-fg">{name}</b>
      {mine && <Badge tone="brand" size="sm">{t("board.threads.mine")}</Badge>}
      <time dateTime={at} title={new Date(at).toLocaleString()} className="text-xs">{when(at)}</time>
      {edited && <span className="text-xs italic">· {t("board.threads.edited")}</span>}
    </div>
  );
}

function ReplyItem({ place, reply, moderator, onReport }: { place: BoardPlace; reply: BoardReply; moderator: boolean; onReport: (r: BoardReportTarget) => void }) {
  const { t } = useTranslation("campus");
  const when = useRelativeTime();
  const confirm = useConfirmStore((s) => s.confirm);
  const toast = useToastStore((s) => s.addToast);
  const edit = useEditReply(place, reply.threadId);
  const remove = useDeleteReply(place, reply.threadId);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(reply.body);
  const fail = (e: unknown) => toast(t(`board.errors.${boardProblem(e)}`), "error");

  const drop = async () => {
    if (!(await confirm({ title: t("board.confirm.deleteReply"), message: t("board.confirm.deleteReplyText"), confirmText: t("board.confirm.deleteReplyOk"), cancelText: t("board.confirm.cancel"), type: "danger" }))) return;
    remove.mutate(reply.id, { onSuccess: () => toast(t("board.thread.replyDeleted"), "success"), onError: fail });
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    edit.mutate({ id: reply.id, body: body.trim() }, { onSuccess: () => setEditing(false), onError: fail });
  };

  return (
    <li className={cn("group grid gap-1.5 rounded-md px-2 py-2.5 transition-colors duration-fast hover:bg-soft/60", reply.mine && "bg-brand-subtle/40")}>
      <Byline name={reply.authorName} mine={reply.mine} at={reply.createdAt} edited={!!reply.editedAt} when={when} small />
      {editing ? (
        <form onSubmit={save} className="grid gap-2">
          <Textarea autoFocus rows={3} value={body} maxLength={BOARD_LIMITS.reply} onChange={(e) => setBody(e.target.value)} aria-label={t("board.thread.replyLabel")} className="resize-y" />
          <div className="flex items-center justify-end gap-2">
            <span className="mr-auto text-xs tabular-nums text-fg-subtle">{body.length}/{BOARD_LIMITS.reply}</span>
            <Button variant="secondary" size="sm" onClick={() => { setBody(reply.body); setEditing(false); }}>{t("board.thread.cancel")}</Button>
            <Button type="submit" variant="primary" size="sm" disabled={!body.trim()} loading={edit.isPending}>{t("board.thread.save")}</Button>
          </div>
        </form>
      ) : (
        <p className="m-0 whitespace-pre-line break-words pl-8 text-base leading-relaxed text-fg">{reply.body}</p>
      )}
      {!editing && (
        <div className="-ml-1 flex gap-0.5 pl-7">
          {reply.mine && <ReplyAction label={t("board.thread.edit")} onClick={() => setEditing(true)}><Pencil aria-hidden /></ReplyAction>}
          {(reply.mine || moderator) && <ReplyAction label={t("board.thread.delete")} onClick={() => void drop()} busy={remove.isPending} danger><Trash aria-hidden /></ReplyAction>}
          {!reply.mine && <ReplyAction label={t("board.thread.report")} onClick={() => onReport({ target: "replies", id: reply.id, authorName: reply.authorName })}><Flag aria-hidden /></ReplyAction>}
        </div>
      )}
    </li>
  );
}

function ReplyAction({ label, onClick, busy, danger, children }: { label: string; onClick: () => void; busy?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <Tooltip content={label}>
      <Button variant="ghost" size="sm" onClick={onClick} loading={busy} className={cn("h-7 gap-1 px-2 text-xs text-fg-subtle", danger && "hover:bg-bad-subtle hover:text-bad-strong")}>
        {busy ? null : children}{label}
      </Button>
    </Tooltip>
  );
}

/** Writes a reply; Ctrl/⌘+Enter sends it. */
function ReplyBox({ place, threadId }: { place: BoardPlace; threadId: string }) {
  const { t } = useTranslation("campus");
  const reply = useReply(place, threadId);
  const [body, setBody] = useState("");
  const send = (e?: FormEvent) => {
    e?.preventDefault();
    if (!body.trim() || reply.isPending) return;
    reply.mutate(body.trim(), { onSuccess: () => setBody("") });
  };
  const near = body.length > BOARD_LIMITS.reply * 0.8;
  return (
    <form onSubmit={send} className="grid gap-1.5">
      <div className="flex items-end gap-2 rounded-md bg-surface p-1.5 shadow-xs ring-1 ring-line-strong focus-within:ring-2 focus-within:ring-brand/40">
        <Textarea rows={2} value={body} maxLength={BOARD_LIMITS.reply} placeholder={t("board.thread.replyPlaceholder")} aria-label={t("board.thread.replyLabel")}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(); }}
          className="max-h-40 min-h-0 flex-1 resize-none bg-transparent px-2 py-1.5 shadow-none focus:ring-0" />
        <Tooltip content={t("board.thread.send")}>
          <Button type="submit" variant="tactile" size="icon" aria-label={t("board.thread.send")} disabled={!body.trim()} loading={reply.isPending}>{reply.isPending ? null : <Send aria-hidden />}</Button>
        </Tooltip>
      </div>
      {(reply.isError || near) && (
        <p role={reply.isError ? "alert" : undefined} className={cn("m-0 flex gap-2 text-xs", reply.isError ? "font-medium text-bad-strong" : "text-fg-subtle")}>
          {reply.isError ? t(`board.errors.${boardProblem(reply.error)}`) : null}
          {near && <span className="ml-auto tabular-nums">{body.length}/{BOARD_LIMITS.reply}</span>}
        </p>
      )}
    </form>
  );
}
