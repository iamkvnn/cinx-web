import * as ContextMenuPrimitive from "@radix-ui/react-context-menu";
import type * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/utils";

/** A right-click menu with the same look as `DropdownMenu`; keyboard users open it with Shift+F10 or the context-menu key. Inside a modal, pass `className="z-float"`. */
const ContextMenu = ContextMenuPrimitive.Root;
const ContextMenuTrigger = ContextMenuPrimitive.Trigger;
const ContextMenuGroup = ContextMenuPrimitive.Group;
const ContextMenuSub = ContextMenuPrimitive.Sub;
const ContextMenuRadioGroup = ContextMenuPrimitive.RadioGroup;

function ContextMenuContent({ className, ...props }: React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Content>) {
  return (
    <ContextMenuPrimitive.Portal>
      <ContextMenuPrimitive.Content
        className={cn(!className?.includes("z-float") && "z-overlay", "min-w-52 overflow-hidden rounded-lg border border-line bg-surface p-1 text-fg shadow-lg", className)}
        {...props}
      />
    </ContextMenuPrimitive.Portal>
  );
}

const itemClass =
  "relative flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none transition-colors focus:bg-brand-subtle focus:text-brand data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

function ContextMenuItem({
  className,
  destructive,
  ...props
}: React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Item> & { destructive?: boolean }) {
  return <ContextMenuPrimitive.Item className={cn(itemClass, destructive && "text-bad focus:bg-bad-subtle focus:text-bad", className)} {...props} />;
}

function ContextMenuRadioItem({ className, children, ...props }: React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.RadioItem>) {
  return (
    <ContextMenuPrimitive.RadioItem className={cn(itemClass, "pl-8", className)} {...props}>
      <span className="absolute left-2 flex size-4 items-center justify-center">
        <ContextMenuPrimitive.ItemIndicator>
          <span className="size-1.5 rounded-full bg-current" />
        </ContextMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </ContextMenuPrimitive.RadioItem>
  );
}

function ContextMenuSubTrigger({ className, children, ...props }: React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.SubTrigger>) {
  return (
    <ContextMenuPrimitive.SubTrigger className={cn(itemClass, "data-[state=open]:bg-brand-subtle", className)} {...props}>
      {children}
      <ChevronRight className="ml-auto" />
    </ContextMenuPrimitive.SubTrigger>
  );
}

function ContextMenuSubContent({ className, ...props }: React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.SubContent>) {
  return (
    <ContextMenuPrimitive.Portal>
      <ContextMenuPrimitive.SubContent className={cn(!className?.includes("z-float") && "z-overlay", "min-w-48 rounded-lg border border-line bg-surface p-1 text-fg shadow-lg", className)} {...props} />
    </ContextMenuPrimitive.Portal>
  );
}

/** The key hint at the end of an item, e.g. "F2". */
function ContextMenuShortcut({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("ml-auto pl-4 font-code text-xs text-fg-subtle", className)} {...props} />;
}

const ContextMenuSeparator = (props: React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Separator>) => (
  <ContextMenuPrimitive.Separator className="my-1 h-px bg-line" {...props} />
);

export {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRadioItem,
  ContextMenuRadioGroup,
  ContextMenuGroup,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubContent,
  ContextMenuShortcut,
  ContextMenuSeparator,
};
