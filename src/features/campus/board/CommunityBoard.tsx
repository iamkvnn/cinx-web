import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MessageCircleQuestionMark, MessagesSquare } from "lucide-react";
import { previewProposal } from "@/shared/config/preview";
import type { QuestionDto } from "@/shared/types";
import type { ZoneCourse } from "@/shared/types/campus-board";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import type { BoardPlace } from "../api/board";
import { useBoard, type BoardTab } from "./board-store";
import { BoardReport, type BoardReportTarget } from "./BoardReport";
import { QnaPanel } from "./QnaPanel";
import { ThreadsPanel } from "./ThreadsPanel";

export interface CommunityBoardProps {
  place: BoardPlace;
  /** The zone's or club's name, under the board's title. */
  placeTitle: string;
  /** The zone's host or the club's owner: pin, lock and delete any post. */
  moderator: boolean;
  /** The zone's host: every course of the zone is open to them. */
  host: boolean;
  currentUserId: string | null;
  onAsked: (course: ZoneCourse, question: QuestionDto) => void;
}

/**
 * The place's board in one large dialog (full screen on a phone): in an instructor zone the courses' Q&A and the
 * discussion, in a club the discussion only. Keys typed here stay here, so the world neither walks nor grabs Enter.
 */
export function CommunityBoard({ place, placeTitle, moderator, host, currentUserId, onAsked }: CommunityBoardProps) {
  const { t } = useTranslation("campus");
  const open = useBoard((s) => s.open);
  const hide = useBoard((s) => s.hide);
  const tab = useBoard((s) => s.tab);
  const setTab = useBoard((s) => s.setTab);
  const [report, setReport] = useState<BoardReportTarget | null>(null);
  const zone = place.kind === "zone";
  const current: BoardTab = zone ? (tab ?? "qna") : "threads";
  const threads = <ThreadsPanel place={place} moderator={moderator} onReport={setReport} composeFirst={previewProposal("cmp-board-new")} />;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && hide()}>
      <DialogContent
        size="lg"
        title={
          <span className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand text-on-brand shadow-sm"><MessagesSquare aria-hidden className="size-5" /></span>
            <span className="min-w-0">
              <span className="block leading-tight">{t("board.title")}</span>
              <span className="block truncate text-sm font-semibold text-fg-muted">{placeTitle}</span>
            </span>
          </span>
        }
        aria-describedby={undefined}
        onKeyDown={(e) => e.stopPropagation()}
        className="flex max-w-5xl flex-col overflow-hidden sm:h-[min(52rem,calc(100dvh-4rem))] max-sm:h-dvh max-sm:max-h-dvh max-sm:w-screen max-sm:rounded-none max-sm:p-4"
      >
        {zone ? (
          <Tabs value={current} onValueChange={(v) => setTab(v as BoardTab)} className="flex min-h-0 flex-1 flex-col">
            <TabsList look="line" className="shrink-0 overflow-x-auto">
              <TabsTrigger value="qna"><MessageCircleQuestionMark aria-hidden className="size-4" />{t("board.tabs.qna")}</TabsTrigger>
              <TabsTrigger value="threads"><MessagesSquare aria-hidden className="size-4" />{t("board.tabs.threads")}</TabsTrigger>
            </TabsList>
            <TabsContent value="qna" className="min-h-0 flex-1">
              <QnaPanel zoneId={place.id} host={host} currentUserId={currentUserId} onAsked={onAsked} />
            </TabsContent>
            <TabsContent value="threads" className="min-h-0 flex-1">{threads}</TabsContent>
          </Tabs>
        ) : (
          <div className="min-h-0 flex-1">{threads}</div>
        )}
        <BoardReport target={report} onClose={() => setReport(null)} />
      </DialogContent>
    </Dialog>
  );
}
