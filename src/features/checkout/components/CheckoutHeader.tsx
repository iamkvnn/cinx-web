import { Check, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LearnMark } from "@/features/catalog/components/LearnNav";
import { cn } from "@/shared/lib/utils";

const STEPS = ["cart", "checkout", "done"] as const;

/**
 * Frame C, the focused header of paying (checkout, order, cancelled payment): the mark, where the buyer is in three
 * steps, and the reassurance. No other navigation, so nothing pulls away from paying. The cart keeps the main nav.
 */
export function CheckoutHeader({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useTranslation("cart");
  return (
    <header className="sticky top-0 z-nav border-b border-line bg-surface/95 font-learn backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-400 items-center gap-4 px-4 md:px-8">
        <LearnMark />
        <ol aria-label={t("header.steps")} className="m-0 mx-auto flex list-none items-center gap-2 p-0 max-md:hidden">
          {STEPS.map((key, i) => {
            const n = i + 1;
            const state = n < step ? "done" : n === step ? "current" : "next";
            return (
              <li key={key} aria-current={state === "current" ? "step" : undefined} className="flex items-center gap-2">
                {i > 0 ? <span aria-hidden className={cn("h-px w-8", n <= step ? "bg-brand" : "bg-line-strong")} /> : null}
                <span
                  className={cn(
                    "grid size-6 place-items-center rounded-full text-xs font-bold",
                    state === "next" ? "bg-soft text-fg-subtle" : "bg-brand text-on-brand",
                  )}
                >
                  {state === "done" ? <Check aria-hidden className="size-3.5" /> : n}
                </span>
                <span className={cn("text-sm font-semibold", state === "next" ? "text-fg-subtle" : "text-fg")}>{t(`header.${key}`)}</span>
              </li>
            );
          })}
        </ol>
        <p className="m-0 text-sm font-semibold text-fg-muted md:hidden">{t("header.stepOf", { n: step, name: t(`header.${STEPS[step - 1]}`) })}</p>
        <span className="ml-auto flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ok-strong md:ml-0">
          <ShieldCheck aria-hidden className="size-4" />
          <span className="max-sm:sr-only">{t("header.secure")}</span>
        </span>
      </div>
    </header>
  );
}
