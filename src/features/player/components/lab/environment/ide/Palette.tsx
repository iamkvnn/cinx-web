import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";
import { Search, type LucideIcon } from "lucide-react";
import { Kbd } from "@/shared/ui/Kbd";
import { cn } from "@/shared/lib/utils";

export interface PaletteEntry {
  id: string;
  label: string;
  /** A file's folder, or an action's key. */
  hint?: string;
  icon: LucideIcon;
  run: () => void;
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d").replaceAll("Đ", "D").toLowerCase();

/**
 * ⌘P and ⌘K, as an IDE's quick open and command palette: one box that filters as you type (accents ignored), arrows
 * to move, Enter to run, Esc to close. The page decides which entries it offers.
 */
export function Palette({ mode, entries, onClose }: { mode: "files" | "commands"; entries: PaletteEntry[]; onClose: () => void }) {
  const { t } = useTranslation("player");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const needle = fold(query.trim());
  const shown = entries.filter((e) => !needle || fold(`${e.label} ${e.hint ?? ""}`).includes(needle)).slice(0, 40);
  const current = Math.min(active, Math.max(0, shown.length - 1));

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const run = (entry: PaletteEntry | undefined) => {
    if (!entry) return;
    onClose();
    entry.run();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive(shown.length ? (current + 1) % shown.length : 0); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(shown.length ? (current - 1 + shown.length) % shown.length : 0); }
    else if (e.key === "Enter") { e.preventDefault(); run(shown[current]); }
    else if (e.key === "Tab") e.preventDefault();
  };
  const label = mode === "files" ? t("lab.env.ide.palette.files") : t("lab.env.ide.palette.commands");

  // a Radix dialog: focus stays inside, the page behind is hidden from tab and screen readers, focus returns on close
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-scrim animate-fade-in" />
      <DialogPrimitive.Content aria-describedby={undefined} onKeyDown={onKeyDown} className="fixed left-1/2 top-[14vh] z-modal w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg bg-surface font-learn text-fg shadow-lg animate-pop-in focus-visible:outline-none">
        <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
        <div className="flex h-12 items-center gap-3 border-b border-line px-4">
          <Search aria-hidden className="size-4 shrink-0 text-fg-subtle" />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={shown.length ? `${listId}-${current}` : undefined}
            aria-autocomplete="list"
            aria-label={label}
            placeholder={mode === "files" ? t("lab.env.ide.palette.filesHint") : t("lab.env.ide.palette.commandsHint")}
            className="h-10 min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-fg shadow-none outline-none ring-0 placeholder:text-fg-subtle focus:ring-0"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} id={listId} role="listbox" aria-label={label} className="max-h-[50vh] overflow-y-auto py-1.5 scrollbar-thin">
          {shown.length ? shown.map((entry, i) => {
            const Icon = entry.icon;
            return (
              <div
                key={entry.id}
                id={`${listId}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === current}
                data-index={i}
                onMouseMove={() => setActive(i)}
                onClick={() => run(entry)}
                onKeyDown={(e) => { if (e.key === "Enter") run(entry); }}
                className={cn("mx-1.5 flex h-10 cursor-pointer items-center gap-3 rounded-md px-3 text-sm", i === current && "bg-brand-subtle")}
              >
                <Icon aria-hidden className={cn("size-4 shrink-0", i === current ? "text-brand" : "text-fg-subtle")} />
                <span className="min-w-0 truncate font-medium">{entry.label}</span>
                {entry.hint ? <span className={cn("ml-auto shrink-0 truncate pl-3 text-xs", mode === "files" ? "font-code text-fg-subtle" : "")}>{mode === "commands" ? <Kbd>{entry.hint}</Kbd> : entry.hint}</span> : null}
              </div>
            );
          }) : <p className="m-0 px-4 py-6 text-center text-sm text-fg-muted">{t("lab.env.ide.palette.none")}</p>}
        </div>
      </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
