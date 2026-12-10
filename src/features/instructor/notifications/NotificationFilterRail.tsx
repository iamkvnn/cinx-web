import { Bell, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { NotificationCounts } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { integer } from "../lib/studio-format";
import { NOTIF_TYPES, otherTypes, TYPE_META, type NotifFilter } from "./notification-data";

interface NotificationFilterRailProps {
  filter: NotifFilter;
  type?: string;
  /** undefined while loading or failed: the numbers are left out, the filters still work */
  counts?: NotificationCounts | null;
  onChange: (next: { filter: NotifFilter; type?: string }) => void;
}

const item = "flex h-[38px] w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-sm font-bold text-fg-muted hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 [&_svg]:size-4 [&_svg]:text-fg-subtle";
const current = "bg-surface text-fg shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] [&_svg]:text-brand";

/** The left column: all or unread, then one of the instructor's types and any other type present; each with its count. Picking a type keeps the all / unread choice. */
export function NotificationFilterRail({ filter, type, counts, onChange }: NotificationFilterRailProps) {
  const { t, i18n } = useTranslation("studio");
  const n = (value?: number) => (counts && value !== undefined ? <em className="ml-auto text-[12.5px] font-bold not-italic tabular-nums text-fg-muted">{integer(value, i18n.language)}</em> : null);
  const heading = "mb-1.5 mt-3.5 px-3 text-xs font-extrabold tracking-[.06em] text-fg-subtle first:mt-0";

  return (
    <nav aria-label={t("notifPage.rail.label")} className="sticky top-4 grid gap-0.5 self-start max-lg:static">
      <h2 className={heading}>{t("notifPage.rail.mailbox")}</h2>
      <button type="button" aria-current={filter === "all" && !type ? "page" : undefined} onClick={() => onChange({ filter: "all", type: undefined })} className={cn(item, filter === "all" && !type && current)}>
        <Bell aria-hidden />{t("notifPage.rail.all")}{n(counts?.total)}
      </button>
      <button type="button" aria-current={filter === "unread" ? "page" : undefined} onClick={() => onChange({ filter: "unread" })} className={cn(item, filter === "unread" && current)}>
        <Mail aria-hidden />{t("notifPage.rail.unread")}{n(counts?.unread)}
      </button>
      <h2 className={heading}>{t("notifPage.rail.byType")}</h2>
      {NOTIF_TYPES.map((value) => {
        const Icon = TYPE_META[value].icon;
        const active = type === value;
        return (
          <button key={value} type="button" aria-current={active ? "page" : undefined} onClick={() => onChange({ filter, type: active ? undefined : value })} className={cn(item, active && current)}>
            <Icon aria-hidden />{t(`notifPage.${TYPE_META[value].label}`)}{n(counts?.byType[value] ?? 0)}
          </button>
        );
      })}
      {otherTypes(counts).map((value) => {
        const active = type === value;
        return (
          <button key={value} type="button" aria-current={active ? "page" : undefined} onClick={() => onChange({ filter, type: active ? undefined : value })} className={cn(item, active && current)}>
            <Bell aria-hidden />{t(`notifPage.type.${value}`, { defaultValue: t("notifPage.type.OTHER") })}{n(counts?.byType[value] ?? 0)}
          </button>
        );
      })}
    </nav>
  );
}
