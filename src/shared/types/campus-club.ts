/** Learner-created clubs on the campus (`/api/v1/campus/clubs`, contract: flow 2026-11-02-campus-3d, contracts-g). */

export type ClubPrivacy = "public" | "private";

/** Where a visitor spawns and the sign's colour; the room layout is the same. */
export type ClubTemplate = "study" | "lounge" | "arena";

export interface CampusClub {
  id: string;
  title: string;
  subtitle: string;
  ownerId: string;
  ownerName: string;
  privacy: ClubPrivacy;
  template: ClubTemplate;
  /** From the owner's plan. */
  capacity: number;
  /** Live count from the club room. */
  online: number;
  /** People who joined (private) or visited (public) at least once. */
  members: number;
  /** Public, or owner, or member of a private club; false when banned. */
  canEnter: boolean;
  /** The caller owns it. */
  mine: boolean;
  createdAt: string;
}

/** What the caller's plan allows for clubs; a null quota is unlimited. */
export interface ClubPlan {
  create: number;
  capacity: number;
  quizPerDay: number | null;
  lecture: boolean;
  private: boolean;
}

export interface MyClubs {
  /** Owned by the caller; a private one carries its current invite code (`cinx/campus/src/clubs.ts` › `GET /mine`). */
  clubs: (CampusClub & { inviteCode?: string | null })[];
  plan: ClubPlan;
  usage: { quizToday: number };
}

export interface ClubDraft {
  title: string;
  subtitle: string;
  template: ClubTemplate;
  privacy: ClubPrivacy;
}

export type { VideoLessons as ClubLessons } from "./campus";

/** The `code` a club endpoint's ProblemDetail carries. */
export type ClubProblemCode = "club-limit" | "club-private" | "club-name" | "club-code" | "club-banned";
