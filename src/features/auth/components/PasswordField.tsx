import { useState, type ComponentProps } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { strengthOf } from "../lib/strength";
import { Field, Input } from "@/shared/ui/Field";

type PasswordFieldProps = Omit<ComponentProps<typeof Field>, "children"> & {
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  autoFocus?: boolean;
  disabled?: boolean;
  /** Focus left the input and its toggle together. */
  onLeave?: () => void;
};

/** A password input with its own show/hide toggle; the label, hint and error come from Field. */
export function PasswordField({ value, onChange, autoComplete, autoFocus, disabled, onLeave, ...field }: PasswordFieldProps) {
  const { t } = useTranslation("auth");
  const [shown, setShown] = useState(false);
  return (
    <Field {...field}>
      <span onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) onLeave?.(); }} className="flex items-center rounded-md bg-surface shadow-xs transition-[box-shadow] duration-fast ease-standard focus-within:ring-2 focus-within:ring-brand/40 has-[[aria-invalid=true]]:ring-2 has-[[aria-invalid=true]]:ring-bad/40">
        <Input
          type={shown ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          disabled={disabled}
          maxLength={128}
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent shadow-none focus:ring-0 aria-invalid:ring-0 disabled:bg-transparent"
        />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? t("common.hidePassword") : t("common.showPassword")}
          aria-pressed={shown}
          className="grid h-10 w-11 shrink-0 place-items-center rounded-md text-fg-subtle transition-colors duration-fast hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          {shown ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
        </button>
      </span>
    </Field>
  );
}

const BAR = ["bg-line-strong", "bg-bad", "bg-warn", "bg-ok", "bg-ok-strong"] as const;
const WORD = ["", "weak", "fair", "good", "strong"] as const;

/** The strength hint under a new password: four segments, a word, and the one rule the server enforces first. */
export function PasswordStrength({ password }: { password: string }) {
  const { t } = useTranslation("auth");
  const level = strengthOf(password);
  const enough = password.length >= 8;
  return (
    <div className="grid gap-1.5 text-sm" data-testid="password-strength">
      <div className="flex items-center gap-2">
        <span role="img" aria-label={`${t("strength.label")}: ${level ? t(`strength.${WORD[level]}`) : "-"}`} className="grid flex-1 grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((n) => <span key={n} aria-hidden className={cn("h-1.5 rounded-full transition-colors duration-base", n <= level ? BAR[level] : "bg-line")} />)}
        </span>
        <span aria-hidden className="w-16 shrink-0 text-right text-xs font-semibold text-fg-muted">{level ? t(`strength.${WORD[level]}`) : ""}</span>
      </div>
      <p className={cn("m-0 flex items-center gap-1.5 text-xs", enough ? "font-medium text-ok-strong" : "text-fg-muted")}>
        <Check aria-hidden className={cn("size-3.5 shrink-0", enough ? "opacity-100" : "opacity-30")} />
        {enough ? t("strength.rule") : t("strength.tip")}
      </p>
    </div>
  );
}
