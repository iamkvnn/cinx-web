import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Maximize2, Minimize2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Tooltip } from "@/shared/ui/Tooltip";
import { keyLabel } from "../lib/key-label";

interface StudioDialogProps {
  title: ReactNode;
  subtitle?: ReactNode;
  closeLabel: string;
  onClose: () => void;
  footer?: ReactNode;
  className?: string;
  /** a selector to focus on open instead of the first field (a workspace that starts on its list) */
  initialFocus?: string;
  /** fills the viewport, no margin and no radius; shown with a toggle in the header when `onFullscreen` is given */
  fullscreen?: boolean;
  onFullscreen?: () => void;
  children: ReactNode;
}

/**
 * The studio's modal with a divided header and footer, on the same Radix dialog as the shared Dialog (focus
 * kept inside, Esc and scrim close, the rest of the page hidden from screen readers). Rendered while shown;
 * focus starts on the first field when there is one.
 */
export function StudioDialog({ title, subtitle, closeLabel, onClose, footer, className, initialFocus, fullscreen, onFullscreen, children }: StudioDialogProps) {
  const { t } = useTranslation("studio");
  const FullIcon = fullscreen ? Minimize2 : Maximize2;
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-scrim animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // a click on a toast (undo, dismiss) lands outside the dialog but must not close it
          onInteractOutside={(event) => {
            if ((event.target as HTMLElement | null)?.closest("[data-toast-stack]")) event.preventDefault();
          }}
          // Esc inside a field that handles it itself (an inline file name) cancels that field, not the dialog
          onEscapeKeyDown={(event) => {
            if ((event.target as HTMLElement | null)?.closest("[data-esc-local]")) event.preventDefault();
          }}
          onOpenAutoFocus={(event) => {
            const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(initialFocus ?? "input:not(:disabled), textarea:not(:disabled)");
            if (field) {
              event.preventDefault();
              field.focus();
            }
          }}
          className={cn(
            "fixed left-1/2 top-1/2 z-modal max-h-[calc(100dvh-2rem)] w-140 max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto",
            "rounded-xl bg-surface font-learn text-fg shadow-lg animate-pop-in focus-visible:outline-none",
            className,
            fullscreen && "top-0 left-0 h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 rounded-none 2xl:w-screen",
          )}
        >
          <div className="grid grid-cols-[1fr_auto] border-b border-line px-5 pb-3.5 pt-4">
            <DialogPrimitive.Title className="m-0 text-lg font-bold">{title}</DialogPrimitive.Title>
            {subtitle ? <p className="col-start-1 row-start-2 m-0 mt-0.5 text-sm font-medium text-fg-subtle">{subtitle}</p> : null}
            <div className="col-start-2 row-span-2 row-start-1 flex items-center gap-1 self-center">
            {onFullscreen ? (
              <Tooltip content={<span className="inline-flex items-center gap-2">{t(fullscreen ? "editor.dialog.exitFullscreen" : "editor.dialog.fullscreen")}<kbd className="rounded-sm bg-white/15 px-1 font-sans text-xs font-semibold">{keyLabel("⌘⇧F")}</kbd></span>}>
                <button type="button" aria-pressed={fullscreen} aria-label={t(fullscreen ? "editor.dialog.exitFullscreen" : "editor.dialog.fullscreen")} onClick={onFullscreen} className="grid size-8 place-items-center rounded-sm text-fg-subtle transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 max-md:hidden [&_svg]:size-4">
                  <FullIcon aria-hidden />
                </button>
              </Tooltip>
            ) : null}
            <DialogPrimitive.Close
              aria-label={closeLabel}
              className="grid size-8 place-items-center rounded-sm text-fg-subtle transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-4"
            >
              <X aria-hidden />
            </DialogPrimitive.Close>
            </div>
          </div>
          {children}
          {footer ? <div className={cn("flex justify-end gap-2 border-t border-line bg-canvas px-5 py-3.5", fullscreen ? "rounded-b-none" : "rounded-b-xl")}>{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
