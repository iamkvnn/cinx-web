import { Link } from "react-router";
import { CircleX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { cn } from "@/shared/lib/utils";
import { usePageTitle } from "@/shared/components/PageTitle";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { CheckoutHeader } from "../components/CheckoutHeader";
import { LEVEL_SECONDARY } from "../lib/actions";

/** Where the payment gateway sends a customer who backed out; the order stays as it was, so nothing is read here. */
export function PaymentCancelPage() {
  const { t } = useTranslation("cart");
  usePageTitle(t("paymentCancel.title"));
  return (
    <div className="flex min-h-screen flex-col bg-canvas font-learn text-fg">
      <CheckoutHeader step={2} />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-8 max-sm:px-4">
        <StateCard
          framed
          icon={<CircleX aria-hidden />}
          title={t("paymentCancel.title")}
          text={t("paymentCancel.text")}
          className="mx-auto mb-20 mt-16 max-w-[560px]"
          actions={
            <>
              <Link to="/cart" className="tactile inline-flex h-11 items-center rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">{t("paymentCancel.cart")}</Link>
              <Link to="/my-learning" className={cn(LEVEL_SECONDARY, "h-11 px-4 text-sm font-extrabold")}>{t("paymentCancel.learning")}</Link>
            </>
          }
        />
      </main>
      <LearnFooter compact />
    </div>
  );
}
