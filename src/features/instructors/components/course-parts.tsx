import type { ReactNode } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { courseLinkState } from "@/shared/lib/course-link";
import { cn } from "@/shared/lib/utils";
import type { CourseResponse } from "@/shared/types";
import { Badge } from "@/shared/ui/Badge";
import { Price } from "@/shared/ui/learn/CourseCard";
import { coursePricing } from "@/shared/lib/course-pricing";

/** Price, or "Miễn phí" for a free course, never "0đ". */
export function PriceTag({ course, large }: { course: CourseResponse; large?: boolean }) {
  const { t } = useTranslation("instructors");
  const free = coursePricing(course).effective === 0;
  return free ? <Badge tone="ok" className={cn(large && "h-7 px-2.5 text-sm")}>{t("v2.free")}</Badge> : <Price course={course} large={large} />;
}

/** The certificate, said the same way in the grid and the list. */
export function CertificateBadge({ course }: { course: CourseResponse }) {
  const { t } = useTranslation();
  return course.hasCertificate ? <Badge tone="brand" size="sm">{t("card.certificate")}</Badge> : null;
}

/** The title link; its ::after makes the whole card the target. */
export function CourseLink({ course, children, className }: { course: CourseResponse; children: ReactNode; className?: string }) {
  return (
    <Link viewTransition to={course.id ? `/courses/${course.id}` : "/courses"} state={courseLinkState(course)} className={cn("block min-h-6 outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-brand/40", className)}>
      {children}
    </Link>
  );
}
