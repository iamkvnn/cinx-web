import { useEffect, useRef, useState } from "react";
import { Check, Ellipsis, Mail, MailOpen, Search, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { btn, checkHit } from "../ui/classes";

interface NotificationToolbarProps {
  /** ticked rows on this page and how many of them are unread */
  selectedCount: number;
  unreadSelected: number;
  /** rows on this page; the select-all box is mixed when only some are ticked */
  rowCount: number;
  onToggleAll: (on: boolean) => void;
  onMarkSelectedRead: () => void;
  onDeleteSelected: () => void;
  /** the search text committed to the URL */
  query: string;
  onSearch: (query: string) => void;
  unreadTotal: number;
  onReadAll: () => void;
  onMarkAllUnread: () => void;
  disabled?: boolean;
}

const bulk = "disabled:cursor-not-allowed disabled:opacity-45";

/** Select-all and the bulk actions on the left, the search and "Đọc tất cả" on the right. The search commits 300 ms after typing, on Enter, and clears on Esc. */
export function NotificationToolbar({
  selectedCount,
  unreadSelected,
  rowCount,
  onToggleAll,
  onMarkSelectedRead,
  onDeleteSelected,
  query,
  onSearch,
  unreadTotal,
  onReadAll,
  onMarkAllUnread,
  disabled = false,
}: NotificationToolbarProps) {
  const { t } = useTranslation("studio");
  const [text, setText] = useState(query);
  const box = useRef<HTMLInputElement>(null);
  const committed = useRef(query);
  const latestSearch = useRef(onSearch);
  const all = rowCount > 0 && selectedCount === rowCount;
  const mixed = selectedCount > 0 && !all;

  useEffect(() => {
    latestSearch.current = onSearch;
  });
  useEffect(() => {
    if (box.current) box.current.indeterminate = mixed;
  }, [mixed]);

  const commit = (value: string) => {
    committed.current = value;
    latestSearch.current(value);
  };
  // the URL is the source when it changed by something other than this box (back, forward, a cleared filter)
  useEffect(() => {
    if (query !== committed.current) {
      committed.current = query;
      setText(query);
    }
  }, [query]);
  useEffect(() => {
    if (text.trim() === committed.current) return;
    const id = window.setTimeout(() => commit(text.trim()), 300);
    return () => window.clearTimeout(id);
  }, [text]);

  return (
    <div className="flex h-14 items-center gap-2.5 border-b border-line px-4 max-md:h-auto max-md:min-h-14 max-md:flex-wrap max-md:py-2">
      <label className={checkHit}><input ref={box} type="checkbox" checked={all} disabled={disabled || rowCount === 0} onChange={(e) => onToggleAll(e.target.checked)} aria-label={t("notifPage.selectAll")} className="size-4 accent-brand" /></label>
      {selectedCount > 0 ? <span role="status" className="text-[13px] font-bold tabular-nums">{t("notifPage.selected", { n: selectedCount })}</span> : null}
      <button type="button" disabled={disabled || unreadSelected === 0} onClick={onMarkSelectedRead} className={`${btn("plain", "sm")} ${bulk}`}>
        <MailOpen aria-hidden />{t("notifPage.markRead")}
      </button>
      <button type="button" disabled={disabled || selectedCount === 0} onClick={onDeleteSelected} className={`${btn("plain", "sm")} ${bulk} enabled:text-bad-strong`}>
        <Trash2 aria-hidden />{t("notifPage.delete")}
      </button>
      <label className="ml-auto flex h-9 w-[300px] items-center gap-2 rounded-[10px] bg-soft px-3 text-[13px] text-fg-muted focus-within:bg-surface focus-within:shadow-[inset_0_0_0_1.5px_var(--color-brand)] max-md:order-last max-md:ml-0 max-md:w-full [&_svg]:size-[15px] [&_svg]:shrink-0">
        <Search aria-hidden />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(text.trim());
            if (e.key === "Escape") {
              setText("");
              commit("");
            }
          }}
          placeholder={t("notifPage.searchPlaceholder")}
          aria-label={t("notifPage.searchLabel")}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] font-medium text-fg placeholder:text-fg-muted focus:outline-none focus:ring-0"
        />
        {text ? (
          <button type="button" onClick={() => { setText(""); commit(""); }} aria-label={t("notifPage.clearSearch")} className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-line-strong/60"><X aria-hidden /></button>
        ) : null}
      </label>
      <button type="button" disabled={disabled || unreadTotal === 0} onClick={onReadAll} className={`${btn("ghost", "sm")} ${bulk} max-md:ml-auto`}>
        <Check aria-hidden />{t("notifPage.readAll")}
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={t("notifPage.more")} title={t("notifPage.more")} className="grid size-8 min-w-8 shrink-0 place-items-center rounded-[9px] text-fg-muted hover:bg-soft hover:text-fg [&_svg]:size-[17px]">
          <Ellipsis aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[260px] rounded-[14px] border-line p-1.5 font-learn">
          <DropdownMenuItem onSelect={onMarkAllUnread} className="h-10 gap-2.5 rounded-[9px] px-2.5 py-0 text-[13.5px] font-semibold text-fg focus:bg-soft [&_svg]:size-4 [&_svg]:text-fg-muted">
            <Mail aria-hidden />{t("notifPage.markAllUnread")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
