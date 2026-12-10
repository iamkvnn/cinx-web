import type { TFunction } from "i18next";
import type { CampusSeason } from "@/shared/types";
import { seasonKindOf } from "../scene/look";
import { daysToExam, type SeasonDecor } from "../scene/season-layout";

/** The season's decor for the world, with its signs' words; null between seasons or for a season the web does not know. */
export function seasonDecor(t: TFunction, season: CampusSeason | null | undefined, now = new Date()): SeasonDecor | null {
  const kind = seasonKindOf(season?.code);
  if (!season || !kind) return null;
  if (kind === "tet") {
    return { kind, couplet: [t("campus:season.decor.tet.top"), t("campus:season.decor.tet.left"), t("campus:season.decor.tet.right")] };
  }
  if (kind === "exam") {
    const days = daysToExam(season.endsAt, now);
    return {
      kind,
      board: [t("campus:season.decor.exam.title"), days ? t("campus:season.decor.exam.days", { count: days }) : t("campus:season.decor.exam.today"), t("campus:season.decor.exam.cheer")],
      banners: [t("campus:season.decor.exam.banners.0"), t("campus:season.decor.exam.banners.1"), t("campus:season.decor.exam.banners.2"), t("campus:season.decor.exam.banners.3")],
    };
  }
  return { kind };
}

/** The last local day of a season (its `endsAt` is exclusive), as "13/2". */
export function seasonLastDay(season: CampusSeason) {
  const last = new Date(new Date(season.endsAt).getTime() - 1);
  return `${last.getDate()}/${last.getMonth() + 1}`;
}
