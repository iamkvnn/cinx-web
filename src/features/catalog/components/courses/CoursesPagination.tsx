import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

type CoursesPaginationProps = {
  currentPage: number;
  totalPages: number;
  /** The catalog URL for a page. */
  href: (page: number) => string;
};

export function CoursesPagination({ currentPage, totalPages, href }: CoursesPaginationProps) {
  const { t } = useTranslation("catalog");
  if (totalPages <= 1) return null;
  const start = totalPages <= 5 ? 1 : Math.min(Math.max(currentPage - 2, 1), totalPages - 4);
  const pages = Array.from({ length: Math.min(totalPages, 5) }, (_, i) => start + i);
  const base = "grid h-10 min-w-10 place-items-center rounded-xl px-3 text-sm font-bold";

  return (
    <nav aria-label={t("pagination.label")} className="mt-[26px] flex justify-center gap-1.5">
      <Link
        to={href(Math.max(1, currentPage - 1))}
        aria-label={t("pagination.prev")}
        aria-disabled={currentPage <= 1}
        className={cn(base, "bg-canvas text-fg-muted hover:text-fg", currentPage <= 1 && "pointer-events-none opacity-40")}
      >
        <ChevronLeft aria-hidden className="size-4" />
      </Link>
      {pages.map((page) => (
        <Link
          key={page}
          to={href(page)}
          aria-current={page === currentPage ? "page" : undefined}
          className={cn(base, page === currentPage ? "bg-brand text-on-brand shadow-[0_3px_0_var(--color-brand-depth)]" : "bg-canvas text-fg-muted hover:text-fg")}
        >
          {page}
        </Link>
      ))}
      <Link
        to={href(Math.min(totalPages, currentPage + 1))}
        aria-label={t("pagination.next")}
        aria-disabled={currentPage >= totalPages}
        className={cn(base, "bg-canvas text-fg-muted hover:text-fg", currentPage >= totalPages && "pointer-events-none opacity-40")}
      >
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    </nav>
  );
}
