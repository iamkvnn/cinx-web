import { useState } from "react";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Button } from "./Button";
import type { CommandItem } from "./CommandPalette";
import { Sheet, SheetContent, SheetTrigger } from "./Dialog";
import { Input } from "./Field";

interface SearchSheetProps {
  onSearch: (query: string) => void;
  /** The icon button's accessible name. */
  label: string;
  title: string;
  placeholder: string;
  submitLabel: string;
  /** Quick commands listed under the field until something is typed. */
  commands?: CommandItem[];
  className?: string;
}

/** Search behind an icon where a bar has no room for the field (phones, and the learner nav at 768–1023). */
export function SearchSheet({ onSearch, label, title, placeholder, submitLabel, commands, className }: SearchSheetProps) {
  const { t } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} className={cn("text-fg-muted [&_svg]:size-5", className)}>
          <Search aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent title={title} side="bottom">
        <form
          role="search"
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setOpen(false);
            onSearch(query);
          }}
        >
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoFocus />
          <Button type="submit">{submitLabel}</Button>
        </form>
        {commands?.length && !query.trim() ? (
          <section aria-label={t("ux.palette.commands")} className="mt-4">
            <h3 className="m-0 mb-2 px-1 text-sm font-bold text-fg-muted">{t("ux.palette.commands")}</h3>
            <ul className="m-0 flex list-none flex-col overflow-hidden rounded-lg bg-soft p-0 divide-inset-12">
              {commands.map((command) => (
                <li key={command.id}>
                  <button
                    type="button"
                    onClick={() => { setOpen(false); command.onSelect(); }}
                    className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 text-left text-base font-semibold text-fg hover:bg-brand-subtle focus-visible:bg-brand-subtle focus-visible:outline-none"
                  >
                    {command.icon ? <command.icon aria-hidden className="size-5 shrink-0 text-brand" /> : null}
                    <span className="min-w-0 flex-1 truncate">{command.label}</span>
                    {command.hint ? <span className="shrink-0 text-sm font-medium text-fg-subtle">{command.hint}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
