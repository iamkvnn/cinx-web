import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Select, SelectItem } from "@/shared/ui/Field";

interface ListFooterProps {
  sizes: readonly number[];
  size: number;
  page: number;
  pages: number;
  from: number;
  to: number;
  total: number;
  onSize: (size: number) => void;
  onPage: (page: number) => void;
}

/** The list pager of the studio tables: rows per page, "from–to / total", previous and next. The words are `studio:courses.pager.*`. */
export function ListFooter({ sizes, size, page, pages, from, to, total, onSize, onPage }: ListFooterProps) {
  const { t } = useTranslation("studio");
  const arrow = "grid size-8 place-items-center rounded-lg hover:bg-soft disabled:text-line-strong disabled:hover:bg-transparent [&_svg]:size-4";
  return (
    <div className="flex h-[52px] items-center justify-end gap-6 text-[12.5px] font-medium text-fg-muted tabular-nums">
      <Select
        size="sm"
        value={String(size)}
        onValueChange={(v) => onSize(Number(v))}
        aria-label={t("courses.pager.sizeLabel")}
        className="h-6 w-auto gap-1 rounded-sm bg-transparent p-0 text-xs font-medium text-fg-muted shadow-none"
      >
        {sizes.map((n) => <SelectItem key={n} value={String(n)}>{t("courses.pager.size", { n })}</SelectItem>)}
      </Select>
      <span>{t("courses.pager.range", { from, to, total })}</span>
      <span className="flex gap-1">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={t("courses.pager.prev")} className={arrow}>
          <ChevronLeft aria-hidden />
        </button>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={t("courses.pager.next")} className={arrow}>
          <ChevronRight aria-hidden />
        </button>
      </span>
    </div>
  );
}
