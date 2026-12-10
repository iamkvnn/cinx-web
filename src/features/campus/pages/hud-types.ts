import type { CampusHandle, CampusSnapshot } from "../scene/engine";
import type { CampusView } from "../components/CampusCanvas";
import type { CampusEvent, CampusZone } from "@/shared/types";
import type { CampusClub } from "@/shared/types/campus-club";
import type { OnlineFriend } from "@/shared/types/campus-presence";
import type { FriendsQuery } from "../lib/friends";
import type { Hotspot, WorldCopy } from "../scene/world";
import type { PendingLesson } from "../sessions/useRoomSessions";

/** What both in-world HUD concepts receive from the campus route. */
export interface HudProps {
  snap: CampusSnapshot | null;
  handle: CampusHandle | null;
  view: CampusView;
  onView: (v: CampusView) => void;
  onLeave: () => void;
  zoneTitle: string;
  channel: number;
  /** The zone's live event, if any. */
  liveEvent: CampusEvent | null;
  streakDays: number;
  /** Preview: open the game summary straight away. */
  forceSummary: boolean;
  /** The viewer owns this zone: the host panel is offered. */
  isHost: boolean;
  /** Preview: open the host panel straight away. */
  hostOpen: boolean;
  /** Quiz games left this month on the owner's plan, null when unlimited. */
  quizLeft: number | null;
  lectureHall: boolean;
  /** The signs' copy: the map names the gates the same way. */
  copy: WorldCopy;
  /** Preview: open the big map straight away. */
  mapOpen: boolean;
  zones: CampusZone[];
  events: CampusEvent[];
  /** The interactive place the viewer just used (E or the prompt's button); its dialog is open until closed. */
  action: Hotspot | null;
  onAction: (spot: Hotspot | null) => void;
  /** How many Plaza channels are open; the channel is named only when there is more than one. */
  channels: number;
  /** The club the viewer is in, if the current zone area is one. */
  club: CampusClub | null;
  clubs: CampusClub[];
  onCreateClub: () => void;
  /** Friends on the campus now, polled by the route, and the way into a friend's other room. */
  friends: FriendsQuery;
  onJoinFriend: (f: OnlineFriend) => void;
  /** The lesson the viewer came from on the player ("Học cùng ở campus"), until their session has it pinned. */
  pendingLesson: PendingLesson | null;
  onPendingLessonDone: () => void;
}
