import { useEffect, useRef } from "react";
import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { MessagesSquare } from "lucide-react";
import { selectUserId, useAuthStore } from "@/features/auth";
import { previewProposal } from "@/shared/config/preview";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { BoardThreadPage, ZoneCourse } from "@/shared/types/campus-board";
import { Button } from "@/shared/ui/Button";
import { boardKeys, type BoardPlace } from "../api/board";
import type { CampusHandle } from "../scene/engine";
import { useBoard, type BoardAt } from "./board-store";
import { CommunityBoard } from "./CommunityBoard";

// a viewer's own question comes back from the room as news; within this long after asking it is not shown to them
const OWN_ECHO_MS = 15_000;

interface BoardDockProps {
  /** The zone or club the viewer stands in; null in the Plaza. */
  place: BoardPlace | null;
  placeTitle: string;
  moderator: boolean;
  host: boolean;
  handle: CampusHandle | null;
  /** The world's board was used (E or its prompt): the board opens and the request is spent. */
  requested: boolean;
  onRequested: () => void;
}

/**
 * Where a preview opens the board: `cmp-board` opens it, `-threads` on the discussion, `-new` on the composer, `-locked`
 * on a course not bought; `cmp-board-news` puts news on the closed board's badge, `cmp-board-toast` adds its toast.
 */
function previewAt(): BoardAt {
  return { tab: previewProposal("cmp-board-threads") || previewProposal("cmp-board-new") ? "threads" : undefined, courseId: previewProposal("cmp-board-locked") ? "c-node" : undefined };
}

/**
 * The board's life in the world: it opens from the HUD, the world's board, a toast or a link, closes when the viewer
 * leaves the place, and turns the room's news (a new post, a reply, a question asked) into a live list, a badge on the
 * HUD button while it is closed, and a toast with "Xem".
 */
export function BoardDock({ place, placeTitle, moderator, host, handle, requested, onRequested }: BoardDockProps) {
  const { t } = useTranslation("campus");
  const client = useQueryClient();
  const toast = useToastStore((s) => s.addToast);
  const viewer = useAuthStore(selectUserId) ?? null;
  const myName = useAuthStore((s) => s.claims?.name) ?? "";
  const show = useBoard((s) => s.show);
  const reset = useBoard((s) => s.reset);
  const askedAt = useRef(0);
  const placeId = place?.id ?? null;
  const kind = place?.kind ?? null;

  // leaving the place closes its board; previews open it on arrival
  const prev = useRef<string | null>(null);
  useEffect(() => {
    if (prev.current && prev.current !== placeId) reset();
    prev.current = placeId;
    if (!placeId) return;
    if (previewProposal("cmp-board")) show(previewAt());
    if (previewProposal("cmp-board-news")) {
      useBoard.getState().bump();
      useBoard.getState().bump();
    }
    // the toast stands over the HUD's top row on a phone for its few seconds, so it has a flag of its own
    if (previewProposal("cmp-board-toast")) {
      toast("Tài liệu ôn tập chương 3 (có lời giải)", "info", t("board.news.newThread", { name: "Ngô Thu Hà" }), 60_000, { label: t("board.news.view"), onClick: () => useBoard.getState().show({ threadId: "t-2" }) });
    }
  }, [placeId, reset, show, toast, t]);

  // leaving the campus (a course link, the exit) starts the next visit closed
  useEffect(() => reset, [reset]);

  useEffect(() => {
    if (!requested) return;
    show();
    onRequested();
  }, [requested, show, onRequested]);

  useEffect(() => {
    if (!handle || !placeId || !kind) return;
    const at: BoardPlace = { kind, id: placeId };
    const view = (where: BoardAt) => ({ label: t("board.news.view"), onClick: () => useBoard.getState().show(where) });
    return handle.listen({
      threadNew: (n) => {
        void client.invalidateQueries({ queryKey: boardKeys.threads(at) });
        const s = useBoard.getState();
        if (s.posted.includes(n.threadId)) return;
        // the open discussion shows it already
        if (s.open && (s.tab === "threads" || kind === "club")) return;
        if (!s.open) s.bump();
        toast(n.title, "info", t("board.news.newThread", { name: n.authorName }), undefined, view({ threadId: n.threadId }));
      },
      threadReply: (n) => {
        void client.invalidateQueries({ queryKey: boardKeys.threads(at) });
        void client.invalidateQueries({ queryKey: boardKeys.thread(n.threadId) });
        const s = useBoard.getState();
        if (s.open) return;
        s.bump();
        const list = client.getQueryData<InfiniteData<BoardThreadPage>>(boardKeys.threads(at));
        const thread = list?.pages.flatMap((p) => p.items).find((it) => it.id === n.threadId);
        if (thread?.mine) toast(thread.title, "info", t("board.news.replyMine", { name: n.authorName }), undefined, view({ threadId: n.threadId }));
      },
      qnaAsked: (n) => {
        if (n.name === myName && Date.now() - askedAt.current < OWN_ECHO_MS) return;
        const course = client.getQueryData<ZoneCourse[]>(boardKeys.courses(placeId))?.find((c) => c.title === n.courseTitle);
        if (course) void client.invalidateQueries({ queryKey: ["qna", course.courseId] });
        toast(t("board.news.asked", { name: n.name, course: n.courseTitle }), "info", undefined, undefined, view({ tab: "qna", courseId: course?.courseId }));
      },
    });
  }, [handle, placeId, kind, client, toast, t, myName]);

  if (!place) return null;
  return (
    <CommunityBoard
      place={place}
      placeTitle={placeTitle}
      moderator={moderator}
      host={host}
      currentUserId={viewer}
      onAsked={(course) => {
        askedAt.current = Date.now();
        handle?.notify("qna:asked", { courseId: course.courseId, courseTitle: course.title });
      }}
    />
  );
}

/** The HUD's "Bảng tin": opens the board, with a count of what arrived while it was closed. */
export function BoardButton({ className }: { className?: string }) {
  const { t } = useTranslation("campus");
  const unread = useBoard((s) => s.unread);
  const show = useBoard((s) => s.show);
  return (
    <Button variant="secondary" size="sm" onClick={() => show()} className={cn("campus-chunk relative", className)}>
      <MessagesSquare aria-hidden />{t("hud.board")}
      {unread > 0 && (
        <>
          <span aria-hidden className="campus-pop absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-bold leading-none text-on-brand ring-2 ring-surface">{unread > 9 ? "9+" : unread}</span>
          <span className="sr-only">({t("board.unread", { count: unread })})</span>
        </>
      )}
    </Button>
  );
}
