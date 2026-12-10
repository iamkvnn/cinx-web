import { useEffect } from "react";
import type { OnlineFriend } from "@/shared/types/campus-presence";
import { useMyPresence } from "../api/presence";
import type { FriendMoves } from "../components/FriendsOnline";
import { besideFriend } from "../lib/friends";
import type { CampusHandle, CampusSnapshot } from "../scene/engine";

// the avatar's walking speed (engine `SPEED`), for the "walk ~n s" estimate
const WALK_SPEED = 5.4;

/** Whether the friend is in the viewer's room: the same Plaza channel, or the same zone or club. */
function sameRoom(s: CampusSnapshot, f: OnlineFriend) {
  if (f.place.kind === "plaza") return s.area === "plaza" && s.channel === f.place.channel;
  return s.area === "zone" && s.zoneId === f.place.id;
}

/** The HUD's ways to a friend: walk or hop within the room (as the map offers), else the route's join; each closes the list. */
export function useFriendMoves(s: CampusSnapshot | null, handle: CampusHandle | null, join: (f: OnlineFriend) => void, close: () => void): FriendMoves {
  return {
    near: (f) => {
      if (!s || !sameRoom(s, f)) return null;
      const at = besideFriend(f);
      return Math.max(1, Math.round(Math.hypot(at.x - s.at.x, at.z - s.at.z) / WALK_SPEED));
    },
    onJoin: (f) => {
      close();
      join(f);
    },
    onWalk: (f) => {
      close();
      const at = besideFriend(f);
      handle?.walkTo(at.x, at.z);
    },
    onHop: (f) => {
      close();
      const at = besideFriend(f);
      handle?.teleport(at.x, at.z);
    },
  };
}

/** Shows the viewer's stored status under their own name once the world and the status are both there. */
export function useOwnStatus(handle: CampusHandle | null) {
  const status = useMyPresence().data?.status;
  useEffect(() => {
    if (handle && status !== undefined) handle.setStatus(status, false);
  }, [handle, status]);
}
