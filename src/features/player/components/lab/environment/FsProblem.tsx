import { useTranslation } from "react-i18next";
import { TriangleAlert, X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { FsErrorCode } from "@/shared/lib/machine-socket";

/** What the machine said to a file operation it refused, in words; the learner can dismiss it. */
export function FsProblem({ code, onDismiss, className }: { code: FsErrorCode; onDismiss?: () => void; className?: string }) {
  const { t } = useTranslation("player");
  return (
    <p role="alert" className={cn("m-0 flex items-start gap-2 bg-bad-subtle px-3.5 py-2 text-xs text-bad-strong", className)}>
      <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0 flex-1">{t(`lab.env.fs.${code}`)}</span>
      {onDismiss ? <button type="button" aria-label={t("lab.env.notice.dismiss")} onClick={onDismiss} className="-my-0.5 grid size-5 shrink-0 place-items-center rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-bad/40"><X aria-hidden className="size-3.5" /></button> : null}
    </p>
  );
}
