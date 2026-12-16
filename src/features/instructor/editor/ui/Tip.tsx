import { forwardRef, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from "react";
import { Info, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Tooltip } from "@/shared/ui/Tooltip";
import { keyLabel } from "../../lib/key-label";

/** A tooltip with an optional shortcut, for the editor's controls. */
export function Tip({ label, keys, side, children }: { label: ReactNode; keys?: string; side?: "top" | "right" | "bottom" | "left"; children: ReactElement }) {
  return (
    <Tooltip side={side} content={keys ? <span className="inline-flex items-center gap-2">{label}<kbd className="rounded-sm bg-white/15 px-1 font-sans text-xs font-semibold">{keyLabel(keys)}</kbd></span> : label}>
      {children}
    </Tooltip>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: LucideIcon;
  keys?: string;
  tone?: "default" | "bad" | "brand";
  side?: "top" | "right" | "bottom" | "left";
}

const TONE = {
  default: "hover:bg-soft hover:text-fg",
  bad: "hover:bg-bad-subtle hover:text-bad-strong",
  brand: "hover:bg-brand-subtle hover:text-brand",
};

/** A 32px icon-only button: its name is the tooltip and the accessible label. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({ label, icon: Icon, keys, tone = "default", side, className, ...rest }, ref) {
  return (
    <Tip label={label} keys={keys} side={side}>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        {...rest}
        className={cn("grid size-8 shrink-0 place-items-center rounded-sm text-fg-muted transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4", TONE[tone], className)}
      >
        <Icon aria-hidden />
      </button>
    </Tip>
  );
});

/** A small ⓘ beside a label that explains a setting on hover or focus. */
export function InfoTip({ text, label }: { text: ReactNode; label: string }) {
  return (
    <Tip label={<span className="block max-w-64 font-normal leading-snug">{text}</span>}>
      <button type="button" aria-label={label} className="-m-1 inline-grid size-6 place-items-center rounded-sm align-middle text-fg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5">
        <Info aria-hidden />
      </button>
    </Tip>
  );
}
