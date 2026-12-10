/** The campus community board: a zone's or club's threads, and a zone's courses for its Q&A (contracts-j § J1). */

export type BoardPlaceKind = "zone" | "club";

/** A course of the zone's owner, as the signed-in viewer sees it (`GET /zones/{zoneId}/courses`). */
export interface ZoneCourse {
  courseId: string;
  title: string;
  thumbnailUrl: string | null;
  /** The viewer is entitled to the course, so its Q&A is open to them. */
  enrolled: boolean;
}

export interface BoardThread {
  id: string;
  placeKind: BoardPlaceKind;
  placeId: string;
  authorId: string;
  authorName: string;
  title: string;
  /** Cut to 280 characters in lists; whole in `GET /threads/{id}`. */
  body: string;
  pinned: boolean;
  locked: boolean;
  replyCount: number;
  lastActivityAt: string;
  createdAt: string;
  editedAt: string | null;
  mine: boolean;
}

export interface BoardReply {
  id: string;
  threadId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  mine: boolean;
}

/** One page of a place's threads: every pinned one first on the first page, then by last activity. */
export interface BoardThreadPage {
  items: BoardThread[];
  nextCursor: string | null;
}

/** A thread with one page of its replies, oldest first. */
export interface BoardThreadView {
  thread: BoardThread;
  replies: BoardReply[];
  nextCursor: string | null;
}

/** The campus service's report reasons (`cinx/campus/src/reports.ts` › `REPORT_REASONS`). */
export type BoardReportReason = "spam" | "harassment" | "inappropriate" | "other";

/** Limits the campus service checks; the composer shows them. */
export const BOARD_LIMITS = { title: 120, body: 4000, reply: 2000, note: 280 } as const;
