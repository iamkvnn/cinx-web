import { cn } from "@/shared/lib/utils";

// Button and control looks of the studio (the learner tokens, preview/_partials/studio2.html .btn, .ctl).

const BUTTON = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  ok: "bg-ok-strong text-white hover:bg-[#166534]",
  ghost: "bg-surface text-fg ring-1 ring-inset ring-line-strong hover:bg-soft",
  soft: "bg-brand-subtle text-brand hover:bg-[#dcdaf8]",
  bad: "bg-bad-subtle text-bad-strong hover:bg-[#fde2e2]",
  badSolid: "bg-bad-strong text-white hover:bg-[#991b1b]",
  plain: "text-fg-muted hover:bg-soft hover:text-fg",
} as const;

export type ButtonVariant = keyof typeof BUTTON;

export function btn(variant: ButtonVariant = "ghost", size: "md" | "sm" = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-[7px] whitespace-nowrap rounded-ctl font-learn font-semibold transition-colors",
    "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-55",
    size === "md" ? "h-[38px] px-3.5 text-[13px] [&_svg]:size-[15px]" : "h-8 px-2.5 text-xs [&_svg]:size-[14px]",
    BUTTON[variant],
    className,
  );
}

/** Hairline control (period, date, course filter, CSV) of Tổng quan. */
export const ctl =
  "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-[10px] bg-surface px-3 text-[12.5px] font-bold text-fg shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-soft [&_svg]:size-[15px] [&_svg]:text-fg-muted";

/** A white panel with a hairline. */
export const panel = "rounded-xl bg-surface shadow-[0_0_0_1px_var(--color-line)]";

/** Textarea / input frame of the tools. */
export const field =
  "min-h-9 w-full rounded-[10px] border-0 bg-surface px-3 py-2.5 text-[13px] font-medium leading-relaxed text-fg shadow-[inset_0_0_0_1.5px_var(--color-line)] placeholder:text-fg-subtle focus:shadow-[inset_0_0_0_1.5px_var(--color-brand)] focus:ring-0";

/** Small chip button (templates, preset reasons, kind filters). */
export function chip(pressed = false, className?: string) {
  return cn(
    "inline-flex h-7 items-center gap-[5px] whitespace-nowrap rounded-lg px-2.5 text-xs font-bold transition-colors [&_svg]:size-[13px]",
    pressed ? "bg-ink text-white" : "bg-surface text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-fg",
    className,
  );
}

/** Uppercase section label. */
export const label = "text-[11px] font-extrabold uppercase tracking-[.08em] text-fg-subtle";

/** A <label> around a 16px checkbox: a 24px hit area (WCAG 2.5.8) that takes no more layout room than the box. */
export const checkHit = "-m-1 inline-grid shrink-0 cursor-pointer place-items-center p-1 align-middle";
