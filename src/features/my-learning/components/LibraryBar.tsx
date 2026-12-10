import { Award, LayoutGrid, List, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Select, SelectItem } from "@/shared/ui/Field";
import type { LibraryTab } from "../lib/my-learning-data";

interface LibraryBarProps {
  tab: LibraryTab;
  onTab: (tab: LibraryTab) => void;
  counts: Record<LibraryTab, number>;
  query: string;
  onQuery: (query: string) => void;
  sort: string;
  sorts: { value: string; label: string }[];
  onSort: (sort: string) => void;
  /** omitted on the certificates tab */
  view?: "grid" | "list";
  onView?: (view: "grid" | "list") => void;
}

const TABS: LibraryTab[] = ["all", "doing", "new", "done", "certificates"];

/** The library's one row of controls: status segments, title search, sort and the cards ⇄ list toggle. */
export function LibraryBar({ tab, onTab, counts, query, onQuery, sort, sorts, onSort, view, onView }: LibraryBarProps) {
  const { t } = useTranslation("myLearning");
  const certificates = tab === "certificates";
  return (
    <div className="mb-4 mt-[34px] flex flex-wrap items-center gap-3">
      <h2 className="m-0 mr-auto text-[22px] font-extrabold leading-tight text-fg">{certificates ? t("library.titleCertificates") : t("library.title")}</h2>
      <div className="flex max-w-full gap-1 overflow-x-auto rounded-[14px] bg-surface p-1 shadow-[0_0_0_1px_var(--color-line)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-sm:[mask-image:linear-gradient(90deg,#000_85%,transparent)]">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => onTab(key)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-[7px] rounded-[10px] px-3.5 text-[13.5px] font-bold",
              tab === key ? "bg-ink text-white" : "text-fg-muted hover:text-fg",
            )}
          >
            {key === "certificates" ? <Award aria-hidden className="size-4" /> : null}
            {t(`library.tabs.${key}`)}
            <em className={cn("h-5 min-w-5 rounded-full px-1.5 text-center text-[11px] font-extrabold not-italic leading-5", tab === key ? "bg-white/15 text-white" : "bg-soft text-fg-muted")}>{counts[key]}</em>
          </button>
        ))}
      </div>
      <label className="flex h-11 min-w-[220px] items-center gap-2 rounded-[14px] bg-surface px-3.5 shadow-[0_0_0_1px_var(--color-line)] focus-within:shadow-[0_0_0_2px_var(--color-brand)] max-sm:w-full">
        <Search aria-hidden className="size-[17px] shrink-0 text-fg-subtle" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder={certificates ? t("library.searchCertificates") : t("library.search")}
          aria-label={certificates ? t("library.searchCertificates") : t("library.search")}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm font-semibold text-fg outline-none focus:ring-0 placeholder:font-medium placeholder:text-fg-subtle [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button type="button" aria-label={t("library.clear")} onClick={() => onQuery("")} className="grid size-6 place-items-center rounded-lg bg-soft text-fg-muted hover:text-fg">
            <X aria-hidden className="size-[13px]" />
          </button>
        ) : null}
      </label>
      <div className="inline-flex h-11 items-center rounded-[14px] bg-surface shadow-[0_0_0_1px_var(--color-line)]">
        <Select value={sort} onValueChange={onSort} aria-label={t("library.sortLabel")} className="h-full w-auto rounded-xl bg-transparent pl-3.5 pr-3 text-sm font-bold shadow-none">
          {sorts.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
        </Select>
      </div>
      {view && onView ? (
        <span role="group" aria-label={t("library.view")} className="inline-flex gap-0.5 rounded-[14px] bg-surface p-1 shadow-[0_0_0_1px_var(--color-line)]">
          {(["grid", "list"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              aria-label={key === "grid" ? t("library.grid") : t("library.list")}
              onClick={() => onView(key)}
              className={cn("grid size-9 place-items-center rounded-[10px]", view === key ? "bg-ink text-white" : "text-fg-muted hover:text-fg")}
            >
              {key === "grid" ? <LayoutGrid aria-hidden className="size-[17px]" /> : <List aria-hidden className="size-[17px]" />}
            </button>
          ))}
        </span>
      ) : null}
    </div>
  );
}
