import { focusOnMount } from "../editor/lib/focus-on-mount";
import { useState } from "react";
import { BookOpen, ChevronDown, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InboxCourse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";

interface CoursePickerProps {
  courses: InboxCourse[];
  /** "all" or a courseId */
  selected: string;
  onSelect: (course: string) => void;
  /** counters hidden (loading, error) */
  hideCounts?: boolean;
}

const CHIPS = 4;

function Thumb({ src, className }: { src: string | null; className?: string }) {
  return src ? (
    <img src={src} alt="" className={cn("shrink-0 object-cover", className)} />
  ) : (
    <span aria-hidden className={cn("grid shrink-0 place-items-center bg-soft text-fg-subtle [&_svg]:size-3", className)}><BookOpen /></span>
  );
}

/**
 * The course row of Hộp việc (D77): Tất cả, the four courses with the most work (a selected course outside them
 * takes the last chip), then "+N khoá" with a searchable list; courses with nothing to do sit greyed at its bottom.
 */
export function CoursePicker({ courses, selected, onSelect, hideCounts = false }: CoursePickerProps) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const total = courses.reduce((sum, c) => sum + c.waiting, 0);
  const withWork = courses.filter((c) => c.waiting > 0);
  let chips = withWork.slice(0, CHIPS);
  const picked = courses.find((c) => c.courseId === selected);
  if (picked && !chips.includes(picked)) chips = [...chips.slice(0, CHIPS - 1), picked];
  if (!chips.length && courses.length) chips = courses.slice(0, Math.min(CHIPS, courses.length));
  const rest = courses.filter((c) => !chips.includes(c));
  const q = query.trim().toLowerCase();
  const match = (c: InboxCourse) => !q || c.title.toLowerCase().includes(q);
  const restWork = rest.filter((c) => c.waiting > 0 && match(c));
  const restIdle = rest.filter((c) => c.waiting === 0 && match(c));

  const chip = (current: boolean) =>
    cn(
      "inline-flex h-[34px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-1.5 pr-3 text-[13px] font-bold transition-colors",
      current ? "bg-ink text-white" : "bg-surface text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-fg",
    );
  const count = (n: number, current: boolean) =>
    hideCounts ? null : <b className={cn("text-xs font-extrabold", current ? "text-[#d9f99d]" : "text-fg-subtle")}>{n}</b>;

  function pick(course: string) {
    setOpen(false);
    setQuery("");
    onSelect(course);
  }

  const row = (c: InboxCourse) => (
    <button
      key={c.courseId}
      type="button"
      onClick={() => pick(c.courseId)}
      className={cn("grid h-[38px] w-full grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg px-2 text-left text-[13px] font-bold hover:bg-soft", c.waiting ? "text-ink" : "text-fg-subtle")}
    >
      <Thumb src={c.thumbnailUrl} className={cn("size-[26px] rounded-[7px]", !c.waiting && "opacity-60 grayscale")} />
      <span className="truncate">{c.title}</span>
      <b className={cn("text-xs font-extrabold", c.waiting ? "text-brand" : "text-fg-subtle")}>{c.waiting || "—"}</b>
    </button>
  );

  return (
    <nav
      aria-label={t("inbox.courses")}
      // a chip barely peeking at the edge counts as visible to the browser, so focus would stay under the actions beside
      onFocus={(e) => { if (e.currentTarget.contains(e.target)) e.target.scrollIntoView({ block: "nearest", inline: "nearest" }); }}
      className="flex min-w-0 items-center gap-1.5 overflow-x-auto py-1 max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-16px),transparent)]"
    >
      <button type="button" aria-current={selected === "all" ? "true" : undefined} onClick={() => onSelect("all")} className={cn(chip(selected === "all"), "pl-3")}>
        {t("inbox.all")} {count(total, selected === "all")}
      </button>
      {chips.map((c) => {
        const current = selected === c.courseId;
        return (
          <button key={c.courseId} type="button" aria-current={current ? "true" : undefined} onClick={() => onSelect(c.courseId)} className={chip(current)} title={c.title}>
            <Thumb src={c.thumbnailUrl} className="size-6 rounded-full" />
            <span className="max-w-[190px] truncate">{c.title}</span>
            {count(c.waiting, current)}
          </button>
        );
      })}
      {rest.length ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger className={cn(chip(false), "px-3 data-[state=open]:text-ink data-[state=open]:shadow-[inset_0_0_0_1px_var(--color-ink)] [&_svg]:size-3.5")}>
            {t("inbox.more", { n: rest.length })}
            <ChevronDown aria-hidden />
          </PopoverTrigger>
          <PopoverContent aria-label={t("inbox.pickCourse")} className="w-[340px] rounded-[14px] border-line p-2.5 font-learn shadow-[0_18px_50px_-12px_rgba(20,20,40,.28)]">
            <label className="mb-1.5 flex h-9 items-center gap-2 rounded-[10px] px-2.5 shadow-[inset_0_0_0_1px_var(--color-line)] [&_svg]:size-[15px] [&_svg]:text-fg-subtle">
              <Search aria-hidden />
              <input
                ref={focusOnMount}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("inbox.searchCourses", { n: courses.length })}
                aria-label={t("inbox.searchCourses", { n: courses.length })}
                className="w-full border-0 bg-transparent p-0 text-[13px] font-medium focus:ring-0"
              />
            </label>
            <div className="max-h-[360px] overflow-y-auto">
              {restWork.length ? (
                <>
                  <div className="mx-1.5 mb-1 mt-2.5 flex justify-between text-[11px] font-extrabold uppercase tracking-[.06em] text-fg-subtle">
                    {t("inbox.withWork")}<span>{restWork.length}</span>
                  </div>
                  {restWork.map(row)}
                </>
              ) : null}
              {restIdle.length ? (
                <>
                  <div className="mx-1.5 mb-1 mt-2.5 flex justify-between text-[11px] font-extrabold uppercase tracking-[.06em] text-fg-subtle">
                    {t("inbox.noWork")}<span>{restIdle.length}</span>
                  </div>
                  {restIdle.map(row)}
                </>
              ) : null}
              {!restWork.length && !restIdle.length ? <p className="m-0 px-2 py-3 font-learn text-[13px] font-medium text-fg-subtle">{t("inbox.noCourseMatch")}</p> : null}
            </div>
          </PopoverContent>
        </Popover>
      ) : null}
    </nav>
  );
}
