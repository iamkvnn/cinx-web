import { useState, type Ref } from "react";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Kbd } from "../ui/Kbd";
import type { TreeFilterKind } from "./tree-model";

interface TreeFilterProps {
  query: string;
  onQuery: (value: string) => void;
  kind: TreeFilterKind;
  onKind: (kind: TreeFilterKind) => void;
  counts: { all: number; missing: number; flagged: number };
  searchRef: Ref<HTMLInputElement>;
  /** Enter on a non-empty query opens the first match */
  onEnter: () => void;
}

const KINDS: TreeFilterKind[] = ["all", "missing", "flagged"];

/** The tree's filter box (focus with "/") and the chips Tất cả · Thiếu nội dung · Có góp ý. */
export function TreeFilter({ query, onQuery, kind, onKind, counts, searchRef, onEnter }: TreeFilterProps) {
  const { t } = useTranslation("studio");
  const [focused, setFocused] = useState(false);
  const filtering = focused || query !== "" || kind !== "all";

  return (
    <div className="mb-2.5">
      <label className="mx-1 mb-2 mt-1 flex h-[34px] items-center gap-2 rounded-[9px] bg-soft px-2.5 text-[13px] text-fg-subtle focus-within:shadow-[inset_0_0_0_1.5px_var(--color-brand)]">
        <Search aria-hidden className="size-3.5 shrink-0" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              onQuery("");
              e.currentTarget.blur();
            }
            if (e.key === "Enter" && query.trim()) onEnter();
          }}
          placeholder={filtering ? t("editor.filter.placeholderActive") : t("editor.filter.placeholder")}
          aria-label={t("editor.filter.placeholder")}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] font-medium text-fg placeholder:text-fg-subtle focus:ring-0"
        />
        <Kbd className="shrink-0 max-sm:hidden">{focused || query ? "/" : "/ · ⌘K"}</Kbd>
      </label>
      <div role="group" aria-label={t("editor.filter.label")} className="mx-1 flex gap-1 overflow-x-auto [scrollbar-width:none]">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => onKind(k)}
            className={cn(
              "inline-flex h-[26px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-semibold",
              kind === k ? "bg-ink text-white" : "bg-surface text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-fg",
            )}
          >
            {t(`editor.filter.${k}`)}
            <b className={cn("font-bold tabular-nums", kind === k ? "text-pop" : "text-fg-muted")}>{counts[k]}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
