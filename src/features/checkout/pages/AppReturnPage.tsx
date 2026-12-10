import { useCallback, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { CircleCheck, CircleX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "@/shared/components/PageTitle";
import { Button } from "@/shared/ui/Button";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { LEVEL_SECONDARY } from "../lib/actions";

/**
 * Where a payment provider sends a customer who paid from the mobile app: `/payment/app-return?orderId=…` hands over to
 * `cinx://orders/{id}`, `?plan=1` (a subscription checkout) to `cinx://plans`. Public and chromeless; the provider's
 * other query params are kept.
 */
export function AppReturnPage() {
  const { t } = useTranslation("cart");
  usePageTitle(t("appReturn.title"));
  const [params] = useSearchParams();
  const orderId = params.get("orderId")?.trim();
  const plan = params.get("plan") === "1";
  const opened = useRef(false);

  const open = useCallback(() => {
    if (!orderId && !plan) return;
    const rest = new URLSearchParams(params);
    rest.delete("orderId");
    rest.delete("plan");
    const query = rest.toString();
    const target = plan ? "cinx://plans" : `cinx://orders/${encodeURIComponent(orderId ?? "")}`;
    window.location.assign(`${target}${query ? `?${query}` : ""}`);
  }, [orderId, plan, params]);

  // StrictMode mounts twice in development; the app should be asked once
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    open();
  }, [open]);

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-4 font-learn text-fg">
      {orderId || plan ? (
        <StateCard
          framed
          headingLevel={2}
          icon={<CircleCheck aria-hidden />}
          title={t("appReturn.title")}
          text={t(plan ? "appReturn.planText" : "appReturn.text")}
          className="w-full max-w-[420px]"
          actions={
            <>
              <Button size="lg" onClick={open}>{t("appReturn.open")}</Button>
              <Link to={plan ? "/plans" : `/orders/${encodeURIComponent(orderId ?? "")}`} className={`${LEVEL_SECONDARY} h-12 px-5 text-base`}>
                {t(plan ? "appReturn.planWeb" : "appReturn.web")}
              </Link>
            </>
          }
        />
      ) : (
        <StateCard
          framed
          tone="error"
          headingLevel={2}
          icon={<CircleX aria-hidden />}
          title={t("appReturn.missing")}
          className="w-full max-w-[420px]"
          actions={<Link to="/" className={`${LEVEL_SECONDARY} h-11 px-4 text-sm`}>{t("appReturn.home")}</Link>}
        />
      )}
    </main>
  );
}
