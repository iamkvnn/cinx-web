import { Link } from "react-router";
import { ArrowRight, RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/Button";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";

/** Nothing due: the owl reads, the schedule is said once, and the way back. */
export function ReviewEmpty() {
  const { t } = useTranslation("review");
  return (
    <StateCard framed className="mx-auto mt-16 max-w-xl" icon={<OwlAvatar size={64} state="reading" />} title={t("v2.empty.title")} text={t("v2.empty.text")}
      actions={<Button asChild variant="tactile"><Link to="/my-learning">{t("v2.summary.back")}<ArrowRight aria-hidden /></Link></Button>} />
  );
}

export function ReviewError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation("review");
  return (
    <StateCard framed tone="error" className="mx-auto mt-16 max-w-xl" icon={<WifiOff aria-hidden />} title={t("loadFailed")}
      actions={<Button onClick={onRetry}><RefreshCw aria-hidden />{t("retry")}</Button>} />
  );
}

/** The deck's shape, while the queue loads. */
export function ReviewLoading() {
  return (
    <div aria-busy="true" className="mx-auto grid max-w-3xl gap-6 pb-16 pt-8 xl:max-w-4xl 2xl:max-w-5xl">
      <Skeleton className="h-10 w-1/2 rounded-md" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}
