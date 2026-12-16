import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseDialog } from "./CourseDialog";

interface PromoVideoDialogProps {
  title: string;
  url: string;
  onClose: () => void;
}

/** "Xem giới thiệu": the course's intro video in a player dialog, on the public course page. */
export function PromoVideoDialog({ title, url, onClose }: PromoVideoDialogProps) {
  const { t } = useTranslation("course");
  return (
    <CourseDialog labelledBy="promo-title" onClose={onClose} className="w-[960px] overflow-hidden rounded-[26px] bg-ink text-white shadow-[0_40px_80px_rgba(0,0,0,.5)]">
      <div className="flex items-center gap-3 px-5 py-4">
        <div className="min-w-0">
          <small className="text-[11px] font-extrabold tracking-[.05em] text-pop">{t("hero.promoTag")}</small>
          <h2 id="promo-title" className="m-0 mt-1.5 text-xl font-extrabold leading-snug">{title}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label={t("preview.close")} className="ml-auto grid size-[38px] shrink-0 place-items-center rounded-[11px] bg-white/10 text-white hover:bg-white/15">
          <X aria-hidden className="size-[18px]" />
        </button>
      </div>
      <video src={url} controls autoPlay playsInline className="block aspect-video w-full bg-black object-contain">
        <track kind="captions" />
      </video>
    </CourseDialog>
  );
}
