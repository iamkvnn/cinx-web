import { Award } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MyCourse } from "@/shared/types/my-learning";
import { percentOf } from "../../lib/my-learning-data";

/** A dashed empty frame at the end of the shelf: the certificate closest to being earned. */
export function NextCertificateFrame({ course }: { course: MyCourse }) {
  const { t } = useTranslation("myLearning");
  const pct = percentOf(course);
  const left = Math.max(0, course.totalItems - course.completedItems);
  return (
    <div className="flex aspect-[1.414] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[color-mix(in_srgb,var(--color-brand)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-brand)_4%,var(--color-surface))] p-[18px] text-center">
      <span aria-hidden className="grid size-[46px] place-items-center rounded-full bg-brand-subtle text-brand"><Award className="size-[22px]" /></span>
      <small className="text-[10.5px] font-extrabold tracking-[.08em] text-brand">{t("certs.nextKind")}</small>
      <b className="text-[15px] font-extrabold leading-snug text-fg">{course.title}</b>
      <i role="img" aria-label={t("course.progressLabel", { pct })} className="block h-[7px] w-[70%] overflow-hidden rounded-[7px] bg-soft">
        <b className="block h-full bg-pop" style={{ width: `${pct}%` }} />
      </i>
      <span className="text-xs font-semibold leading-snug text-fg-muted">{t("certs.nextLeft", { n: left })}</span>
    </div>
  );
}
