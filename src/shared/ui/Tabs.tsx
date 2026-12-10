import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { motion } from "motion/react";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";

/** Tabs with arrow-key navigation and the tab/tabpanel roles (Radix). `line` underlines, `pill` fills, `segmented` slides a raised thumb in a sunken track. */
export const Tabs = TabsPrimitive.Root;

type Look = "line" | "pill" | "segmented";
const LookContext = React.createContext<Look>("line");

const ACTIVE = '[data-state="active"],[aria-checked="true"]';

/** Follows the active child of `ref` (a tab or a radio) so one thumb can slide to it, whatever the labels' widths. */
function useThumb(ref: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const [box, setBox] = React.useState<{ x: number; w: number } | null>(null);
  React.useLayoutEffect(() => {
    const list = ref.current;
    if (!enabled || !list) return;
    const measure = () => {
      const el = list.querySelector<HTMLElement>(ACTIVE);
      setBox((prev) => {
        const next = el ? { x: el.offsetLeft, w: el.offsetWidth } : null;
        return prev && next && prev.x === next.x && prev.w === next.w ? prev : next;
      });
    };
    measure();
    const resize = new ResizeObserver(measure);
    const watch = () => {
      resize.disconnect();
      resize.observe(list);
      Array.from(list.children).forEach((child) => resize.observe(child));
    };
    watch();
    const mutate = new MutationObserver((records) => {
      if (records.some((r) => r.type === "childList")) watch();
      measure();
    });
    mutate.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state", "aria-checked"] });
    return () => {
      resize.disconnect();
      mutate.disconnect();
    };
  }, [ref, enabled]);
  return box;
}

/** The raised thumb behind the active segment. */
function Thumb({ box }: { box: { x: number; w: number } | null }) {
  const reduced = useReducedMotion();
  if (!box) return null;
  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={{ x: box.x, width: box.w }}
      transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 }}
      className="pointer-events-none absolute inset-y-1 left-0 rounded-sm bg-surface shadow-sm"
    />
  );
}

const trackClass = "relative inline-flex max-w-full items-center gap-0 overflow-x-auto rounded-md bg-soft p-1 [scrollbar-width:none]";

export const TabsList = React.forwardRef<React.ElementRef<typeof TabsPrimitive.List>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> & { look?: Look }>(
  ({ className, look = "line", children, ...props }, ref) => {
    const local = React.useRef<HTMLDivElement | null>(null);
    const box = useThumb(local, look === "segmented");
    const setRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        local.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [ref],
    );
    return (
      <LookContext.Provider value={look}>
        <TabsPrimitive.List
          ref={setRef}
          className={cn(
            look === "segmented" ? trackClass : "flex items-center overflow-x-auto",
            look === "line" && "gap-5 border-b border-line",
            look === "pill" && "gap-1 rounded-md bg-soft p-1",
            className,
          )}
          {...props}
        >
          {look === "segmented" ? <Thumb box={box} /> : null}
          {children}
        </TabsPrimitive.List>
      </LookContext.Provider>
    );
  },
);
TabsList.displayName = "TabsList";

const triggerBase =
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-fg-muted transition-colors duration-fast ease-standard hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";
const segmentClass = "relative h-8 rounded-sm px-3.5";

export const TabsTrigger = React.forwardRef<React.ElementRef<typeof TabsPrimitive.Trigger>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>>(
  ({ className, ...props }, ref) => {
    const look = React.useContext(LookContext);
    return (
      <TabsPrimitive.Trigger
        ref={ref}
        className={cn(
          triggerBase,
          look === "line" && "h-10 border-b-2 border-transparent data-[state=active]:border-brand data-[state=active]:text-fg",
          look === "pill" && "h-8 rounded-sm px-3 data-[state=active]:bg-surface data-[state=active]:text-fg data-[state=active]:shadow-xs",
          look === "segmented" && cn(segmentClass, "data-[state=active]:text-fg"),
          className,
        )}
        {...props}
      />
    );
  },
);
TabsTrigger.displayName = "TabsTrigger";

export const TabsContent = React.forwardRef<React.ElementRef<typeof TabsPrimitive.Content>, React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>>(
  ({ className, ...props }, ref) => <TabsPrimitive.Content ref={ref} className={cn("pt-4 focus-visible:outline-none", className)} {...props} />,
);
TabsContent.displayName = "TabsContent";

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  count?: number;
}

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  "aria-label": string;
  size?: "sm" | "md";
  className?: string;
}

/** A filter that is not a set of tabs: same sunken track and sliding thumb as `look="segmented"`, as a radiogroup with arrow keys. */
export function Segmented<T extends string>({ value, onChange, options, size = "md", className, ...rest }: SegmentedProps<T>) {
  const ref = React.useRef<HTMLDivElement>(null);
  const box = useThumb(ref, true);

  function onKeyDown(event: React.KeyboardEvent) {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const index = options.findIndex((o) => o.value === value);
    const next = options[(index + step + options.length) % options.length];
    onChange(next.value);
    window.requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  }

  return (
    <div ref={ref} role="radiogroup" tabIndex={-1} aria-label={rest["aria-label"]} onKeyDown={onKeyDown} className={cn(trackClass, className)}>
      <Thumb box={box} />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(triggerBase, segmentClass, size === "sm" && "h-7 px-3 text-xs", active && "text-fg")}
          >
            {option.label}
            {option.count !== undefined ? <span className="text-xs font-bold text-fg-subtle">{option.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
