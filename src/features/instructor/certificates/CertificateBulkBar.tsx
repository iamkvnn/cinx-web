import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Kbd } from "../ui/StudioBits";

interface CertificateBulkBarProps {
  count: number;
  /** a batch is running: the bar says so instead of offering the action */
  running?: boolean;
  onApprove: () => void;
  onClear: () => void;
}

const action = "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-bold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-60";

/** The dark pill raised by ticked rows, fixed at the bottom, the way BulkBar is on the course list; a live region says the count. */
export function CertificateBulkBar({ count, running = false, onApprove, onClear }: CertificateBulkBarProps) {
  const { t } = useTranslation("studio");
  const label = running ? t("certPage.bulk.running", { n: count }) : t("certPage.bulk.selected", { n: count });
  return (
    <>
      <p aria-live="polite" className="sr-only">{count ? label : ""}</p>
      {count ? (
        <div
          role="region"
          aria-label={t("certPage.bulk.label")}
          className="fixed bottom-[34px] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-[14px] bg-ink py-2 pl-[18px] pr-2 font-learn text-[13.5px] font-semibold text-white shadow-[0_12px_32px_rgba(20,19,43,.3)]"
        >
          {running ? (
            <span className="inline-flex items-center gap-2 pr-3"><LoaderCircle aria-hidden className="size-4 animate-spin" />{label}</span>
          ) : (
            <>
              <span className="whitespace-nowrap tabular-nums">{label}</span>
              <button type="button" onClick={onApprove} className={`${action} ml-2 bg-white text-ink hover:bg-white/90`}>
                {t("certPage.bulk.approve", { n: count })}<Kbd className="bg-ink/10 text-ink shadow-none">A</Kbd>
              </button>
              <button type="button" onClick={onClear} className={`${action} text-white/80 hover:bg-white/10 hover:text-white`}>{t("certPage.bulk.clear")}</button>
            </>
          )}
        </div>
      ) : null}
    </>
  );
}
