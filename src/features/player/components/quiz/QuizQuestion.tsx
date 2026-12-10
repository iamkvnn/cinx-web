import { GripVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Select, SelectItem } from "@/shared/ui/Field";
import type { QuizSessionQuestionResponse } from "@/shared/types/learning";
import type { MatchingAnswer, QuizAnswer } from "./quiz-answers";

interface QuizQuestionProps {
  question: QuizSessionQuestionResponse;
  value: QuizAnswer | undefined;
  onChange: (value: QuizAnswer) => void;
}

/** One question with its own input by type: single, multi, short text / essay, matching, ordering. */
export function QuizQuestion({ question, value, onChange }: QuizQuestionProps) {
  const { t } = useTranslation("player");
  const list = Array.isArray(value) ? value.map((v) => (typeof v === "string" ? v : v.optionId)) : [];
  const options = question.options ?? [];
  const card = (on: boolean) => cn(
    "flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-[14px] px-3.5 text-left text-[14.5px] font-semibold leading-snug transition",
    on ? "bg-brand-subtle shadow-[inset_0_0_0_2px_var(--color-brand)]" : "shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft",
  );
  const letter = (i: number, on: boolean) => (
    <span className={cn("grid size-7 shrink-0 place-items-center rounded-[9px] text-[13px] font-extrabold", on ? "bg-brand text-on-brand" : "bg-soft text-fg-muted")}>{String.fromCodePoint(65 + i)}</span>
  );

  if (question.questionType === "MULTI_CHOICE") {
    return (
      <div role="group" className="grid grid-cols-2 gap-2.5 max-md:grid-cols-1">
        {options.map((o, i) => {
          const id = o.id || "";
          const on = list.includes(id);
          return (
            <button key={id} type="button" role="checkbox" aria-checked={on} onClick={() => onChange(on ? list.filter((x) => x !== id) : [...list, id])} className={card(on)}>
              {letter(i, on)}{o.optionText}
            </button>
          );
        })}
      </div>
    );
  }
  if (question.questionType === "SHORT_TEXT" || question.questionType === "ESSAY") {
    return (
      <textarea
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        rows={question.questionType === "ESSAY" ? 8 : 3}
        placeholder={t("quiz.typeAnswer")}
        className="w-full resize-y rounded-[14px] border-0 bg-canvas px-3.5 py-3 text-[14.5px] font-medium leading-normal text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
      />
    );
  }
  if (question.questionType === "MATCHING") {
    const matches = (Array.isArray(value) ? value : []).filter((v): v is MatchingAnswer[number] => typeof v === "object" && v !== null && "optionId" in v);
    const right = options.filter((o) => o.side === "RIGHT");
    return (
      <div className="flex flex-col gap-2.5">
        {options.filter((o) => o.side !== "RIGHT").map((o) => {
          const id = o.id || "";
          const current = matches.find((m) => m.optionId === id)?.matchText ?? "";
          return (
            <div key={id} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
              <span className="min-w-0 break-words rounded-xl bg-soft px-3 py-2.5 text-sm font-semibold">{o.optionText}</span>
              <span aria-hidden className="text-fg-subtle">→</span>
              <Select
                value={current}
                onValueChange={(v) => onChange([...matches.filter((m) => m.optionId !== id), { optionId: id, matchText: v }])}
                aria-label={o.optionText}
                placeholder={t("quiz.selectMatch")}
                className="h-11 min-w-0 rounded-xl text-sm font-semibold shadow-none ring-1 ring-inset ring-line-strong"
              >
                {right.filter((r) => r.optionText).map((r) => <SelectItem key={r.id} value={r.optionText || ""}>{r.optionText}</SelectItem>)}
              </Select>
            </div>
          );
        })}
      </div>
    );
  }
  if (question.questionType === "ORDERING") {
    const move = (from: number, to: number) => {
      if (to < 0 || to >= list.length || from === to) return;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      onChange(next);
    };
    return (
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {list.map((id, i) => (
          <li
            key={id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); move(Number.parseInt(e.dataTransfer.getData("text/plain"), 10), i); }}
            className="flex cursor-grab items-center gap-3 rounded-[14px] bg-surface px-3.5 py-3 shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] active:cursor-grabbing"
          >
            <GripVertical aria-hidden className="size-4 text-fg-subtle" />
            <span className="grid size-6 place-items-center rounded-full bg-soft text-xs font-extrabold">{i + 1}</span>
            <span className="text-sm font-semibold">{options.find((o) => (o.id || o.optionText) === id)?.optionText ?? id}</span>
            <span className="ml-auto flex gap-1">
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={t("quiz.moveUp")} className="size-7 rounded-full text-fg-subtle hover:bg-soft disabled:opacity-40">↑</button>
              <button type="button" onClick={() => move(i, i + 1)} disabled={i === list.length - 1} aria-label={t("quiz.moveDown")} className="size-7 rounded-full text-fg-subtle hover:bg-soft disabled:opacity-40">↓</button>
            </span>
          </li>
        ))}
      </ol>
    );
  }
  // single choice (and anything unknown)
  return (
    <div role="radiogroup" className="grid grid-cols-2 gap-2.5 max-md:grid-cols-1">
      {options.map((o, i) => {
        const id = o.id || "";
        const on = value === id;
        return (
          <button key={id} type="button" role="radio" aria-checked={on} onClick={() => onChange(id)} className={card(on)}>
            {letter(i, on)}{o.optionText}
          </button>
        );
      })}
    </div>
  );
}
