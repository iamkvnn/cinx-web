import { House, RefreshCw, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/Button";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { usePageTitle } from "./PageTitle";

/**
 * What a route shows when its page crashes or its chunk fails to load. No app frame, since the frame may be what
 * broke; both ways out reload the app.
 */
export function RouteErrorPage() {
  const { t } = useTranslation();
  usePageTitle(t("routeError.title"));
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 text-fg">
      <StateCard
        framed
        headingLevel={2}
        tone="error"
        icon={<TriangleAlert aria-hidden />}
        title={t("routeError.title")}
        text={t("routeError.text")}
        actions={
          <>
            <Button variant="tactile" onClick={() => window.location.reload()}><RefreshCw aria-hidden />{t("routeError.retry")}</Button>
            <Button asChild variant="secondary"><a href="/"><House aria-hidden />{t("routeError.home")}</a></Button>
          </>
        }
        className="w-full max-w-lg"
      />
    </main>
  );
}
