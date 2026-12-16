import { useState, type ComponentType } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { Loader, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Dialog } from "./Dialog";
import { Kbd } from "./Kbd";

export interface CommandItem {
  id: string;
  label: string;
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** A short note at the row's end (a course's instructor, a shortcut). */
  hint?: string;
  onSelect: () => void;
}

export interface CommandSection {
  heading: string;
  items: CommandItem[];
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: CommandSection[];
  /** Given, the palette stops filtering and the caller answers each query (a server search). */
  onQueryChange?: (query: string) => void;
  loading?: boolean;
}

/** ⌘K palette: cmdk in a dialog, grouped rows with icons and hints, arrow keys and Enter. Not mounted by itself. */
export function CommandPalette({ open, onOpenChange, ...body }: CommandPaletteProps) {
  const { t } = useTranslation("common");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-scrim animate-fade-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-4 top-16 z-modal mx-auto max-w-xl overflow-hidden rounded-lg bg-surface font-learn text-fg shadow-lg animate-pop-in focus-visible:outline-none sm:top-24"
        >
          <DialogPrimitive.Title className="sr-only">{t("ux.palette.open")}</DialogPrimitive.Title>
          <Body onOpenChange={onOpenChange} {...body} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}

/** Mounted only while the dialog is open, so the query starts empty each time. */
function Body({ onOpenChange, sections, onQueryChange, loading }: Omit<CommandPaletteProps, "open">) {
  const { t } = useTranslation("common");
  const [query, setQuery] = useState("");

  function change(value: string) {
    setQuery(value);
    onQueryChange?.(value);
  }

  return (
    <>
    <Command shouldFilter={!onQueryChange} loop>
      <div className="flex items-center gap-2.5 border-b border-line px-4">
        <Search aria-hidden className="size-4 shrink-0 text-fg-subtle" />
        <Command.Input
          value={query}
          onValueChange={change}
          placeholder={t("ux.palette.placeholder")}
          className="h-12 min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-fg outline-none placeholder:text-fg-subtle focus:ring-0"
        />
        {loading ? <Loader aria-hidden className="size-4 shrink-0 animate-spin text-fg-subtle motion-reduce:animate-none" /> : null}
      </div>
      <Command.List className="max-h-80 overflow-y-auto scrollbar-thin p-2">
        {loading ? null : <Command.Empty className="px-3 py-8 text-center text-sm text-fg-muted">{t("ux.palette.empty")}</Command.Empty>}
        {sections.map((section) =>
          section.items.length === 0 ? null : (
            <Command.Group
              key={section.heading}
              heading={section.heading}
              className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-fg-subtle"
            >
              {section.items.map((item) => (
                <Command.Item
                  key={item.id}
                  value={`${item.id} ${item.label}`}
                  onSelect={() => {
                    onOpenChange(false);
                    item.onSelect();
                  }}
                  className={cn(
                    "flex cursor-pointer select-none items-center gap-2.5 rounded-md px-3 py-2 text-base text-fg outline-none",
                    "data-[selected=true]:bg-brand-subtle data-[selected=true]:text-brand [&_svg]:size-4 [&_svg]:shrink-0",
                  )}
                >
                  {item.icon ? <item.icon aria-hidden /> : null}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.hint ? <span className="shrink-0 truncate text-sm text-fg-subtle">{item.hint}</span> : null}
                </Command.Item>
              ))}
            </Command.Group>
          ),
        )}
      </Command.List>
      <div aria-hidden className="flex items-center justify-end gap-3 border-t border-line px-4 py-2 text-xs text-fg-subtle max-sm:hidden">
        <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd></span>
        <Kbd>↵</Kbd>
        <Kbd>Esc</Kbd>
      </div>
    </Command>
    </>
  );
}
