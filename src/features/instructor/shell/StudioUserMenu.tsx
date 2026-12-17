import { Link } from "react-router";
import { Bell, ExternalLink, LogOut, Sparkles, Tent, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { logout } from "@/features/auth";
import { queryClient } from "@/shared/api/query-client";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Avatar } from "../ui/StudioBits";

const item = "gap-2.5 px-2.5 py-2 font-learn text-[13px] font-semibold text-fg-muted focus:bg-soft focus:text-fg [&_svg]:size-4";

/** The avatar menu of the studio nav: profile, notifications, campus, my plan, the learner side, sign out. */
export function StudioUserMenu({ name, avatar }: { name: string; avatar?: string }) {
  const { t } = useTranslation("studio");

  async function signOut() {
    queryClient.clear();
    await logout();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("nav.account")}
        className="rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30"
      >
        <Avatar src={avatar} name={name} size={32} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-xl border-line p-1.5 font-learn">
        <div className="px-2.5 pb-2 pt-1.5">
          <b className="block truncate text-[13px] font-extrabold text-fg">{name}</b>
          <small className="text-[11.5px] font-semibold text-brand">{t("nav.role")}</small>
        </div>
        <DropdownMenuSeparator className="-mx-1.5 my-1 h-px bg-line" />
        <DropdownMenuItem asChild className={item}>
          <Link to="/instructor/profile"><UserRound />{t("nav.profile")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <Link to="/instructor/notifications"><Bell />{t("nav.notifications")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <Link to="/instructor/campus"><Tent />{t("nav.campus")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <Link to="/plans?tab=creator"><Sparkles />{t("nav.myPlan")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <Link to="/"><ExternalLink />{t("nav.learnerSite")}</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="-mx-1.5 my-1 h-px bg-line" />
        <DropdownMenuItem className={`${item} focus:text-bad`} onSelect={() => void signOut()}>
          <LogOut />{t("nav.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
