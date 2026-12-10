import { useState } from "react";
import { BookOpen, Check, ChevronDown, Library } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { ctl } from "../ui/classes";

export interface CertCourseOption {
  courseId: string;
  title: string;
  thumbnailUrl: string | null;
  /** requests waiting in this course; 0 is shown as a dash */
  pending: number;
}

interface CourseFilterMenuProps {
  courses: CertCourseOption[];
  /** the chosen course id; undefined is "Tất cả khoá" */
  value?: string;
  onChange: (courseId?: string) => void;
}

/** The course filter: "Tất cả khoá" or one managed course, each with the requests waiting in it. */
export function CourseFilterMenu({ courses, value, onChange }: CourseFilterMenuProps) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const chosen = courses.find((c) => c.courseId === value);
  const total = courses.reduce((sum, c) => sum + c.pending, 0);

  const pick = (courseId?: string) => {
    setOpen(false);
    onChange(courseId);
  };
  const item = "grid h-11 w-full grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[13.5px] font-semibold hover:bg-soft";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={t("certPage.course.label")} className={cn(ctl, "h-9 max-w-[320px] gap-2 pl-3.5 pr-3 data-[state=open]:shadow-[inset_0_0_0_1px_var(--color-ink)]")}>
        <Library aria-hidden />
        <span className="truncate">{chosen?.title ?? t("certPage.course.all")}</span>
        {!chosen && courses.length ? <small className="text-[12.5px] font-semibold text-fg-subtle">{courses.length}</small> : null}
        <ChevronDown aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-[360px] rounded-[14px] border-line p-1.5 font-learn shadow-[0_18px_50px_-12px_rgba(20,20,40,.28)]">
        <button type="button" onClick={() => pick(undefined)} className={item}>
          {!value ? <Check aria-hidden className="size-4 text-brand" /> : <span aria-hidden />}
          <span className="truncate">{t("certPage.course.all")}</span>
          <b className="text-xs font-bold text-fg-subtle tabular-nums">{total || "—"}</b>
        </button>
        {courses.map((c) => (
          <button key={c.courseId} type="button" onClick={() => pick(c.courseId)} className={item} title={c.title}>
            {value === c.courseId ? <Check aria-hidden className="size-4 text-brand" /> : <BookOpen aria-hidden className="size-4 text-fg-subtle opacity-0" />}
            <span className="truncate">{c.title}</span>
            <b className={cn("text-xs font-bold tabular-nums", c.pending ? "text-brand" : "text-fg-subtle")}>{c.pending || "—"}</b>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
