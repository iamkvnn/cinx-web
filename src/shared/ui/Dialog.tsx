import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

/**
 * The one overlay: Radix keeps focus inside, closes on Escape and hides the rest of the page from screen
 * readers. `Dialog` is centred (z-modal); `Sheet` slides in from the bottom or the right (z-overlay).
 */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;

const scrim = "fixed inset-0 bg-scrim animate-fade-in";

interface FrameProps extends Omit<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Buttons, right-aligned under the body. */
  footer?: React.ReactNode;
  /** Hide the corner close button (e.g. a confirm that must be answered). */
  hideClose?: boolean;
}

function Header({ title, description, hideClose }: Pick<FrameProps, "title" | "description" | "hideClose">) {
  const { t } = useTranslation("common");
  return (
    <div className="flex items-start gap-4">
      <div className="grid min-w-0 flex-1 gap-1">
        <DialogPrimitive.Title className="m-0 text-balance text-xl font-bold text-fg">{title}</DialogPrimitive.Title>
        {description ? <DialogPrimitive.Description className="m-0 text-base text-fg-muted">{description}</DialogPrimitive.Description> : null}
      </div>
      {hideClose ? null : (
        <DialogPrimitive.Close
          aria-label={t("confirm.close")}
          className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-sm text-fg-subtle transition-colors duration-fast hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <X aria-hidden className="size-4" />
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

const sizes = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" } as const;

export const DialogContent = React.forwardRef<React.ElementRef<typeof DialogPrimitive.Content>, FrameProps & { size?: keyof typeof sizes }>(
  ({ title, description, footer, hideClose, size = "md", className, children, ...props }, ref) => (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={cn(scrim, "z-modal")} />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "fixed left-1/2 top-1/2 z-modal grid max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto",
          "rounded-lg bg-surface p-5 font-learn shadow-lg animate-pop-in focus-visible:outline-none sm:p-6",
          sizes[size],
          className,
        )}
        {...props}
      >
        <Header title={title} description={description} hideClose={hideClose} />
        {children}
        {footer ? <div className="flex flex-wrap justify-end gap-2 pt-1">{footer}</div> : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  ),
);
DialogContent.displayName = "DialogContent";

export const SheetContent = React.forwardRef<React.ElementRef<typeof DialogPrimitive.Content>, FrameProps & { side?: "bottom" | "right" }>(
  ({ title, description, footer, hideClose, side = "bottom", className, children, ...props }, ref) => (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={cn(scrim, "z-overlay")} />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "fixed z-overlay flex flex-col gap-4 bg-surface p-5 font-learn shadow-lg focus-visible:outline-none",
          side === "bottom"
            ? "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-xl pb-safe animate-sheet-up"
            : "inset-y-0 right-0 w-full max-w-md animate-drawer-in",
          className,
        )}
        {...props}
      >
        <Header title={title} description={description} hideClose={hideClose} />
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  ),
);
SheetContent.displayName = "SheetContent";
