import { Link } from "react-router";
import { ChevronRight, ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { ProfileTab } from "../lib/profile-data";
import type { MenuGroup } from "../lib/use-menu-groups";

interface MenuProps {
  groups: MenuGroup[];
  /** null on the phone's home list, where no row is current */
  current: ProfileTab | null;
  onTab: (tab: ProfileTab) => void;
  /** the phone's inset grouped list (iOS settings): one surface per group, inset hairlines, taller rows, a chevron */
  list?: boolean;
  className?: string;
}

/** The menu as a sticky column (desktop) or as the phone's grouped list that opens a section. */
export function ProfileMenu({ groups, current, onTab, list, className }: MenuProps) {
  const { t } = useTranslation("profile");
  const row = cn("flex shrink-0 items-center gap-3 rounded-md px-3 text-sm font-semibold transition-colors duration-fast ease-standard [&_svg]:size-4 [&_svg]:shrink-0", list ? "h-12 text-base" : "h-10");
  return (
    <nav aria-label={t("menu.label")} className={cn(list ? "flex flex-col gap-5" : "rounded-lg bg-surface p-2", className)}>
      {groups.map((g) => (
        <div key={g.label} className={list ? "" : "pb-1"}>
          <small className={cn("block font-bold uppercase tracking-wider text-fg-subtle", list ? "mb-2 px-1 text-xs" : "px-3 pb-1 pt-2.5 text-xs")}>{g.label}</small>
          <div className={list ? "divide-inset-15 overflow-hidden rounded-lg bg-surface" : "flex flex-col gap-0.5"}>
            {g.items.map((item) => (
              <a
                key={item.key}
                href={`?tab=${item.key}`}
                aria-current={current === item.key ? "page" : undefined}
                onClick={(event) => { event.preventDefault(); onTab(item.key); }}
                className={cn(row, list && "rounded-none px-4", current === item.key ? "bg-brand-subtle font-bold text-brand" : "text-fg-muted hover:bg-soft hover:text-fg", list && "text-fg")}
              >
                <span className={cn(list && "grid size-8 place-items-center rounded-md bg-soft text-fg-muted")}>{item.icon}</span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.badge}
                {list ? <ChevronRight aria-hidden className="text-fg-subtle" /> : null}
              </a>
            ))}
            {g.links?.map((link) => (
              <Link key={link.to} to={link.to} className={cn(row, list && "rounded-none px-4 text-fg", !list && "text-fg-muted hover:bg-soft hover:text-fg")}>
                <span className={cn(list && "grid size-8 place-items-center rounded-md bg-soft text-fg-muted")}>{link.icon}</span>
                <span className="min-w-0 flex-1 truncate">{link.label}</span>
                <ExternalLink aria-hidden className="!size-3.5 text-fg-subtle" />
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}
