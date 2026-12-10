import { focusOnMount } from "../lib/focus-on-mount";
import { useState } from "react";
import { cn } from "@/shared/lib/utils";

interface InlineInputProps {
  initial: string;
  label: string;
  /** Enter or blur gives the text (unchanged or empty gives null); Esc gives null */
  onDone: (value: string | null) => void;
  className?: string;
  placeholder?: string;
}

/** The text field of a rename in place or a new chapter: mounted only while editing, so it always starts fresh. */
export function InlineInput({ initial, label, onDone, className, placeholder }: InlineInputProps) {
  const [draft, setDraft] = useState(initial);
  const finish = (commit: boolean) => {
    const next = draft.trim();
    onDone(commit && next && next !== initial ? next : null);
  };
  return (
    <input
      ref={focusOnMount}
      value={draft}
      maxLength={255}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onClick={(e) => e.stopPropagation()}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") finish(true);
        if (e.key === "Escape") finish(false);
      }}
      aria-label={label}
      className={cn("min-w-0 flex-1 rounded-md border-0 bg-surface px-1.5 py-1 text-[13px] font-medium shadow-[inset_0_0_0_1.5px_var(--color-brand)] focus:ring-0", className)}
    />
  );
}
