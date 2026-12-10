import { useTranslation } from "react-i18next";
import { BookOpen, Coffee, Swords, type LucideIcon } from "lucide-react";
import type { ClubTemplate } from "@/shared/types/campus-club";
import { clubProblem } from "../api/clubs";
import { localeOf } from "@/shared/i18n";

export const TEMPLATES: ClubTemplate[] = ["study", "lounge", "arena"];
export const TITLE_MAX = 48;
export const LINE_MAX = 120;

/** The template's sign colour and icon; the emblem gradients are the campus postcards' (`campus.css`). */
export const TEMPLATE_LOOK: Record<ClubTemplate, { emblem: string; Icon: LucideIcon }> = {
  study: { emblem: "campus-emblem-1", Icon: BookOpen },
  lounge: { emblem: "campus-emblem-0", Icon: Coffee },
  arena: { emblem: "campus-emblem-3", Icon: Swords },
};

/** A failed club call in words the learner can act on. */
export function useClubErrorText() {
  const { t } = useTranslation("campusClub");
  return (error: unknown) => t(`errors.${clubProblem(error) ?? "generic"}`);
}

/** "2 giờ trước" under a week, otherwise the date; the exact time goes in `title`. */
export function useRelativeTime() {
  const { t, i18n } = useTranslation("campusClub");
  return (iso: string) => {
    const at = new Date(iso);
    const minutes = Math.max(0, Math.round((Date.now() - at.getTime()) / 60_000));
    if (minutes < 1) return t("time.now");
    if (minutes < 60) return t("time.minutes", { count: minutes });
    if (minutes < 60 * 24) return t("time.hours", { count: Math.round(minutes / 60) });
    const days = Math.round(minutes / (60 * 24));
    if (days === 1) return t("time.yesterday");
    if (days < 7) return t("time.days", { count: days });
    return at.toLocaleDateString(localeOf(i18n.language));
  };
}
