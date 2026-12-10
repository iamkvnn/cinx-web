/**
 * Friends on the user service (`/api/v1/users/me/...`, contract J2 in flow 2026-11-02-campus-3d).
 * Server: cinx `user` › `friend/api/dto/response`. Times are ISO-8601 UTC.
 */

export interface Friend {
  userId: string;
  /** Empty when the profile has no name. */
  name: string;
  avatarUrl: string | null;
  /** When the friendship began. */
  since: string;
}

/** Newest friends first; `nextCursor` is null on the last page. */
export interface FriendPage {
  items: Friend[];
  nextCursor: string | null;
}

export type FriendRequestDirection = "incoming" | "outgoing";

/** An open request seen by one side: `userId` is the other person. */
export interface FriendRequest {
  id: string;
  userId: string;
  name: string;
  avatarUrl: string | null;
  createdAt: string;
}

/** ACCEPTED when that user had already asked: `id` is then their request. */
export interface SentFriendRequest {
  id: string;
  status: "PENDING" | "ACCEPTED";
}

export type FriendState = "none" | "friends" | "outgoing" | "incoming";

/** `requestId` is set for an open request either way. */
export interface FriendRelation {
  state: FriendState;
  requestId: string | null;
}

/** By user id. */
export type FriendRelations = Record<string, FriendRelation>;
