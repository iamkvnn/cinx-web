import type { TFunction } from "i18next";
import type { UseQueryResult } from "@tanstack/react-query";
import type { OnlineFriend } from "@/shared/types/campus-presence";
import { ZX } from "../scene/world";

export type FriendsQuery = UseQueryResult<OnlineFriend[]>;

/** Where the viewer lands to join a friend, in the world's coordinates: a step beside them (a zone's room is centred at 0). */
export function besideFriend(f: OnlineFriend) {
  return { x: (f.place.kind === "plaza" ? 0 : ZX) + f.at.x + 1.3, z: f.at.z + 0.7 };
}

/** The friend's place as a line names it: the zone's or club's title, the Plaza with its channel past the first. */
export function friendPlace(t: TFunction, f: OnlineFriend) {
  if (f.place.kind !== "plaza") return f.place.title;
  return f.place.channel && f.place.channel > 1 ? t("campus:friendsOnline.plazaChannel", { n: f.place.channel }) : t("campus:friendsOnline.plaza");
}

/** What the friend is doing and where: "Đang chơi quiz · Khu của cô Lan", "Đang học chung · CLB React đêm". */
export function friendDoing(t: TFunction, f: OnlineFriend) {
  const place = friendPlace(t, f);
  return t(`campus:friendsOnline.doing.${f.activity}`, { place });
}
