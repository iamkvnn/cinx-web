import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";

const DEBOUNCE_MS = 300;

interface CoursesSearchFormProps {
  /** The URL `query`. */
  value?: string;
  onChange: (query: string | undefined) => void;
  placeholder: string;
}

/** Toolbar search: writes the URL `query` 300ms after typing stops (spec § Interaction flows). */
export function CoursesSearchForm({ value = "", onChange, placeholder }: CoursesSearchFormProps) {
  const { t } = useTranslation("catalog");
  const [text, setText] = useState(value);
  const committed = useRef(value);

  // A chip, a relaxation or the back button changed the URL: show it.
  useEffect(() => {
    if (value !== committed.current) {
      committed.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    const next = text.trim();
    if (next === committed.current) return;
    const timer = window.setTimeout(() => {
      committed.current = next;
      onChange(next || undefined);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, onChange]);

  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className="flex h-11 w-[420px] min-w-0 max-w-full items-center gap-2.5 rounded-xl bg-canvas px-3.5 focus-within:shadow-[inset_0_0_0_2px_var(--color-brand)] max-xl:w-[300px] max-sm:w-full">
      <Search aria-hidden className="size-[18px] shrink-0 text-fg-subtle" />
      <label className="min-w-0 flex-1">
        <span className="sr-only">{placeholder}</span>
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          className="w-full border-0 bg-transparent p-0 text-sm font-semibold text-fg placeholder:font-medium placeholder:text-fg-subtle focus:ring-0 [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      {text ? (
        <button type="button" onClick={() => setText("")} aria-label={t("search.clear")} className="grid size-7 shrink-0 place-items-center rounded-lg text-fg-subtle hover:bg-surface hover:text-fg">
          <X aria-hidden className="size-4" />
        </button>
      ) : null}
    </form>
  );
}
