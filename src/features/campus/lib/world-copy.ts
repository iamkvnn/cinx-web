import type { TFunction } from "i18next";
import type { CampusEvent, CampusSeason, CampusZone } from "@/shared/types";
import type { WorldCopy } from "../scene/world";
import { WORLD } from "../demo";
import { seasonDecor } from "./season";
import { clock } from "./time";

/**
 * The world's signs from the lobby's data: a gate per zone (the ones you may enter first), the notice board's agenda,
 * and the season's decor when one is on.
 */
export function worldCopy(t: TFunction, zones: CampusZone[], events: CampusEvent[], season?: CampusSeason | null): WorldCopy {
  const ordered = [...zones].sort((a, b) => Number(b.canEnter) - Number(a.canEnter));
  const open = ordered.find((z) => z.canEnter);
  const agenda = events.slice(0, 4).map((e) => `${e.live ? t("campus:lobby.live") : clock(e.startsAt)} · ${e.title}`);
  return {
    ...WORLD,
    zones: ordered.length
      ? ordered.map((z) => ({ id: z.id, label: z.title, sub: z.canEnter ? z.subtitle : t("campus:lobby.locked", { owner: z.ownerName }), locked: !z.canEnter }))
      : WORLD.zones,
    back: { label: t("campus:hud.plaza"), sub: WORLD.back.sub, locked: false },
    zoneTitle: open?.title ?? WORLD.zoneTitle,
    notice: agenda.length ? { title: t("campus:hud.noticeTitle"), lines: agenda } : WORLD.notice,
    labels: { library: t("campus:hud.landmarks.library"), notice: t("campus:hud.landmarks.notice"), directory: t("campus:hud.landmarks.directory"), board: t("campus:hud.board") },
    season: seasonDecor(t, season),
  };
}
