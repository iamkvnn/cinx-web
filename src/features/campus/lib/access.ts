import type { Ejection } from "../net/link";

/** Refusal keys from the campus service (`cinx/campus/src/rooms/access.ts`) that have their own words, per kind of place. */
const ZONE_REFUSALS: readonly string[] = ["removed", "no-course", "full", "no-plan", "not-found", "busy"];
const CLUB_REFUSALS: readonly string[] = ["removed", "banned", "private", "full", "no-plan", "not-found", "busy"];

/** What the notice offers next: the instructor's courses (no course yet), or another try at the same place. */
export type AccessNext = "courses" | "retry";

export interface AccessCopy {
  /** An i18n key in the `campus` namespace. */
  key: string;
  next?: AccessNext;
}

/** The words for a zone or club that refused the viewer at the door; an unknown reason gets the generic line. */
export function refusalCopy(club: boolean, reason: string): AccessCopy {
  const r = (club ? CLUB_REFUSALS : ZONE_REFUSALS).includes(reason) ? reason : "other";
  return { key: `access.refused.${club ? "club" : "zone"}.${r}`, next: r === "no-course" ? "courses" : r === "busy" ? "retry" : undefined };
}

/** The words for a visit that ended: the host removed or banned the viewer, or the connection did not come back. */
export function ejectionCopy(club: boolean, why: Ejection): AccessCopy {
  // a zone's host only removes; a ban exists for clubs
  const w = !club && why === "banned" ? "removed" : why;
  return { key: `access.out.${club ? "club" : "zone"}.${w}`, next: why === "lost" ? "retry" : undefined };
}
