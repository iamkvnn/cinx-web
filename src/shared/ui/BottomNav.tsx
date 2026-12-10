import { useEffect } from "react";
import { NavLink } from "react-router";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export interface BottomNavItem {
  key: string;
  label: string;
  icon: LucideIcon;
  /** A route; `onClick` instead for an action such as opening the assistant. */
  to?: string;
  /** Also current on these exact paths ("Tuần" is /week and also / for a learner). */
  alsoAt?: string[];
  end?: boolean;
  onClick?: () => void;
  badge?: number;
  tone?: "brand" | "ai";
}

const item = "relative grid h-full min-w-0 justify-items-center content-center gap-0.5 rounded-full text-xs font-semibold transition-colors duration-fast ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40";

function Inner({ it, current }: { it: BottomNavItem; current: boolean }) {
  const Icon = it.icon;
  const ai = it.tone === "ai";
  return (
    <>
      <span className={cn("relative grid h-6 w-10 place-items-center", ai && "text-ai")}>
        <Icon aria-hidden className={cn("size-5", current && "stroke-[2.4]")} />
        {/* on the icon's pill, so a wide count never reaches the next tab's label */}
        {it.badge ? (
          <span className="absolute -right-0.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-xs font-bold tabular-nums text-on-brand ring-2 ring-surface">
            {it.badge > 99 ? "99+" : it.badge}
          </span>
        ) : null}
      </span>
      <span className={cn("max-w-full truncate px-1", current && "font-bold")}>{it.label}</span>
    </>
  );
}

interface BottomNavProps {
  items: BottomNavItem[];
  label: string;
  pathname: string;
  /** In flow and at every width, for the gallery. */
  inline?: boolean;
}

/**
 * The phone tab bar (below `md`): a floating capsule off the bottom edge (iOS 26's tab bar), up to five places in reach
 * of the thumb, the current one on a pill. While mounted it marks body[data-bottom-nav], which keeps the page's last
 * row, toasts and fixed bars above it (globals.css).
 */
export function BottomNav({ items, label, pathname, inline = false }: BottomNavProps) {
  useEffect(() => {
    if (inline) return;
    document.body.dataset.bottomNav = "";
    return () => {
      delete document.body.dataset.bottomNav;
    };
  }, [inline]);

  return (
    <nav
      aria-label={label}
      className={cn(
        "rounded-full border border-line bg-surface/90 font-learn shadow-lg backdrop-blur-xl",
        inline ? "relative mx-2 mb-2" : "fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-nav md:hidden",
      )}
    >
      <ul className="m-0 grid h-16 list-none auto-cols-fr grid-flow-col p-1.5">
        {items.slice(0, 5).map((it) => {
          const tone = it.tone === "ai" ? "text-ai" : undefined;
          if (!it.to) {
            return (
              <li key={it.key}>
                <button type="button" onClick={it.onClick} className={cn(item, "w-full text-fg-subtle", tone)}>
                  <Inner it={it} current={false} />
                </button>
              </li>
            );
          }
          return (
            <li key={it.key}>
              <NavLink to={it.to} end={it.end} viewTransition className={({ isActive }) => cn(item, isActive || it.alsoAt?.includes(pathname) ? "bg-brand-subtle text-brand" : "text-fg-subtle hover:text-fg", tone)}>
                {({ isActive }) => <Inner it={it} current={isActive || Boolean(it.alsoAt?.includes(pathname))} />}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
