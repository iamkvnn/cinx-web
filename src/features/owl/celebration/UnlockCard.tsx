import { useEffect } from "react";
import { Link } from "react-router";
import { ArrowRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OwlWardrobeItemResponse } from "@/shared/types";
import { skinThumb } from "@/shared/ui/learn/owl-skins";

const SHOW_MS = 10_000;

interface UnlockCardProps {
  item: OwlWardrobeItemResponse;
  onClose: () => void;
}

/** What a lesson just opened for the owl, with a way to wear it now (ui-spec "Unlock card"). */
export function UnlockCard({ item, onClose }: UnlockCardProps) {
  const { t } = useTranslation("common");

  useEffect(() => {
    const timer = window.setTimeout(onClose, SHOW_MS);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const reason = item.unlockRule === "STREAK" ? t("owl.unlock.streakReason", { n: item.streakDays }) : t("owl.unlock.seasonReason");
  return (
    <div role="status" className="owl-unlock fixed bottom-6 right-6 z-[80] grid w-[340px] grid-cols-[76px_minmax(0,1fr)] items-center gap-3 rounded-[20px] bg-surface p-3 pr-3.5 font-learn shadow-[0_20px_50px_rgba(22,20,58,.22),0_0_0_1px_var(--color-line)] max-sm:inset-x-4 max-sm:w-auto">
      <img src={skinThumb(item.code)} alt="" className="size-[76px] rounded-[14px] bg-[linear-gradient(180deg,#f3f2fc,#eceaf8)] object-contain" />
      <div className="min-w-0">
        <small className="block text-[11px] font-extrabold tracking-[.08em] text-brand">{t("owl.unlock.label")}</small>
        <b className="mt-1 block text-[15px] font-extrabold leading-tight">{t(`owl.items.${item.code}`, { defaultValue: item.code })}</b>
        <span className="mt-0.5 block text-[12.5px] font-semibold leading-snug text-fg-muted">{reason}</span>
        <span className="mt-2 flex gap-2">
          <Link to={`/user-profile?tab=owl&wear=${encodeURIComponent(item.code)}`} onClick={onClose} className="tactile inline-flex h-[34px] items-center gap-1.5 rounded-[11px] bg-brand px-3 text-[13px] font-extrabold text-on-brand hover:bg-brand-hover">
            {t("owl.unlock.wear")}<ArrowRight aria-hidden className="size-[15px]" />
          </Link>
          <button type="button" onClick={onClose} className="inline-flex h-[34px] items-center rounded-[11px] px-2.5 text-[13px] font-extrabold text-fg-muted hover:bg-soft">{t("owl.unlock.later")}</button>
        </span>
      </div>
      <button type="button" onClick={onClose} aria-label={t("owl.unlock.close")} className="absolute right-2 top-2 grid size-7 place-items-center rounded-[9px] text-fg-subtle hover:bg-soft">
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
