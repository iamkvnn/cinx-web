import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronUp, ExternalLink, Lock, Maximize2, Minimize2, RotateCw } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";

interface PreviewShellProps {
  address?: string;
  onReload: () => void;
  /** Where the page can be opened on its own; absent when it cannot be. */
  onNewTab?: () => void;
  expanded: boolean;
  onExpand?: () => void;
  /** Before the address line: a port switcher when the machine serves several. */
  lead?: ReactNode;
  /** The console drawer over the foot of the page. */
  drawer?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A small browser around a page: reload, an address line, open in a new tab and "Mở rộng" (the Claude artifact panel's button). */
export function PreviewShell({ address = "localhost:5173", onReload, onNewTab, expanded, onExpand, drawer, lead, className, children }: PreviewShellProps) {
  const { t } = useTranslation("player");
  const [spin, setSpin] = useState(false);
  const reload = () => {
    onReload();
    setSpin(true);
    window.setTimeout(() => setSpin(false), 600);
  };
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex h-11 shrink-0 items-center gap-1.5 border-b border-line px-2">
        <Tooltip content={t("lab.project.preview.reload")}>
          <Button variant="ghost" size="iconSm" aria-label={t("lab.project.preview.reload")} onClick={reload}><RotateCw aria-hidden className={cn(spin && "animate-spin motion-reduce:animate-none")} /></Button>
        </Tooltip>
        {lead}
        <div role="textbox" aria-readonly aria-label={t("lab.project.preview.address")} className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-full bg-canvas px-3 font-code text-xs text-fg-muted">
          <Lock aria-hidden className="size-3 shrink-0 text-fg-subtle" />
          <span className="truncate">{address}</span>
        </div>
        {onNewTab ? (
          <Tooltip content={t("lab.project.preview.newTab")}>
            <Button variant="ghost" size="iconSm" aria-label={t("lab.project.preview.newTab")} onClick={onNewTab}><ExternalLink aria-hidden /></Button>
          </Tooltip>
        ) : null}
        {onExpand ? (
          <Tooltip content={<span className="flex items-center gap-1.5">{expanded ? t("lab.project.preview.shrink") : t("lab.project.preview.expand")}<Kbd>{expanded ? "Esc" : "⌘⇧E"}</Kbd></span>}>
            <Button variant="ghost" size="iconSm" aria-label={expanded ? t("lab.project.preview.shrink") : t("lab.project.preview.expand")} aria-pressed={expanded} aria-keyshortcuts="Meta+Shift+E" onClick={onExpand}>{expanded ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}</Button>
          </Tooltip>
        ) : null}
      </div>
      <div className="relative min-h-0 flex-1 bg-surface">
        {children}
        {drawer}
      </div>
    </div>
  );
}

interface ConsoleDrawerProps {
  /** Counts shown on the closed bar. */
  warnings?: number;
  errors?: number;
  onClear?: () => void;
  children: ReactNode;
}

/** The page's console as a drawer over its foot: a bar when closed, about 10rem when open. */
export function ConsoleDrawer({ warnings = 0, errors = 0, children }: ConsoleDrawerProps) {
  const { t } = useTranslation("player");
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-lg bg-ink text-white shadow-lg transition-[height] duration-slow ease-standard motion-reduce:transition-none", open ? "h-40" : "h-9")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? t("lab.project.preview.consoleClose") : t("lab.project.preview.consoleOpen")}
        className="flex h-9 shrink-0 items-center gap-2 px-3 text-left text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60"
      >
        <span>{t("lab.project.preview.console")}</span>
        {errors ? <span className="rounded-xs bg-bad px-1.5 font-bold tabular-nums">{t("lab.project.preview.errors", { count: errors })}</span> : null}
        {warnings ? <span className="rounded-xs bg-warn-subtle px-1.5 font-bold tabular-nums text-warn-strong">{t("lab.project.preview.warnings", { count: warnings })}</span> : null}
        <span className="flex-1" />
        <ChevronUp aria-hidden className={cn("size-4 text-white/60 transition-transform duration-base ease-standard", open && "rotate-180")} />
      </button>
      {open ? <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-2 font-code text-xs leading-relaxed scrollbar-thin">{children}</div> : null}
    </div>
  );
}
