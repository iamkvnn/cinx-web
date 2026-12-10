import type { ReactNode } from "react";
import type { useCampusLobby } from "../api/queries";
import type { CampusView } from "../components/CampusCanvas";
import type { AvatarLook } from "../scene/look";
import type { FriendsQuery } from "../lib/friends";
import type { OnlineFriend } from "@/shared/types/campus-presence";

export type LobbyData = ReturnType<typeof useCampusLobby> & { refetch: () => void };

/** What both lobby concepts receive from the campus route. */
export interface LobbyProps {
  name: string;
  look: AvatarLook;
  onChangeLook: () => void;
  view: CampusView;
  onView: (v: CampusView) => void;
  lobby: LobbyData;
  channel: number;
  onChannel: (n: number) => void;
  onEnterPlaza: () => void;
  onEnterZone: (zoneId: string) => void;
  onCreateClub: () => void;
  /** The live world behind the lobby, built by the route. */
  backdrop: ReactNode;
  /** Friends on the campus now, polled by the route, and the way into a friend's room. */
  friends: FriendsQuery;
  onJoinFriend: (f: OnlineFriend) => void;
}
