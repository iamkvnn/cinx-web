/**
 * Friends on the campus and the viewer's own status (`cinx/campus/src/presence-api.ts`, contract J3 in flow
 * 2026-11-02-campus-3d). Times are ISO-8601 UTC.
 */

export type CampusPlaceKind = "plaza" | "zone" | "club";

/** What a friend is doing: the place at rest, or an activity in a zone or club. */
export type CampusActivity = CampusPlaceKind | "quiz" | "lecture" | "session";

export interface CampusFriendPlace {
  kind: CampusPlaceKind;
  /** The zone's or club's id; the room id for a Plaza channel. */
  id: string;
  /** The zone's or club's title; "" for the Plaza. */
  title: string;
  channel: number | null;
  /** The room to join by id (a Plaza channel). */
  roomId: string;
}

/** A friend on the campus now; hidden friends and friends who are not there are left out. */
export interface OnlineFriend {
  userId: string;
  name: string;
  /** The avatar's look as the room has it (`skin`, `hair`, `hairColor`, `top`, `bottom`, `accessory`). */
  look: Record<string, string>;
  /** "" for none. */
  status: string;
  activity: CampusActivity;
  /** When they entered this place. */
  since: string;
  place: CampusFriendPlace;
  /** In the room's coordinates (a zone's or club's are centred on it). */
  at: { x: number; z: number };
  /** Whether the viewer would get in; `reason` is the room's refusal key (`no-course`, `full`, `banned`, `private`…). */
  canJoin: boolean;
  reason: string | null;
}

/** `GET /campus/me/presence`; `PUT` takes either field. */
export interface CampusPresencePrefs {
  /** At most 60 characters; "" for none. */
  status: string;
  /** Friends do not see the viewer in their "online" list. */
  hidden: boolean;
}
