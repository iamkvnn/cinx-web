import { Archive, Download, X } from "lucide-react";
import { useTranslation } from "react-i18next";

interface BulkBarProps {
  count: number;
  /** every selected course is LIVE and yours */
  canArchive: boolean;
  onExport: () => void;
  onArchive: () => void;
  onClear: () => void;
}

const action = "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent [&_svg]:size-3.5";

/** The dark bar raised by ticked rows (ky-courses ?sel), fixed at the bottom; a live region says how many are picked. */
export function BulkBar({ count, canArchive, onExport, onArchive, onClear }: BulkBarProps) {
  const { t } = useTranslation("studio");
  const label = t("courses.bulk.selected", { n: count, count });
  return (
    <>
      <p aria-live="polite" className="sr-only">{count ? label : ""}</p>
      {count ? (
        <div
          role="region"
          aria-label={t("courses.bulk.label")}
          className="fixed bottom-10 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-xl bg-ink py-1.5 pl-3.5 pr-1.5 font-learn text-[13px] font-semibold text-white shadow-[0_12px_30px_rgba(20,19,43,.3)]"
        >
          <span className="whitespace-nowrap tabular-nums">{label}</span>
          <span aria-hidden className="mx-1 h-[18px] w-px bg-white/20" />
          <button type="button" onClick={onExport} className={action}><Download aria-hidden />{t("courses.bulk.export")}</button>
          <button type="button" onClick={onArchive} disabled={!canArchive} className={action}><Archive aria-hidden />{t("courses.bulk.archive")}</button>
          <button type="button" onClick={onClear} aria-label={t("courses.bulk.clear")} title={t("courses.bulk.clear")} className={action}><X aria-hidden /></button>
        </div>
      ) : null}
    </>
  );
}
