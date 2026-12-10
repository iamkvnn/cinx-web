import { useMemo } from "react";
import { useNavigate } from "react-router";
import { Bell, BookOpen, CalendarDays, Play, RotateCcw, ShoppingCart } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CommandItem } from "@/shared/ui/CommandPalette";

/** The learner's quick commands (Học tiếp, Ôn tập hôm nay, …) as palette rows; the ⌘K palette and the phone search sheet list the same ones. */
export function useLearnerCommands(): CommandItem[] {
  const { t } = useTranslation("catalog");
  const navigate = useNavigate();
  return useMemo(
    () => [
      { id: "resume", label: t("commands.resume"), icon: Play, hint: t("commands.resumeHint"), onSelect: () => navigate("/my-learning") },
      { id: "review", label: t("commands.review"), icon: RotateCcw, onSelect: () => navigate("/review") },
      { id: "week", label: t("commands.week"), icon: CalendarDays, onSelect: () => navigate("/week") },
      { id: "courses", label: t("commands.courses"), icon: BookOpen, onSelect: () => navigate("/courses") },
      { id: "cart", label: t("commands.cart"), icon: ShoppingCart, onSelect: () => navigate("/cart") },
      { id: "notifications", label: t("commands.notifications"), icon: Bell, onSelect: () => navigate("/user-profile?tab=notifications") },
    ],
    [navigate, t],
  );
}
