import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChartColumn, ListChecks, ListPlus, LoaderCircle, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AssignmentCriterion } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { clamp, parseDecimal, score } from "../../lib/studio-format";
import { btn, field, label } from "../../ui/classes";
import { Kbd } from "../../ui/StudioBits";
import { withAutoTotal, type GradeDraft, type GradeMode } from "./grade-draft";
import { ScoreStepper } from "./ScoreStepper";
import { TemplateChips } from "./Templates";

interface GradingSheetProps {
  /** empty means Chấm nhanh by default */
  criteria: AssignmentCriterion[];
  value: GradeDraft;
  onChange: (draft: GradeDraft) => void;
  /** "Lưu & bài tiếp" / ↵ */
  onSave: () => void;
  /** "Để sau" */
  onSkip: () => void;
  saving?: boolean;
  error?: string | null;
  /** the 409 notice (graded elsewhere) */
  notice?: ReactNode;
  /** "Tiếp theo: Phan Quốc Bảo · nộp 1 ngày trước" */
  nextLabel?: string;
  /** "Thêm tiêu chí cho đề" */
  onEditCriteria?: () => void;
  /** the inline criteria editor, when open */
  criteriaEditor?: ReactNode;
  /** "Đề này: 1 bài đã chấm · TB 8,5" */
  stats?: string;
  /** "Gợi ý chấm (AI)", when the assistant may grade here */
  assist?: ReactNode;
}

const QUICK_KEYS = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

/** A number field that keeps what is typed ("8," on the way to "8,5") and shows the formatted value otherwise. */
function DecimalInput({ value, onValue, className, ...rest }: { value: number | null; onValue: (v: number | null) => void; className?: string; "aria-label"?: string; placeholder?: string }) {
  const { i18n } = useTranslation();
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      {...rest}
      value={text ?? (value === null ? "" : score(value, i18n.language))}
      inputMode="decimal"
      onChange={(e) => {
        setText(e.target.value);
        const v = parseDecimal(e.target.value);
        onValue(v === null ? null : clamp(v, 0, 10));
      }}
      onBlur={() => setText(null)}
      className={className}
    />
  );
}

/** Phiếu chấm (sg-studio .sheet): Theo tiêu chí ⇄ Chấm nhanh, steppers, bonus/penalty, the total, comment and templates. */
export function GradingSheet(props: GradingSheetProps) {
  const { criteria, value, onChange, onSave, onSkip, saving = false, error = null, notice, nextLabel, onEditCriteria, criteriaEditor, stats, assist } = props;
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  // lift the floating assistant launcher above the action bar, as the profile's SaveBar does
  useEffect(() => {
    document.body.dataset.fabLift = "";
    return () => { delete document.body.dataset.fabLift; };
  }, []);
  const change = (patch: Partial<GradeDraft>) => onChange(withAutoTotal({ ...value, ...patch }));

  function setMode(mode: GradeMode) {
    if (mode === value.mode) return;
    change({ mode, totalTouched: mode === "quick" ? value.totalTouched : false });
  }

  // ↵ saves unless focus is in the comment (or on a button, which keeps its own ↵); ⌘↵ is handled by the tool
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Enter" || event.metaKey || event.ctrlKey || event.shiftKey || event.nativeEvent.isComposing) return;
    const target = event.target as HTMLElement;
    if (target.tagName === "TEXTAREA" || target.tagName === "BUTTON" || target.tagName === "A" || target.closest("[data-criteria-editor]")) return;
    event.preventDefault();
    onSave();
  }

  const modeButton = (mode: GradeMode, text: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={value.mode === mode}
      onClick={() => setMode(mode)}
      className={cn("h-[26px] rounded-md px-2.5 text-xs font-bold", value.mode === mode ? "bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-fg-muted")}
    >
      {text}
    </button>
  );

  return (
    <aside aria-label={t("grade.sheet")} className="flex min-h-0 min-w-0 flex-col bg-surface shadow-[-1px_0_0_var(--color-line)] max-lg:shadow-[0_-1px_0_var(--color-line)]">
  <div role="presentation" onKeyDown={onKeyDown} className="contents">
      {/* the form scrolls; the action bar below is its own row, so it never covers a field */}
      <div
        // a field peeking at the bottom edge counts as visible to the browser, so focus would stay under the action bar
        onFocus={(e) => e.target.scrollIntoView({ block: "nearest" })}
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4 max-lg:flex-none max-lg:overflow-visible"
      >
      <div className="flex items-center justify-between">
        <small className={label}>{t("grade.sheet")}</small>
        <span role="radiogroup" aria-label={t("grade.modeLabel")} className="flex rounded-lg bg-soft p-0.5">
          {modeButton("criteria", t("grade.byCriteria"))}
          {modeButton("quick", t("grade.quick"))}
        </span>
      </div>

      {notice}
      {assist}

      {value.mode === "quick" ? (
        <div className="grid gap-3">
          <label className="flex flex-wrap items-baseline gap-1 rounded-xl p-3.5 shadow-[inset_0_0_0_1.5px_var(--color-brand)]">
            <span className="sr-only">{t("grade.total")}</span>
            <DecimalInput
              value={value.total}
              placeholder="—"
              onValue={(v) => onChange({ ...value, total: v, totalTouched: true })}
              className="w-20 border-0 bg-transparent p-0 text-[34px] font-extrabold leading-none tabular-nums focus:ring-0"
            />
            <span className="text-[15px] font-bold text-fg-subtle">/10</span>
            <small className="ml-auto text-[11.5px] font-medium text-fg-subtle">{t("grade.quickHint")}</small>
          </label>
          <div role="group" aria-label={t("grade.quick")} className="grid grid-cols-6 gap-[3px] sm:grid-cols-11 lg:grid-cols-6">
            {QUICK_KEYS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={value.total === n}
                onClick={() => onChange({ ...value, total: n, totalTouched: true })}
                className={cn(
                  "h-8 rounded-[7px] text-[11.5px] font-extrabold tabular-nums shadow-[inset_0_0_0_1px_var(--color-line)]",
                  value.total === n ? "bg-brand text-on-brand shadow-none" : "hover:bg-soft",
                )}
              >
                {score(n, lang)}
              </button>
            ))}
          </div>
          {criteria.length === 0 && !criteriaEditor ? (
            <p className="m-0 flex flex-wrap items-center gap-1.5 text-xs font-medium text-fg-subtle [&>svg]:size-3.5">
              <ListChecks aria-hidden />
              {t("grade.noCriteria")} ·
              <button type="button" disabled={!onEditCriteria} title={onEditCriteria ? undefined : t("editor.assignment.criteriaLocked")} onClick={onEditCriteria} className="inline-flex min-h-6 items-center font-bold text-brand hover:underline">{t("grade.addCriteria")}</button>
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <div className="grid">
            {criteria.length === 0 ? <p className="m-0 py-2 text-xs font-medium text-fg-subtle">{t("grade.noCriteria")}</p> : null}
            {criteria.map((c) => (
              <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto_28px] items-center gap-2 border-b border-line py-[9px]">
                <div className="min-w-0">
                  <b className="block text-[13px] font-bold leading-snug">{c.title}</b>
                  {c.description ? <small className="text-[11.5px] font-medium leading-snug text-fg-subtle">{c.description}</small> : null}
                  {value.aiReasons?.[c.id] ? (
                    <small className="mt-1 block rounded-md bg-soft px-2 py-1 text-[11.5px] font-medium leading-snug text-fg-muted">
                      <b className="font-bold text-brand">{t("grade.aiReason")}</b> {value.aiReasons[c.id]}
                    </small>
                  ) : null}
                </div>
                <ScoreStepper value={value.scores[c.id] ?? 0} min={0} max={c.maxPoints} label={c.title} onChange={(v) => change({ scores: { ...value.scores, [c.id]: v } })} />
                <em className="text-[12.5px] font-bold not-italic text-fg-subtle">/{score(c.maxPoints, lang)}</em>
              </div>
            ))}
            {value.adjustments.map((a, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_28px] items-center gap-2 border-b border-line py-[9px]">
                <input
                  value={a.reason}
                  maxLength={255}
                  onChange={(e) => change({ adjustments: value.adjustments.map((x, j) => (j === i ? { ...x, reason: e.target.value } : x)) })}
                  placeholder={t("grade.adjustReason")}
                  aria-label={t("grade.adjustReasonLabel", { n: i + 1 })}
                  className={cn(field, "h-8 py-1 text-[12.5px]")}
                />
                <ScoreStepper
                  value={a.points}
                  min={-10}
                  max={10}
                  label={t("grade.adjustPointsLabel", { n: i + 1 })}
                  tone={a.points >= 0 ? "bonus" : "penalty"}
                  onChange={(v) => change({ adjustments: value.adjustments.map((x, j) => (j === i ? { ...x, points: v } : x)) })}
                />
                <button
                  type="button"
                  onClick={() => change({ adjustments: value.adjustments.filter((_, j) => j !== i) })}
                  aria-label={t("grade.adjustRemove", { n: i + 1 })}
                  className="grid size-7 place-items-center rounded-md text-fg-subtle hover:bg-soft [&_svg]:size-3.5"
                >
                  <X />
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 [&_button]:inline-flex [&_button]:min-h-6 [&_button]:items-center [&_button]:gap-[5px] [&_button]:text-xs [&_button]:font-bold [&_button]:text-brand [&_svg]:size-3.5">
            <button type="button" onClick={() => change({ adjustments: [...value.adjustments, { points: 0.5, reason: "" }] })}>
              <Plus aria-hidden />
              {t("grade.adjust")}
            </button>
            {criteriaEditor ? null : (
              <button type="button" disabled={!onEditCriteria} title={onEditCriteria ? undefined : t("editor.assignment.criteriaLocked")} onClick={onEditCriteria}>
                <ListPlus aria-hidden />
                {t("grade.addCriteria")}
              </button>
            )}
          </div>
          <label className="flex items-center justify-between rounded-[10px] bg-soft px-3 py-2.5 text-[13px] font-extrabold">
            <span>
              {t("grade.total")}
              <small className="mt-1 block text-[11px] font-medium text-fg-subtle">{t("grade.totalHint")}</small>
            </span>
            <span className="flex items-baseline gap-0.5 text-sm font-bold text-fg-subtle">
              <DecimalInput
                value={value.total}
                aria-label={t("grade.total")}
                onValue={(v) => onChange({ ...value, total: v, totalTouched: true })}
                className="w-14 border-0 bg-transparent p-0 text-right text-[30px] font-extrabold leading-none text-ink tabular-nums focus:ring-0"
              />
              /10
            </span>
          </label>
        </>
      )}

      {criteriaEditor ? <div data-criteria-editor>{criteriaEditor}</div> : null}

      <label className="grid gap-2">
        <small className={label}>{t("grade.feedback")}</small>
        <textarea
          value={value.feedback}
          maxLength={5000}
          rows={4}
          onChange={(e) => onChange({ ...value, feedback: e.target.value })}
          placeholder={t("grade.feedbackPlaceholder")}
          className={cn(field, "min-h-16 resize-y")}
        />
      </label>
      <TemplateChips kind="GRADE" current={value.feedback} onInsert={(content) => onChange({ ...value, feedback: value.feedback.trim() ? `${value.feedback.trimEnd()}\n${content}` : content })} />
      {stats ? (
        <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-fg-subtle [&>svg]:size-3.5">
          <ChartColumn aria-hidden />
          {stats}
        </p>
      ) : null}
      </div>

      <div className="flex flex-none flex-wrap gap-2 bg-surface px-4 py-3 shadow-[0_-1px_0_var(--color-line)] max-lg:sticky max-lg:bottom-0 max-lg:z-[1]">
        {error ? <p role="alert" className="m-0 basis-full text-xs font-bold text-bad">{error}</p> : null}
        <button type="button" onClick={onSkip} disabled={saving} className={btn("ghost")}>{t("common.later")}</button>
        <button type="button" onClick={onSave} disabled={saving || value.total === null} aria-busy={saving} className={btn("primary", "md", "flex-1")}>
          {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : <Check aria-hidden />}
          {t("grade.saveNext")}
          <Kbd className="max-sm:hidden bg-transparent text-white/85 shadow-[inset_0_0_0_1px_rgba(255,255,255,.35)]">↵</Kbd>
        </button>
        {nextLabel ? <small className="basis-full text-right text-[11.5px] font-medium text-fg-subtle">{nextLabel}</small> : null}
      </div>
  </div>
    </aside>
  );
}
