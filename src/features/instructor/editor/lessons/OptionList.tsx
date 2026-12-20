import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { inputClass } from "../ui/field-classes";
import { newOption } from "./option-draft";

export interface OptionDraft {
  key: string;
  /** the server's id of an existing option, so an update merges instead of recreating */
  id?: string;
  text: string;
  correct: boolean;
  /** matching: the right-hand side */
  match: string;
}

export type OptionMode = "single" | "multi" | "short" | "ordering" | "matching";


interface OptionListProps {
  mode: OptionMode;
  options: OptionDraft[];
  onChange: (options: OptionDraft[]) => void;
  /** the fewest rows the list may shrink to */
  min?: number;
  labelPrefix: string;
  disabled?: boolean;
}

/** A question's answers in the shape of its type: ticks, accepted texts, an order, or pairs. */
export function OptionList({ mode, options, onChange, min = 2, labelPrefix, disabled }: OptionListProps) {
  const { t } = useTranslation("studio");
  const patch = (key: string, change: Partial<OptionDraft>) => onChange(options.map((o) => (o.key === key ? { ...o, ...change } : o)));
  const tick = (key: string) => onChange(options.map((o) => (mode === "single" ? { ...o, correct: o.key === key } : o.key === key ? { ...o, correct: !o.correct } : o)));
  const move = (index: number, dir: -1 | 1) => {
    const next = options.slice();
    [next[index], next[index + dir]] = [next[index + dir], next[index]];
    onChange(next);
  };

  return (
    <div>
      {options.map((o, index) => (
        <div key={o.key} className={cn("mb-2 grid items-center gap-2.5", mode === "matching" ? "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" : "grid-cols-[22px_minmax(0,1fr)_auto]")}>
          {mode === "single" || mode === "multi" ? (
            <button
              type="button"
              role={mode === "single" ? "radio" : "checkbox"}
              aria-checked={o.correct}
              aria-label={t("editor.quiz.q.correct", { n: index + 1 })}
              disabled={disabled}
              onClick={() => tick(o.key)}
              className="group/tick -m-0.75 grid size-6 place-items-center rounded-sm"
            >
              <span className={cn("grid size-4.5 place-items-center rounded-sm", o.correct ? "bg-ok text-white" : "ring-2 ring-inset ring-line-strong group-hover/tick:ring-fg-subtle")}>
                  {o.correct ? <Check aria-hidden className="size-[11px]" strokeWidth={3} /> : null}
              </span>
            </button>
          ) : mode === "matching" ? null : (
            <span aria-hidden className="text-center text-xs font-medium text-fg-subtle">{index + 1}</span>
          )}
          <input
            value={o.text}
            maxLength={2000}
            disabled={disabled}
            onChange={(e) => patch(o.key, { text: e.target.value })}
            placeholder={`${labelPrefix} ${index + 1}`}
            aria-label={`${labelPrefix} ${index + 1}`}
            className={inputClass(false, "min-h-[38px]")}
          />
          {mode === "matching" ? (
            <input value={o.match} maxLength={2000} disabled={disabled} onChange={(e) => patch(o.key, { match: e.target.value })} placeholder={t("editor.quiz.q.matchWith", { n: index + 1 })} aria-label={t("editor.quiz.q.matchWith", { n: index + 1 })} className={inputClass(false, "min-h-[38px]")} />
          ) : null}
          <span className="flex">
            {mode === "ordering" ? (
              <>
                <button type="button" disabled={disabled || index === 0} onClick={() => move(index, -1)} aria-label={t("editor.quiz.q.moveUp", { n: index + 1 })} className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft disabled:opacity-40 [&_svg]:size-4"><ArrowUp aria-hidden /></button>
                <button type="button" disabled={disabled || index === options.length - 1} onClick={() => move(index, 1)} aria-label={t("editor.quiz.q.moveDown", { n: index + 1 })} className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft disabled:opacity-40 [&_svg]:size-4"><ArrowDown aria-hidden /></button>
              </>
            ) : null}
            <button type="button" disabled={disabled || options.length <= min} onClick={() => onChange(options.filter((x) => x.key !== o.key))} aria-label={t("editor.quiz.q.removeOption", { n: index + 1 })} className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-bad disabled:opacity-40 [&_svg]:size-4"><Trash2 aria-hidden /></button>
          </span>
        </div>
      ))}
      <button type="button" disabled={disabled} onClick={() => onChange([...options, newOption()])} className={cn("inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline [&_svg]:size-3.5", "min-h-7 rounded-sm px-1 -mx-1 text-sm")}>
        <Plus aria-hidden />
        {t("editor.vq.addOption")}
      </button>
    </div>
  );
}
