/** The campus service's HTTP shapes (`cinx/campus/src/api.ts`). */

export interface CampusChannel {
  channel: number;
  /** The channel's room, to join this channel by id. */
  roomId: string;
  online: number;
  capacity: number;
}

export interface CampusPresence {
  plaza: CampusChannel[];
}

export interface CampusZone {
  id: string;
  title: string;
  subtitle: string;
  ownerId: string;
  ownerName: string;
  capacity: number;
  online: number;
  /** Public study sessions open in the zone now. */
  sessions: number;
  /** The owner's plan still includes a zone. */
  open: boolean;
  canEnter: boolean;
}

export type CampusEventKind = "quiz" | "lecture" | "meetup";

export interface CampusEvent {
  id: string;
  title: string;
  kind: CampusEventKind;
  startsAt: string;
  endsAt: string;
  live: boolean;
  zoneId: string;
  zoneTitle: string;
  ownerName: string;
  canEnter: boolean;
  /** The caller rang the bell: a reminder 15 minutes before it starts, word if it is cancelled. */
  reminded: boolean;
  /** The one course whose learners the event is for; null when it is for all of the owner's learners. */
  courseId: string | null;
  courseTitle: string | null;
}

/** What the caller's plan allows on the campus; null quotas are unlimited. */
export interface CampusPlan {
  host: boolean;
  capacity: number;
  quizSessions: number | null;
  eventsScheduled: number | null;
  lectureHall: boolean;
  leaderboard: boolean;
}

export interface MyCampusZone {
  zone: CampusZone | null;
  plan: CampusPlan;
  /** Uses spent this UTC calendar month. */
  usage: { quizSessions: number; eventsScheduled: number };
  /** Who may enter and how the month went; null without a zone or when learning cannot be read. */
  stats?: { learners: number; quizGames: number; avgPlayers: number } | null;
  canHost: boolean;
}

/** Video lessons grouped by course, to lecture from: a zone host's taught courses, a club owner's enrolled ones. */
export interface VideoLessons {
  courses: { courseId: string; title: string; lessons: { lessonId: string; title: string; durationSec: number }[] }[];
}

export interface ScheduleCampusEvent {
  title: string;
  kind: CampusEventKind;
  startsAt: string;
  durationMinutes: number;
  /** One of the owner's courses: only its learners hear of the event (else 400). */
  courseId?: string;
}

/** A festive season (`noel-2026`, `tet-2027`, `exam-2027`, `trung-thu-2027`): decor and accessories to unlock. */
export interface CampusSeason {
  code: string;
  name: string;
  startsAt: string;
  /** Exclusive: the season is over at this instant. */
  endsAt: string;
  /** Accessory ids a credited campus activity in the season unlocks. */
  accessories: string[];
}

/** `GET /campus/seasons/current`: the season in force, if any, and every seasonal accessory the caller unlocked. */
export interface CampusSeasonNow {
  season: CampusSeason | null;
  unlocked: string[];
}
