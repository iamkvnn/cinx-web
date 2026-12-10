import { useTranslation } from "react-i18next";
import { CircleX, Hourglass } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { Tip } from "../../../ui/Tip";
import { CHIP } from "../s3/chip-style";
import type { LabEnvSession } from "./use-lab-env-studio";

/**
 * "v2 chờ admin duyệt" or "v2 bị từ chối" next to the live line: a ROOT release does not reach learners until an admin
 * approves it. A rejection opens the admin's reason; the next release is a new version.
 */
export function ReviewLine({ s, className }: { s: Pick<LabEnvSession, "waiting" | "rejected" | "live">; className?: string }) {
  const { t } = useTranslation("studio");
  if (s.waiting) {
    return (
      <Tip label={s.live ? t("editor.labEnv.review.waitingTip", { version: s.live.version }) : t("editor.labEnv.review.waitingTipFirst")}>
        <span role="status" tabIndex={0} className={cn("inline-flex h-7 items-center gap-1.5 rounded-sm bg-warn-subtle px-2 text-xs font-semibold text-warn-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5", className)}>
          <Hourglass aria-hidden />{t("editor.labEnv.review.waiting", { version: s.waiting.version })}
        </span>
      </Tip>
    );
  }
  if (s.rejected) {
    return (
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className={cn(CHIP, "text-bad-strong ring-bad/40 transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", className)}>
            <CircleX aria-hidden className="size-4" />{t("editor.labEnv.review.rejected", { version: s.rejected.version })}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="z-float w-96 max-w-[calc(100vw-2rem)] p-4">
          <h3 className="m-0 text-sm font-semibold">{t("editor.labEnv.review.reasonTitle", { version: s.rejected.version })}</h3>
          <p className="mb-0 mt-2 whitespace-pre-line text-sm leading-relaxed text-fg">{s.rejected.reviewReason || t("editor.labEnv.review.noReason")}</p>
          <p className="mb-0 mt-3 text-xs leading-snug text-fg-subtle">{t("editor.labEnv.review.again", { version: s.live?.version ?? 0 })}</p>
        </PopoverContent>
      </Popover>
    );
  }
  return null;
}
