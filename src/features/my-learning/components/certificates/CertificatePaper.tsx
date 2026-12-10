import { Award, Download, Link2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToastStore } from "@/shared/stores/toast-store";
import type { MyCourse } from "@/shared/types/my-learning";
import { fullDate, round1, verificationCode } from "../../lib/my-learning-data";

interface CertificatePaperProps {
  /** a course whose certificate is APPROVED */
  course: MyCourse;
  learnerName: string;
}

/** An issued certificate drawn as one (paper, gold rule, name, course, date and score, seal, signature, code) + its actions. */
export function CertificatePaper({ course, learnerName }: CertificatePaperProps) {
  const { t } = useTranslation("myLearning");
  const addToast = useToastStore((s) => s.addToast);
  const certificate = course.certificate!;
  const issued = certificate.approvedAt ? fullDate(certificate.approvedAt) : "—";
  const url = certificate.certificateUrl;

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      addToast(t("toast.copied"), "success");
    } catch {
      addToast(t("toast.copyFailed"), "error");
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      {/* a picture of the paper: its small print is drawn to scale, and the label reads it out (audit skips it) */}
      <div
        role="img"
        data-audit-skip
        aria-label={t("certs.paper.label", { title: course.title, date: issued })}
        className="relative flex aspect-[1.414] flex-col items-center overflow-hidden rounded-2xl px-5 pb-3 pt-4 text-center shadow-[inset_0_0_0_1px_#eadfb9,inset_0_0_0_7px_#fffdf6,inset_0_0_0_8px_#e9d9a0,0_14px_30px_rgba(120,90,20,.14)]"
        style={{ background: "radial-gradient(90% 70% at 50% 0%, #fef9c3 0%, transparent 70%), repeating-linear-gradient(45deg, rgba(161,98,7,.035) 0 2px, transparent 2px 9px), linear-gradient(160deg, #fffdf6, #fff8e7)" }}
      >
        <span aria-hidden className="flex items-center gap-1.5 text-[11.5px] font-extrabold text-brand"><i className="size-[15px] rounded-[5px] bg-brand" />cinx</span>
        <small aria-hidden className="mt-[7px] text-[9px] font-extrabold tracking-[.18em] text-[#a16207]">{t("certs.paper.kind")}</small>
        <span aria-hidden className="mt-[7px] text-[10px] font-semibold text-[#78716c]">{t("certs.paper.certifies")}</span>
        <b aria-hidden className="mt-0.5 border-b-[1.5px] border-[#e9d9a0] px-4 pb-[3px] text-[21px] font-extrabold italic leading-tight tracking-[-0.01em] text-ink">{learnerName}</b>
        <span aria-hidden className="mt-[7px] text-[10px] font-semibold text-[#78716c]">{t("certs.paper.completed")}</span>
        <h4 aria-hidden className="m-0 mt-[3px] text-sm font-extrabold leading-snug tracking-[-0.01em] text-[#1c1917] [text-wrap:balance]">{course.title}</h4>
        <span aria-hidden className="mt-auto grid w-full grid-cols-[1fr_auto_1fr] items-end gap-2.5 text-[9.5px] font-semibold leading-snug text-[#78716c]">
          <span className="text-left">
            <b className="mb-[3px] block border-b border-[#d6c89a] pb-[3px] text-[11px] font-extrabold text-[#1c1917]">{issued}</b>
            {t("certs.paper.issuedOn")}{course.avgScore != null ? t("certs.paper.score", { score: round1(course.avgScore) }) : ""}
          </span>
          <span className="grid size-[46px] place-items-center rounded-full text-on-pop shadow-[0_0_0_3px_#fffdf6,0_0_0_4px_#d9c98f,0_6px_14px_rgba(0,0,0,.18)]" style={{ background: "conic-gradient(from 0deg, #a3e635, #65a30d, #a3e635, #65a30d, #a3e635)" }}>
            <Award className="size-[21px]" />
          </span>
          <span className="text-right">
            <b className="mb-[3px] block truncate border-b border-[#d6c89a] pb-[3px] text-xs font-bold italic text-[#44403c]">{course.instructor?.name ?? ""}</b>
            {t("certs.paper.instructor")}
          </span>
        </span>
        <span aria-hidden className="mt-[5px] text-[8.5px] font-bold tracking-[.08em] text-[#a8a29e]">{t("certs.paper.code", { code: verificationCode(certificate.id) })}</span>
      </div>
      {url ? (
        <span className="flex gap-2">
          <a href={url} download target="_blank" rel="noreferrer" className="inline-flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink text-[12.5px] font-extrabold text-white hover:opacity-90">
            <Download aria-hidden className="size-3.5" />{t("certs.download")}
          </a>
          <button type="button" onClick={() => void copy()} className="inline-flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface text-[12.5px] font-extrabold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
            <Link2 aria-hidden className="size-3.5" />{t("certs.copy")}
          </button>
        </span>
      ) : null}
    </div>
  );
}
