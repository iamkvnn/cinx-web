import type { ReactNode } from "react";
import { Award, Check, CircleX, Hourglass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { MyCourse } from "@/shared/types/my-learning";

const pill = "inline-flex h-6 items-center gap-[5px] rounded-full px-[9px] text-[11px] font-extrabold tracking-[.02em] [&_svg]:size-3";

/** The finished-course pill: its certificate state, or plain "Đã xong". */
export function DonePill({ course, className }: { course: MyCourse; className?: string }) {
  const { t } = useTranslation("myLearning");
  const status = course.certificate?.status;
  if (status === "APPROVED") return <span className={cn(pill, "bg-[#dcfce7] text-ok-strong", className)}><Award aria-hidden />{t("course.pill.certified")}</span>;
  if (status === "PENDING") return <span className={cn(pill, "bg-[#fef3c7] text-warn-strong", className)}><Hourglass aria-hidden />{t("course.pill.pending")}</span>;
  if (status === "REJECTED") return <span className={cn(pill, "bg-[#fee2e2] text-[#b91c1c]", className)}><CircleX aria-hidden />{t("course.pill.rejected")}</span>;
  return <span className={cn(pill, "bg-[#dcfce7] text-ok-strong", className)}><Check aria-hidden />{t("course.pill.done")}</span>;
}

export function NewPill({ label, className }: { label: string; className?: string }) {
  return <span className={cn(pill, "bg-pop-subtle text-on-pop", className)}>{label}</span>;
}

export function DarkPill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn(pill, "bg-[rgba(14,12,40,.72)] text-white backdrop-blur-md", className)}>{children}</span>;
}
