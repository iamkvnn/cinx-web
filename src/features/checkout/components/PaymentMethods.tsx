import { useRef, type KeyboardEvent } from "react";
import { CreditCard, QrCode, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { PaymentMethod } from "../lib/payment";

const METHODS: { key: PaymentMethod; icon: typeof QrCode }[] = [
  { key: "vnpay", icon: QrCode },
  { key: "momo", icon: Wallet },
  { key: "card", icon: CreditCard },
];

/** Three payment tiles as a radio group: VNPay, MoMo and an international card (Stripe); on a phone each is one short row. */
export function PaymentMethods({ value, onChange }: { value: PaymentMethod; onChange: (value: PaymentMethod) => void }) {
  const { t } = useTranslation("cart");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + METHODS.length) % METHODS.length;
    onChange(METHODS[next].key);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={t("checkout.method")} className="grid grid-cols-3 gap-2.5 max-sm:grid-cols-1">
      {METHODS.map(({ key, icon: Icon }, index) => {
        const checked = value === key;
        return (
          <button
            key={key}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(key)}
            onKeyDown={(event) => onKey(event, index)}
            className={cn(
              "relative flex flex-col items-start gap-2 rounded-2xl bg-surface p-3.5 text-left text-xs font-semibold leading-snug text-fg-muted",
              checked ? "bg-[color-mix(in_srgb,var(--color-brand)_4%,var(--color-surface))] shadow-[inset_0_0_0_2px_var(--color-brand)]" : "shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft",
              "transition-[background-color,box-shadow] duration-fast max-sm:flex-row max-sm:items-center max-sm:gap-3 max-sm:p-3 max-sm:pr-10",
            )}
          >
            <span aria-hidden className="grid size-9 place-items-center rounded-[11px] bg-soft text-fg"><Icon className="size-[18px]" /></span>
            <span className="contents max-sm:flex max-sm:flex-col max-sm:gap-0.5">
              <b className="text-sm font-extrabold text-fg">{t(`checkout.methods.${key}.title`)}</b>
              {t(`checkout.methods.${key}.text`)}
            </span>
            {checked ? <span aria-hidden className="absolute right-3 top-3 size-[18px] rounded-full bg-brand shadow-[inset_0_0_0_4px_var(--color-surface)] max-sm:top-1/2 max-sm:-translate-y-1/2" /> : null}
          </button>
        );
      })}
    </div>
  );
}
