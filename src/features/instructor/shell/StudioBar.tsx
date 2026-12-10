import { Link } from "react-router";
import { ExternalLink, Plus, Search, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LearnMark } from "@/features/catalog/components/LearnNav";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { cn } from "@/shared/lib/utils";
import { Tooltip } from "@/shared/ui/Tooltip";
import { modKeyLabel } from "@/shared/ui/use-hotkey";
import { Avatar, Kbd } from "../ui/StudioBits";
import type { StudioCounts, StudioTab } from "./StudioShell";
import { StudioUserMenu } from "./StudioUserMenu";

interface StudioBarProps {
  active: StudioTab | null;
  counts: StudioCounts;
  tabs: { tab: StudioTab; href: string; icon: LucideIcon }[];
  learnerSite: string;
  name: string;
  avatar?: string | null;
  /** Opens the command palette. */
  onSearch: () => void;
}

/**
 * The Studio nav in one row. The widths below are the bar's own (a container query), so a docked assistant panel
 * folds it as a narrower window would. The sections keep their labels down to 768px; counters give way to a dot where
 * something waits. Who is signed in shows from 1280px; the search field folds into its sheet below 1280px, and
 * "Trang học viên" keeps its label from 1536px.
 */
export function StudioBar({ active, counts, tabs, learnerSite, name, avatar, onSearch }: StudioBarProps) {
  const { t } = useTranslation("studio");
  const { t: tc } = useTranslation("common");
  const dot = (tab: StudioTab) => (tab === "inbox" && counts.overdue ? "bg-bad" : tab === "certificates" && counts.certificates ? "bg-brand" : null);
  const label = (tab: StudioTab) =>
    tab === "inbox" && counts.overdue
      ? t("nav.inboxCountOverdue", { waiting: counts.waiting ?? 0, overdue: counts.overdue })
      : tab === "certificates" && counts.certificates
        ? t("nav.certificatesCount", { n: counts.certificates })
        : undefined;
  return (
    <header className="@container sticky top-0 z-nav border-b border-line bg-surface/90 backdrop-blur-md [view-transition-name:studio-nav]">
      <div className="flex h-14 items-center gap-2 px-4 @max-[40rem]:px-3">
        <LearnMark className="mr-1 text-xl [&_svg]:size-7" />
        <span className="mr-2 flex min-w-0 items-center gap-2 text-sm font-bold @max-7xl:hidden">
          <span aria-hidden className="text-2xl font-light leading-none text-fg-subtle">/</span>
          <Avatar src={avatar ?? undefined} name={name} size={22} />
          <span className="max-w-44 truncate @min-[96rem]:max-w-64">{name}</span>
          <span className="shrink-0 whitespace-nowrap rounded-md bg-brand-subtle px-2 py-1 text-xs font-bold leading-none text-brand">{t("nav.role")}</span>
        </span>
        <nav aria-label={t("nav.label")} className="flex min-w-0 items-stretch gap-1 self-stretch @max-3xl:hidden">
          {tabs.map(({ tab, href, icon: Icon }) => {
            const current = active === tab;
            const tone = dot(tab);
            return (
              <Link
                key={tab}
                to={href}
                viewTransition
                aria-current={current ? "page" : undefined}
                aria-label={label(tab)}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-3 text-sm transition-colors duration-fast after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors after:duration-fast [&>svg]:size-4",
                  current ? "font-bold text-fg after:bg-brand" : "font-semibold text-fg-muted after:bg-transparent hover:text-fg",
                )}
              >
                <Icon aria-hidden className={tab === "campus" ? "@min-5xl:@max-[96rem]:hidden" : "@max-[96rem]:hidden"} />
                <span className={tab === "campus" ? "@max-5xl:sr-only" : undefined}>{t(`nav.${tab}`)}</span>
                {tone ? <span aria-hidden className={cn("size-2 rounded-full ring-2 ring-surface", tone)} /> : null}
              </Link>
            );
          })}
        </nav>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onSearch}
          aria-label={tc("ux.palette.open")}
          aria-keyshortcuts="Control+K Meta+K"
          className={cn("flex h-9 w-64 shrink-0 items-center gap-2 rounded-full bg-soft pl-3 pr-2 text-left text-sm font-medium text-fg-subtle hover:bg-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 @max-7xl:hidden [&_svg]:size-4", tabs.length > 4 && "@max-[96rem]:hidden")}
        >
          <Search aria-hidden className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t("nav.palette.trigger")}</span>
          <Kbd className="shrink-0 bg-surface">{modKeyLabel === "⌘" ? "⌘K" : "Ctrl K"}</Kbd>
        </button>
        <Tooltip content={tc("ux.palette.open")}>
          <button
            type="button"
            onClick={onSearch}
            aria-label={tc("ux.palette.open")}
            className={cn("grid size-9 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-5", tabs.length > 4 ? "@[96rem]:hidden" : "@7xl:hidden")}
          >
            <Search aria-hidden />
          </button>
        </Tooltip>
        <Link to={learnerSite} title={t("nav.learnerSite")} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold text-fg-muted hover:bg-soft @max-3xl:hidden [&_svg]:size-4">
          <ExternalLink aria-hidden />
          <span className="whitespace-nowrap @max-[96rem]:sr-only">{t("nav.learnerSite")}</span>
        </Link>
        <Link to="/instructor/courses/create" className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand px-3.5 text-sm font-bold text-on-brand transition-colors duration-fast hover:bg-brand-hover @max-5xl:w-9 @max-5xl:justify-center @max-5xl:px-0 [&_svg]:size-4">
          <Plus aria-hidden />
          <span className="@max-5xl:sr-only">{t("nav.createCourse")}</span>
        </Link>
        <NotificationBell allHref="/instructor/notifications" buttonClassName="relative grid size-9 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-soft" iconClassName="size-4.5" />
        <StudioUserMenu name={name} avatar={avatar ?? undefined} />
      </div>
    </header>
  );
}
