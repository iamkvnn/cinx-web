import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

const LENGTH = 6;

/**
 * Six digit boxes that behave as one field: typing moves on, Backspace moves back, a paste (a code from the
 * email) spreads over all six, and the first box offers the browser's one-time-code autofill.
 */
export function CodeInput({ value, onChange, onComplete, invalid, disabled, autoFocus = true, label, describedBy }: {
  value: string;
  onChange: (value: string) => void;
  /** Runs once the sixth digit is in, by typing or by paste. */
  onComplete?: (code: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  label: string;
  describedBy?: string;
}) {
  const { t } = useTranslation("auth");
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (autoFocus) boxes.current[0]?.focus();
  }, [autoFocus]);

  function put(digits: string, from: number) {
    const clean = digits.replace(/\D/g, "");
    if (!clean) return;
    const next = (value.slice(0, from) + clean).slice(0, LENGTH);
    onChange(next);
    boxes.current[Math.min(next.length, LENGTH - 1)]?.focus();
    if (next.length === LENGTH) onComplete?.(next);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, i: number) {
    if (event.key === "Backspace") {
      event.preventDefault();
      // an empty box takes the digit before it with it
      const at = value[i] ? i : Math.max(0, i - 1);
      onChange(value.slice(0, at) + value.slice(at + 1));
      boxes.current[at]?.focus();
    } else if (event.key === "ArrowLeft" && i > 0) {
      event.preventDefault();
      boxes.current[i - 1]?.focus();
    } else if (event.key === "ArrowRight" && i < LENGTH - 1) {
      event.preventDefault();
      boxes.current[i + 1]?.focus();
    }
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    put(event.clipboardData.getData("text"), 0);
  }

  return (
    <div role="group" aria-label={label} aria-describedby={describedBy} className="grid grid-cols-6 gap-2 sm:gap-2.5">
      {Array.from({ length: LENGTH }, (_, i) => (
        <input
          key={i}
          ref={(el) => { boxes.current[i] = el; }}
          value={value[i] ?? ""}
          onChange={(event) => put(event.target.value, i)}
          onKeyDown={(event) => onKeyDown(event, i)}
          onPaste={onPaste}
          onFocus={(event) => event.target.select()}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={t("verify.digit", { n: i + 1 })}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          maxLength={i === 0 ? LENGTH : 1}
          className={cn(
            "h-14 w-full min-w-0 rounded-md border-0 bg-surface text-center text-2xl font-bold tabular-nums text-fg shadow-xs inset-ring inset-ring-line-strong",
            "transition-[box-shadow] duration-fast ease-standard focus:outline-none focus:ring-2 focus:ring-brand/50",
            "aria-invalid:inset-ring-bad aria-invalid:ring-2 aria-invalid:ring-bad/30 disabled:bg-soft disabled:opacity-60",
            value[i] && "inset-ring-brand/50",
          )}
        />
      ))}
    </div>
  );
}
