import { useEffect, useRef, useState } from "react";
import { ListFilter, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { COURSE_LIFECYCLES, COURSE_ROLES, type CategoryResponse, type CourseLifecycle, type CourseRole } from "@/shared/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";

export interface CourseFilters {
  q: string;
  lifecycle: CourseLifecycle[];
  role: CourseRole[];
  categoryId: string;
}

interface CourseFilterBarProps {
  value: CourseFilters;
  categories: CategoryResponse[];
  onChange: (patch: Partial<CourseFilters>) => void;
  onClear: () => void;
}

const fchip = "inline-flex h-[30px] items-center gap-1.5 rounded-lg bg-soft pl-2.5 pr-1 text-[12.5px] font-medium text-fg [&_b]:font-semibold";
const group = "mb-1 mt-2 px-1 text-[11px] font-bold uppercase tracking-[.06em] text-fg-subtle first:mt-0";
const option = "flex h-8 min-w-0 cursor-pointer items-center gap-2.5 rounded-md px-1.5 text-[13px] font-medium text-fg hover:bg-soft";

function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/**
 * The filter row (YouTube's "Lọc"): the filter button opens the properties (Trạng thái, Vai trò, Danh mục), each active
 * filter is a removable chip, and typing searches the title (300 ms after the last key, or on Enter).
 */
export function CourseFilterBar({ value, categories, onChange, onClear }: CourseFilterBarProps) {
  const { t } = useTranslation("studio");
  const [draft, setDraft] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const category = categories.find((c) => c.id === value.categoryId);
  const active = value.lifecycle.length > 0 || value.role.length > 0 || Boolean(value.categoryId) || Boolean(value.q);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function type(text: string) {
    setDraft(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => onChange({ q: text.trim() }), 300);
  }

  /** Enter or leaving the field turns the text into the "Tên có" chip. */
  function commit() {
    window.clearTimeout(timer.current);
    if (draft.trim() !== value.q) onChange({ q: draft.trim() });
    setDraft("");
  }

  const chip = (label: string, onRemove: () => void) => (
    <span className={fchip}>
      <span>{label}</span>
      <button type="button" onClick={onRemove} aria-label={t("courses.filter.remove", { v: label })} className="-mr-0.5 grid size-6 place-items-center rounded text-fg-subtle hover:bg-surface hover:text-fg [&_svg]:size-[13px]">
        <X aria-hidden />
      </button>
    </span>
  );

  return (
    <div className="flex min-h-12 flex-wrap items-center gap-2 border-b border-line py-1.5">
      <Popover>
        <PopoverTrigger
          aria-label={t("courses.filter.open")}
          title={t("courses.filter.open")}
          className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 data-[state=open]:bg-soft [&_svg]:size-[18px]"
        >
          <ListFilter aria-hidden />
        </PopoverTrigger>
        <PopoverContent className="w-[280px] rounded-xl border-line p-2.5 font-learn shadow-[0_12px_28px_rgba(20,19,43,.14)]">
          <fieldset className="m-0 border-0 p-0">
            <legend className={group}>{t("courses.filter.groupStatus")}</legend>
            {COURSE_LIFECYCLES.map((l) => (
              <label key={l} className={option}>
                <input type="checkbox" checked={value.lifecycle.includes(l)} onChange={() => onChange({ lifecycle: toggle(value.lifecycle, l) })} className="size-4 rounded border-line-strong text-brand focus:ring-brand/30" />
                {t(`courses.lifecycle.${l}`)}
              </label>
            ))}
          </fieldset>
          <fieldset className="m-0 mt-2 border-0 p-0">
            <legend className={group}>{t("courses.filter.groupRole")}</legend>
            {COURSE_ROLES.map((r) => (
              <label key={r} className={option}>
                <input type="checkbox" checked={value.role.includes(r)} onChange={() => onChange({ role: toggle(value.role, r) })} className="size-4 rounded border-line-strong text-brand focus:ring-brand/30" />
                {t(`courses.role.${r}`)}
              </label>
            ))}
          </fieldset>
          {categories.length ? (
            <fieldset className="m-0 mt-2 min-w-0 border-0 p-0">
              <legend className={group}>{t("courses.filter.groupCategory")}</legend>
              <div className="max-h-[200px] min-w-0 overflow-y-auto">
                <label className={option}>
                  <input type="radio" name="course-category" checked={!value.categoryId} onChange={() => onChange({ categoryId: "" })} className="size-4 border-line-strong text-brand focus:ring-brand/30" />
                  {t("courses.filter.anyCategory")}
                </label>
                {categories.flatMap(({ id, name }) =>
                  id
                    ? [
                        <label key={id} className={option}>
                          <input type="radio" name="course-category" checked={value.categoryId === id} onChange={() => onChange({ categoryId: id })} className="size-4 border-line-strong text-brand focus:ring-brand/30" />
                          <span className="truncate">{name}</span>
                        </label>,
                      ]
                    : [],
                )}
              </div>
            </fieldset>
          ) : null}
        </PopoverContent>
      </Popover>
      {value.lifecycle.length ? chip(t("courses.filter.status", { v: value.lifecycle.map((l) => t(`courses.lifecycle.${l}`)).join(", ") }), () => onChange({ lifecycle: [] })) : null}
      {value.role.length ? chip(t("courses.filter.role", { v: value.role.map((r) => t(`courses.role.${r}`)).join(", ") }), () => onChange({ role: [] })) : null}
      {value.categoryId ? chip(t("courses.filter.category", { v: category?.name ?? "…" }), () => onChange({ categoryId: "" })) : null}
      {value.q && !draft ? chip(t("courses.filter.name", { v: value.q }), () => onChange({ q: "" })) : null}
      <input
        value={draft}
        onChange={(e) => type(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape" && draft) {
            e.preventDefault();
            setDraft("");
            window.clearTimeout(timer.current);
            onChange({ q: "" });
          }
        }}
        placeholder={active ? undefined : t("courses.filter.placeholder")}
        aria-label={t("courses.filter.placeholder")}
        className="h-8 min-w-[160px] flex-1 truncate border-0 bg-transparent p-0 text-[13.5px] font-normal text-fg placeholder:text-fg-subtle focus:ring-0"
      />
      {active ? (
        <button type="button" onClick={() => { setDraft(""); onClear(); }} className="inline-flex min-h-6 items-center text-[12.5px] font-semibold text-brand hover:underline">
          {t("courses.filter.clear")}
        </button>
      ) : null}
    </div>
  );
}
