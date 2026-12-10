import { Link } from "react-router";
import { Check, CircleX, Hourglass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { MyCourse } from "@/shared/types/my-learning";
import { courseState, dayMonth } from "../../lib/my-learning-data";

interface CertificateRequestRowProps {
  /** a course whose certificate is PENDING or REJECTED */
  course: MyCourse;
  onReapply?: () => void;
  busy?: boolean;
}

/** A certificate request that is not issued: pending with its steps, or refused with the reason, Vào khoá and Gửi lại. */
export function CertificateRequestRow({ course, onReapply, busy = false }: CertificateRequestRowProps) {
  const { t } = useTranslation("myLearning");
  const certificate = course.certificate!;
  const refused = certificate.status === "REJECTED";

  return (
    <div className={cn(
      "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 rounded-[18px] px-4 py-3.5 max-sm:grid-cols-[auto_minmax(0,1fr)]",
      refused ? "bg-[linear-gradient(90deg,#fff5f5,var(--color-surface)_55%)] shadow-[0_0_0_1px_#fecaca]" : "bg-surface shadow-[0_0_0_1px_var(--color-line)]",
    )}>
      <span aria-hidden className={cn("grid size-[42px] place-items-center rounded-[13px] [&_svg]:size-5", refused ? "bg-[#fee2e2] text-[#b91c1c]" : "bg-[#fef3c7] text-warn-strong")}>
        {refused ? <CircleX /> : <Hourglass />}
      </span>
      <span className="flex min-w-0 flex-col gap-[5px]">
        <b className="truncate text-sm font-extrabold leading-snug text-fg">{course.title}</b>
        {refused ? (
          <span className="text-xs font-semibold leading-snug text-[#991b1b]">
            {certificate.rejectionReason ? t("certs.reason", { reason: certificate.rejectionReason }) : t("certs.noReason")}
          </span>
        ) : (
          <ol className="m-0 flex list-none flex-wrap items-center gap-[5px] p-0 text-[11px] font-bold leading-none text-[#92400e]">
            <Step done label={t("certs.steps.studied")} />
            <Line />
            <Step done label={t("certs.steps.sent", { date: certificate.requestedAt ? dayMonth(certificate.requestedAt) : "" })} />
            <Line />
            <Step current label={t("certs.steps.review")} />
            <Line off />
            <Step label={t("certs.steps.issue")} />
          </ol>
        )}
      </span>
      {refused ? (
        <span className="flex gap-2 max-sm:col-span-2 max-sm:justify-end">
          <Link to={`/courses/${course.courseId}`} state={courseState(course)} className="inline-flex h-9 items-center whitespace-nowrap rounded-[11px] bg-surface px-3.5 text-[12.5px] font-extrabold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
            {t("certs.openCourse")}
          </Link>
          <button type="button" disabled={busy} onClick={onReapply} className="inline-flex h-9 items-center whitespace-nowrap rounded-[11px] bg-ink px-3.5 text-[12.5px] font-extrabold text-white hover:opacity-90 disabled:opacity-60">
            {t("certs.reapply")}
          </button>
        </span>
      ) : (
        <span className="text-right text-xs font-semibold leading-snug text-fg-subtle max-sm:hidden">{t("certs.usually")}</span>
      )}
    </div>
  );
}

function Step({ label, done, current }: { label: string; done?: boolean; current?: boolean }) {
  return (
    <li className="flex items-center gap-[5px] whitespace-nowrap" aria-current={current ? "step" : undefined}>
      <i aria-hidden className={cn(
        "grid size-4 shrink-0 place-items-center rounded-full",
        done ? "bg-ok text-white" : current ? "bg-[#fde68a] text-[#92400e] shadow-[0_0_0_3px_#fef3c7]" : "bg-[#e7e5e4]",
      )}>
        {done ? <Check className="size-2.5" /> : current ? <Hourglass className="size-2.5" /> : null}
      </i>
      {label}
    </li>
  );
}

function Line({ off }: { off?: boolean }) {
  return <li aria-hidden className={cn("h-0.5 w-[18px]", off ? "bg-[#e7e5e4]" : "bg-[#fcd34d]")} />;
}
