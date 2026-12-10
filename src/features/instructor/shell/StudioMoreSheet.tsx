import { Link } from "react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Sheet, SheetContent } from "@/shared/ui/Dialog";
import { cn } from "@/shared/lib/utils";

export interface MorePlace {
  key: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
}

/** The phone tab bar's "Thêm": Studio places that do not fit its five slots. */
export function StudioMoreSheet({ open, onOpenChange, places, pathname }: { open: boolean; onOpenChange: (open: boolean) => void; places: MorePlace[]; pathname: string }) {
  const { t } = useTranslation("studio");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent title={t("nav.more")} className="gap-2">
        <ul className="m-0 grid list-none gap-1 p-0">
          {places.map(({ key, href, icon: Icon, badge }) => {
            const current = pathname.startsWith(href);
            return (
              <li key={key}>
                <Link
                  to={href}
                  onClick={() => onOpenChange(false)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex min-h-14 items-center gap-3 rounded-lg px-3 text-fg hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
                    current && "bg-brand-subtle",
                  )}
                >
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-md bg-soft", current ? "text-brand" : "text-fg-muted")}>
                    <Icon aria-hidden className="size-4.5" />
                  </span>
                  <span className="grid min-w-0 flex-1">
                    <b className="truncate text-sm font-bold">{t(`nav.${key}`)}</b>
                    <small className="truncate text-xs text-fg-muted">{t(`nav.moreHint.${key}`)}</small>
                  </span>
                  {badge ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs font-bold tabular-nums text-on-brand">{badge > 99 ? "99+" : badge}</span> : null}
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-subtle" />
                </Link>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
