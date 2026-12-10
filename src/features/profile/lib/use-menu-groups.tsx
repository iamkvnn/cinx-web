import type { ReactNode } from "react";
import { Award, Bell, Bird, BookOpen, Brain, Compass, KeyRound, Heart, MonitorCog, Receipt, ShieldCheck, UserRound, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useWishlistLines } from "@/features/cart/lib/cart-data";
import { selectCanUseAssistant, useAuthStore } from "@/features/auth";
import { useFriendRequests } from "@/features/friends";
import { Badge } from "@/shared/ui/Badge";
import { useOrderHistory, type ProfileTab } from "./profile-data";

export type MenuItem = { key: ProfileTab; icon: ReactNode; label: string; badge?: ReactNode };
export type MenuGroup = { label: string; items: MenuItem[]; links?: { to: string; icon: ReactNode; label: string }[] };

/** The grouped menu the operator kept (Tài khoản · Mua sắm · Học tập), with what waits in each tab. */
export function useMenuGroups(unread: number): MenuGroup[] {
  const { t } = useTranslation("profile");
  const canUseAssistant = useAuthStore(selectCanUseAssistant);
  const wish = useWishlistLines().data?.length ?? 0;
  const pending = useOrderHistory().list.filter((o) => o.status === "PENDING").length;
  const asking = useFriendRequests("incoming").data?.length ?? 0;
  return [
    {
      label: t("menu.account"),
      items: [
        { key: "profile", icon: <UserRound aria-hidden />, label: t("menu.profile") },
        { key: "friends", icon: <Users aria-hidden />, label: t("menu.friends"), badge: asking ? <Badge tone="brand" size="sm" aria-label={t("menu.friendsWaiting", { n: asking })}>{asking}</Badge> : null },
        { key: "security", icon: <ShieldCheck aria-hidden />, label: t("menu.security") },
        { key: "notifications", icon: <Bell aria-hidden />, label: t("menu.notifications"), badge: unread ? <Badge tone="brand" size="sm" aria-label={t("menu.unread", { n: unread })}>{unread}</Badge> : null },
        { key: "display", icon: <MonitorCog aria-hidden />, label: t("menu.display") },
      ],
    },
    {
      label: t("menu.shopping"),
      items: [
        { key: "wishlist", icon: <Heart aria-hidden />, label: t("menu.wishlist"), badge: wish ? <span className="text-xs font-bold tabular-nums text-fg-subtle">{wish}</span> : null },
        { key: "purchase-history", icon: <Receipt aria-hidden />, label: t("menu.purchases"), badge: pending ? <Badge tone="warn" size="sm">{pending}</Badge> : null },
      ],
    },
    {
      label: t("menu.learning"),
      items: [
        { key: "learning", icon: <Compass aria-hidden />, label: t("menu.learningProfile") },
        { key: "owl", icon: <Bird aria-hidden />, label: t("menu.owl") },
        ...(canUseAssistant ? [{ key: "assistant-memory" as const, icon: <Brain aria-hidden />, label: t("menu.memory") }] : []),
        ...(canUseAssistant ? [{ key: "assistant-models" as const, icon: <KeyRound aria-hidden />, label: t("menu.models") }] : []),
      ],
      links: [
        { to: "/my-learning", icon: <BookOpen aria-hidden />, label: t("menu.courses") },
        { to: "/my-learning?tab=certificates", icon: <Award aria-hidden />, label: t("menu.certificates") },
      ],
    },
  ];
}
