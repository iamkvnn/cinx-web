import { keyLabel } from "../lib/key-label";
import type { ReactNode } from "react";
import { UserRound } from "lucide-react";
import type { InboxKind } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { initials } from "../lib/studio-format";
import { KIND_META } from "../lib/kinds";

/** The coloured icon tile of a kind of work (queue cards, tool header, log rows, overview queue). */
export function KindTile({ kind, size = 36, className }: { kind: InboxKind; size?: 30 | 36 | 38; className?: string }) {
  const meta = KIND_META[kind];
  const Icon = meta.icon;
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center",
        size === 30 ? "size-[30px] rounded-lg [&_svg]:size-[15px]" : size === 36 ? "size-9 rounded-[10px] [&_svg]:size-[18px]" : "size-[38px] rounded-[11px] [&_svg]:size-[18px]",
        meta.tile,
        className,
      )}
    >
      <Icon />
    </span>
  );
}

/** A learner's avatar, their initials when there is no picture, or a person icon when there is no name either. */
export function Avatar({ src, name, size = 32, className }: { src?: string | null; name: string; size?: number; className?: string }) {
  const style = { width: size, height: size };
  if (src) return <img src={src} alt="" style={style} className={cn("shrink-0 rounded-full object-cover ring-1 ring-line", className)} />;
  return (
    <span aria-hidden style={style} className={cn("grid shrink-0 place-items-center rounded-full bg-soft text-[11px] font-extrabold text-fg-muted", className)}>
      {name.trim() ? initials(name) : <UserRound className="size-[55%]" />}
    </span>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn("inline-grid h-5 min-w-5 place-items-center rounded-[5px] bg-surface px-[5px] font-learn text-[11px] font-bold text-fg-subtle shadow-[inset_0_0_0_1px_var(--color-line)]", className)}>
      {typeof children === "string" ? keyLabel(children) : children}
    </kbd>
  );
}

/** A thin progress bar (done / total). */
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <span aria-hidden className={cn("block h-1.5 overflow-hidden rounded-full bg-soft", className)}>
      <span className="block h-full origin-left rounded-full bg-ok transition-transform motion-reduce:transition-none" style={{ transform: `scaleX(${Math.min(1, Math.max(0, value))})` }} />
    </span>
  );
}
