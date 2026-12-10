import type { CSSProperties } from "react";
import { cn } from "@/shared/lib/utils";

/** Shimmering placeholder (static under reduced motion). Size it with className; `style` places it absolutely. */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={cn("skeleton block rounded-sm", className)} style={style} />;
}

/** Placeholder with the shape of a CourseCard. */
export function CourseCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg bg-surface shadow-xs">
      <Skeleton className="aspect-video rounded-none" />
      <div className="flex flex-col gap-2.5 p-3.5">
        <Skeleton className="h-2.5 w-2/5" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-3 w-3/5" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </div>
  );
}
