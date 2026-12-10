import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Button } from "./Button";

interface PaginationProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  className?: string;
}

/** 1 … 4 5 6 … 12: the first, the last, and the pages next to the current one. */
function pagesAround(page: number, count: number): (number | "gap")[] {
  const keep = new Set([1, count, page - 1, page, page + 1].filter((p) => p >= 1 && p <= count));
  const sorted = [...keep].sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? ["gap" as const, p] : [p]));
}

/** Numbered pages for lists that are browsed (catalog, studio tables); a feed uses `LoadMore` instead. */
export function Pagination({ page, pageCount, onPageChange, className }: PaginationProps) {
  const { t } = useTranslation("common");
  if (pageCount <= 1) return null;
  return (
    <nav aria-label={t("pagination.label")} className={cn("flex items-center gap-1", className)}>
      <Button variant="ghost" size="iconSm" aria-label={t("pagination.previous")} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft aria-hidden />
      </Button>
      {/* a phone shows "5/12" between the arrows; the numbers need about 330px */}
      <span className="px-2 text-sm font-semibold tabular-nums text-fg-muted sm:hidden">{page}/{pageCount}</span>
      {pagesAround(page, pageCount).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} aria-hidden className="w-6 text-center text-sm text-fg-subtle max-sm:hidden">…</span>
        ) : (
          <Button
            key={p}
            variant={p === page ? "soft" : "ghost"}
            size="iconSm"
            aria-label={t("pagination.page", { page: p })}
            aria-current={p === page ? "page" : undefined}
            onClick={() => onPageChange(p)}
            className="tabular-nums max-sm:hidden"
          >
            {p}
          </Button>
        ),
      )}
      <Button variant="ghost" size="iconSm" aria-label={t("pagination.next")} disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}

interface LoadMoreProps {
  onClick: () => void;
  loading?: boolean;
  /** Nothing left to load: the button gives way to a quiet line. */
  done?: boolean;
  className?: string;
}

/** "Xem thêm" at the end of a feed (notifications, Q&A, reviews). */
export function LoadMore({ onClick, loading, done, className }: LoadMoreProps) {
  const { t } = useTranslation("common");
  return (
    <div className={cn("flex justify-center py-2", className)}>
      {done ? (
        <p className="m-0 text-sm text-fg-subtle">{t("pagination.end")}</p>
      ) : (
        <Button variant="secondary" loading={loading} onClick={onClick}>{t("pagination.more")}</Button>
      )}
    </div>
  );
}
