import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { FileIcon } from "./FileIcon";
import { baseName, type ProjectFile } from "./model";

interface FileTabsProps {
  tabs: string[];
  active: string;
  entryOf: (path: string) => ProjectFile | undefined;
  changed: Set<string>;
  blamed: string[];
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
}

/**
 * The open files as tabs on one fixed-height strip. When they do not fit it scrolls sideways with no scrollbar (the
 * wheel works, the active tab is brought into view), fades its edges and offers "⌄" with every open file.
 */
export function FileTabs({ tabs, active, entryOf, changed, blamed, onSelect, onClose }: FileTabsProps) {
  const { t } = useTranslation("player");
  const scroller = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setEdge({ left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // the wheel turns sideways here: a mouse has no horizontal axis, and a scrollbar is not shown
    const wheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener("wheel", wheel); };
  }, [measure, tabs.length]);

  // a tab is kept whole inside the strip, with room for the fades
  const reveal = useCallback((path: string) => {
    const el = scroller.current;
    const tab = el?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(path)}"]`);
    if (!el || !tab) return;
    const pad = 32;
    if (tab.offsetLeft - pad < el.scrollLeft) el.scrollLeft = Math.max(0, tab.offsetLeft - pad);
    else if (tab.offsetLeft + tab.offsetWidth + pad > el.scrollLeft + el.clientWidth) el.scrollLeft = tab.offsetLeft + tab.offsetWidth + pad - el.clientWidth;
    measure();
  }, [measure]);
  useEffect(() => reveal(active), [active, tabs.length, reveal]);

  return (
    <div className="relative flex h-10 shrink-0 items-stretch border-b border-line bg-canvas">
      <div
        ref={scroller}
        role="tablist"
        aria-label={t("lab.project.editor.openFiles")}
        onScroll={measure}
        className="flex min-w-0 flex-1 items-stretch gap-0.5 overflow-x-auto overflow-y-hidden px-2 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((path) => {
          const entry = entryOf(path);
          if (!entry) return null;
          const on = path === active;
          return (
            <div key={path} data-tab={path} className={cn("group relative flex h-9 shrink-0 items-center rounded-t-md transition-colors duration-fast ease-standard", on ? "bg-surface shadow-xs" : "hover:bg-soft/70")}>
              <button
                type="button"
                role="tab"
                aria-selected={on}
                title={path}
                onClick={() => onSelect(path)}
                onFocus={() => reveal(path)}
                className={cn("flex h-9 items-center gap-1.5 rounded-t-md pl-3 pr-1 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40", on ? "text-fg" : "text-fg-muted")}
              >
                <FileIcon file={entry} />
                <span className="max-w-40 truncate">{baseName(path)}</span>
                {blamed.includes(path) ? <span role="img" aria-label={t("lab.project.explorer.buildError")} className="size-2 shrink-0 rounded-full bg-bad" /> : null}
                {changed.has(path) && entry.role === "EDITABLE" && !entry.own && !blamed.includes(path) ? <span role="img" aria-label={t("lab.project.explorer.changed")} className="size-1.5 shrink-0 rounded-full bg-brand" /> : null}
              </button>
              {tabs.length > 1 ? (
                <button
                  type="button"
                  aria-label={t("lab.project.editor.close", { name: baseName(path) })}
                  onClick={() => onClose(path)}
                  className={cn("mr-1 grid size-6 shrink-0 place-items-center rounded-xs text-fg-subtle outline-none transition-opacity duration-fast hover:bg-soft hover:text-fg focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/40", on ? "opacity-100" : "opacity-0 group-hover:opacity-100")}
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              ) : <span className="w-2 shrink-0" />}
              {on ? <span aria-hidden className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand" /> : null}
            </div>
          );
        })}
      </div>
      <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 left-0 w-8 bg-linear-to-r from-canvas to-transparent transition-opacity duration-base", edge.left ? "opacity-100" : "opacity-0")} />
      <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 w-8 bg-linear-to-l from-canvas to-transparent transition-opacity duration-base", tabs.length > 1 ? "right-9" : "right-0", edge.right ? "opacity-100" : "opacity-0")} />
      {tabs.length > 1 ? (
        <DropdownMenu>
          <Tooltip content={t("lab.project.editor.allTabs", { count: tabs.length })}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="iconSm" aria-label={t("lab.project.editor.allTabs", { count: tabs.length })} className="mx-1 mt-1 shrink-0"><ChevronDown aria-hidden /></Button>
            </DropdownMenuTrigger>
          </Tooltip>
          <DropdownMenuContent align="end" sideOffset={4} className="max-h-72 min-w-56 overflow-y-auto scrollbar-thin">
            {tabs.map((path) => {
              const entry = entryOf(path);
              return entry ? (
                <DropdownMenuItem key={path} onSelect={() => onSelect(path)} className="py-1.5">
                  <FileIcon file={entry} />
                  <span className="min-w-0 flex-1 truncate font-code text-xs">{path}</span>
                  {path === active ? <Check aria-hidden className="text-brand" /> : null}
                </DropdownMenuItem>
              ) : null;
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}
