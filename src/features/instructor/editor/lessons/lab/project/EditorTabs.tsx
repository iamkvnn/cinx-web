import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import type { LabDraftFile } from "@/shared/types/lab-project";
import { IconButton } from "../../../ui/Tip";
import { baseOf } from "./model";
import { RoleIcon } from "./Roles";

/**
 * The open files as one fixed-height strip: names never move, there is no vertical bar, a horizontal overflow
 * scrolls (wheel, or the ⌄ menu listing every tab) with its edges faded, and the active tab is kept in view.
 */
export function EditorTabs({ files, tabs, active, onActive, onClose }: { files: LabDraftFile[]; tabs: string[]; active: string | null; onActive: (path: string) => void; onClose: (path: string) => void }) {
  const { t } = useTranslation("studio");
  const strip = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });

  const measure = () => {
    const el = strip.current;
    if (el) setEdge({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
  };
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tabs.length]);
  // a tab comes into view by hand: scrollIntoView would also move the clipped dialog
  const keep = (tab: HTMLElement | null | undefined) => {
    const el = strip.current;
    if (!el || !tab) return;
    if (tab.offsetLeft < el.scrollLeft + 12) el.scrollLeft = tab.offsetLeft - 12;
    else if (tab.offsetLeft + tab.offsetWidth > el.scrollLeft + el.clientWidth - 12) el.scrollLeft = tab.offsetLeft + tab.offsetWidth - el.clientWidth + 12;
    measure();
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `keep` only reads the strip's ref and re-measures
  useEffect(() => keep(strip.current?.querySelector<HTMLElement>("[aria-selected=true]")?.parentElement), [active, tabs.length]);

  const overflow = edge.left || edge.right;
  return (
    <div className="relative flex h-10 shrink-0 items-stretch border-b border-line bg-canvas">
      <div
        ref={strip}
        role="tablist"
        aria-label={t("editor.labProject.editor.tabs")}
        onScroll={measure}
        onFocus={(e) => keep((e.target as HTMLElement).closest<HTMLElement>("[role=tablist] > span"))}
        onWheel={(e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && strip.current) strip.current.scrollLeft += e.deltaY; }}
        className="project-tabs flex min-w-0 flex-1 items-stretch overflow-x-auto"
      >
        {tabs.map((path) => {
          const f = files.find((x) => x.path === path);
          if (!f) return null;
          const on = path === active;
          return (
            <span key={path} className={cn("relative flex shrink-0 items-center border-b-2 pl-3 pr-1 text-sm", on ? "border-brand bg-surface text-fg" : "border-transparent text-fg-muted hover:bg-soft hover:text-fg")}>
              <button type="button" role="tab" aria-selected={on} title={path} onClick={() => onActive(path)} className="flex h-9 items-center gap-1.5 rounded-sm pr-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40">
                <RoleIcon role={f.role} />
                <span className="font-code text-xs">{baseOf(path)}</span>
              </button>
              {tabs.length > 1 ? (
                <button type="button" aria-label={t("editor.labProject.editor.closeTab", { name: baseOf(path) })} onClick={() => onClose(path)} className="grid size-6 place-items-center rounded-sm text-fg-subtle hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5"><X aria-hidden /></button>
              ) : <span className="w-2" />}
            </span>
          );
        })}
      </div>
      {edge.left ? <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-canvas to-transparent" /> : null}
      {edge.right ? <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 w-8 bg-gradient-to-l from-canvas to-transparent", overflow ? "right-10" : "right-0")} /> : null}
      {overflow ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton label={t("editor.labProject.editor.allTabs", { count: tabs.length })} icon={ChevronDown} className="m-1 shrink-0" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={4} className="z-float max-h-72 w-64 overflow-y-auto scrollbar-thin">
            {tabs.map((path) => (
              <DropdownMenuItem key={path} onSelect={() => onActive(path)} className="font-code text-xs">
                <RoleIcon role={files.find((f) => f.path === path)?.role ?? "EDITABLE"} />
                <span className="min-w-0 flex-1 truncate">{path}</span>
                {path === active ? <Check aria-hidden className="text-brand" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}
