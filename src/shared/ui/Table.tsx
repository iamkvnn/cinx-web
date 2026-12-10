import * as React from "react";
import { cn } from "@/shared/lib/utils";

/**
 * A data table on a card. Wider than its frame it scrolls sideways inside the card, never the page; a screen
 * that needs cards on a phone renders them itself (diagnosis U7).
 */
export const Table = React.forwardRef<HTMLTableElement, React.TableHTMLAttributes<HTMLTableElement> & { frameClassName?: string }>(
  ({ className, frameClassName, ...props }, ref) => (
    <div className={cn("overflow-x-auto rounded-lg bg-surface shadow-sm", frameClassName)}>
      <table ref={ref} className={cn("w-full border-collapse text-base", className)} {...props} />
    </div>
  ),
);
Table.displayName = "Table";

export const TableCaption = (props: React.HTMLAttributes<HTMLTableCaptionElement>) => (
  <caption {...props} className={cn("px-4 pb-2 pt-4 text-left text-sm font-semibold text-fg", props.className)} />
);

export const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement> & { sticky?: boolean }>(
  ({ className, sticky, ...props }, ref) => <thead ref={ref} className={cn("border-b border-line", sticky && "sticky top-0 z-sticky bg-surface", className)} {...props} />,
);
TableHeader.displayName = "TableHeader";

export const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>((props, ref) => <tbody ref={ref} {...props} />);
TableBody.displayName = "TableBody";

export const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement> & { interactive?: boolean }>(
  ({ className, interactive, ...props }, ref) => (
    <tr ref={ref} className={cn("border-t border-line first:border-t-0", interactive && "cursor-pointer transition-colors duration-fast hover:bg-soft", className)} {...props} />
  ),
);
TableRow.displayName = "TableRow";

type CellProps = { numeric?: boolean };

export const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement> & CellProps>(
  ({ className, numeric, ...props }, ref) => (
    <th ref={ref} scope="col" className={cn("h-10 whitespace-nowrap px-4 text-left text-xs font-semibold text-fg-subtle", numeric && "text-right", className)} {...props} />
  ),
);
TableHead.displayName = "TableHead";

export const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement> & CellProps>(
  ({ className, numeric, ...props }, ref) => (
    <td ref={ref} className={cn("px-4 py-3 align-middle text-fg", numeric && "text-right tabular-nums", className)} {...props} />
  ),
);
TableCell.displayName = "TableCell";
