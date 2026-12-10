import type { LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { cn } from "@/shared/lib/utils";

export type MenuEntry = { label: string; icon: LucideIcon; onSelect: () => void; hint?: string; danger?: boolean; disabled?: boolean } | "separator";

interface TreeContextMenuProps {
  /** where the menu opens: the pointer on right click, the ⋯ button otherwise; null when closed */
  at: { x: number; y: number } | null;
  label: string;
  entries: MenuEntry[];
  onClose: () => void;
}

/** The tree's action menu, opened by right click on a chapter or a lesson, or by its ⋯ button. */
export function TreeContextMenu({ at, label, entries, onClose }: TreeContextMenuProps) {
  return (
    <DropdownMenu open={Boolean(at)} onOpenChange={(open) => !open && onClose()} modal={false}>
      <DropdownMenuTrigger asChild>
        <span aria-hidden className="pointer-events-none fixed size-px" style={{ left: at?.x ?? 0, top: at?.y ?? 0 }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={2} aria-label={label} className="min-w-60 animate-pop-in motion-reduce:animate-none">
        {entries.map((e, i) =>
          e === "separator" ? (
            <DropdownMenuSeparator key={`sep-${i}`} />
          ) : (
            <DropdownMenuItem
              key={e.label}
              disabled={e.disabled}
              onSelect={e.onSelect}
              className={cn(e.danger && "text-bad-strong focus:bg-bad-subtle focus:text-bad-strong")}
            >
              <e.icon aria-hidden />
              {e.label}
              {e.hint ? <span className="ml-auto pl-4 text-xs font-semibold text-fg-subtle">{e.hint}</span> : null}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
