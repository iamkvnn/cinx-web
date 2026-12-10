import { ArrowDown, ArrowUp, Check, MoveRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { MatchingAnswer, QuizAnswer } from "@/features/player/components/quiz/quiz-answers";
import { cn } from "@/shared/lib/utils";
import type { QuizSessionQuestionResponse } from "@/shared/types/learning";
import type { ReviewAnswer } from "@/shared/types/review";
import { Button } from "@/shared/ui/Button";
import { Input, Select, SelectItem } from "@/shared/ui/Field";
import { Kbd } from "@/shared/ui/Kbd";

interface ReviewQuestionProps {
  question: QuizSessionQuestionResponse;
  value: QuizAnswer;
  onChange: (value: QuizAnswer) => void;
  /** once checked: the same rows turn into the answer, in place */
  result: ReviewAnswer | null;
  /** number keys pick an option (desktop) */
  keys?: boolean;
}

const parse = (raw: string | null | undefined): unknown => { if (!raw) return null; try { return JSON.parse(raw); } catch { return raw; } };
const asList = (raw: string | null | undefined) => { const v = parse(raw); return Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : JSON.stringify(x))) : []; };
const asMatches = (raw: string | null | undefined): MatchingAnswer => { const v = parse(raw); return Array.isArray(v) ? (v as MatchingAnswer) : []; };

/** Row tint after checking: right, chosen and wrong, or untouched. */
const mark = (state: "right" | "wrong" | "idle" | "on" | "off") => ({
  right: "bg-ok-subtle text-fg ring-1 ring-ok/40",
  wrong: "bg-bad-subtle text-fg ring-1 ring-bad/40",
  idle: "bg-surface text-fg-muted ring-1 ring-line",
  on: "bg-brand-subtle text-fg ring-2 ring-brand",
  off: "bg-surface text-fg ring-1 ring-line hover:bg-soft hover:ring-line-strong",
}[state]);

/**
 * A review question in every type, answered and then revealed on the same rows: the options a learner looked at turn
 * into the answer where they are, so nothing jumps. Choices show their number key; the key and "Vì sao" come from the
 * server's verdict.
 */
export function ReviewQuestion({ question, value, onChange, result, keys }: ReviewQuestionProps) {
  const { t } = useTranslation(["review", "player"]);
  const options = question.options ?? [];
  const list = Array.isArray(value) ? value.map((v) => (typeof v === "string" ? v : v.optionId)) : [];
  const right = asList(result?.correctAnswer);
  const locked = Boolean(result);
  const type = question.questionType ?? "SINGLE_CHOICE";

  if (type === "SINGLE_CHOICE" || type === "MULTI_CHOICE") {
    const multi = type === "MULTI_CHOICE";
    return (
      <div role={multi ? "group" : "radiogroup"} aria-label={question.questionText} className="grid gap-2 sm:grid-cols-2">
        {options.map((o, i) => {
          const id = o.id || "";
          const on = multi ? list.includes(id) : value === id;
          const state = !locked ? (on ? "on" : "off") : right.includes(id) ? "right" : on ? "wrong" : "idle";
          return (
            <button
              key={id}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={on}
              disabled={locked}
              onClick={() => onChange(multi ? (on ? list.filter((x) => x !== id) : [...list, id]) : id)}
              className={cn("flex min-h-12 items-center gap-3 rounded-md px-3 py-2.5 text-left text-base font-semibold transition-colors duration-fast ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-default", mark(state))}
            >
              {keys && !locked ? <Kbd className={cn("shrink-0", on && "bg-brand text-on-brand")}>{i + 1}</Kbd> : (
                <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full", state === "right" ? "bg-ok-strong text-white" : state === "wrong" ? "bg-bad-strong text-white" : on ? "bg-brand text-on-brand" : "bg-soft")}>
                  {state === "right" ? <Check className="size-3" strokeWidth={3} /> : state === "wrong" ? <X className="size-3" strokeWidth={3} /> : null}
                </span>
              )}
              <span className="min-w-0 flex-1">
                {o.optionText}
                {locked && on ? <small className="block text-xs font-semibold text-fg-muted">{t("player:quiz.yourAnswer")}</small> : null}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  if (type === "SHORT_TEXT" || type === "ESSAY") {
    const ok = result?.correct;
    return (
      <div className="grid gap-2">
        <Input
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          readOnly={locked}
          aria-label={t("player:quiz.typeAnswer")}
          placeholder={t("player:quiz.typeAnswer")}
          className={cn(locked && (ok ? "bg-ok-subtle ring-1 ring-ok/40" : "bg-bad-subtle ring-1 ring-bad/40"))}
        />
        {locked && !ok && right[0] ? (
          <p className="m-0 flex items-center gap-2 rounded-md bg-ok-subtle px-3 py-2.5 text-base font-semibold text-fg ring-1 ring-ok/40">
            <Check aria-hidden className="size-4 shrink-0 text-ok-strong" />{t("player:quiz.correctAnswer")}: {right[0]}
          </p>
        ) : null}
      </div>
    );
  }

  if (type === "ORDERING") {
    const text = (id: string) => options.find((o) => (o.id || o.optionText) === id)?.optionText ?? id;
    const move = (from: number, to: number) => {
      if (to < 0 || to >= list.length) return;
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      onChange(next);
    };
    return (
      <ol className="m-0 grid list-none gap-2 p-0">
        {list.map((id, k) => {
          const state = !locked ? "off" : id === right[k] ? "right" : "wrong";
          return (
            <li key={id} className={cn("flex min-h-12 items-center gap-3 rounded-md px-3 py-2 text-base font-semibold", mark(state))}>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-soft text-xs font-bold tabular-nums text-fg-muted">{k + 1}</span>
              <span className="min-w-0 flex-1">
                {text(id)}
                {state === "wrong" ? <small className="mt-0.5 block text-xs font-bold text-bad-strong">{t("player:quiz.correctWas", { v: text(right[k] ?? "") })}</small> : null}
              </span>
              {!locked ? (
                <span className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="iconSm" aria-label={t("player:quiz.moveUp")} disabled={k === 0} onClick={() => move(k, k - 1)}><ArrowUp aria-hidden /></Button>
                  <Button variant="ghost" size="iconSm" aria-label={t("player:quiz.moveDown")} disabled={k === list.length - 1} onClick={() => move(k, k + 1)}><ArrowDown aria-hidden /></Button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    );
  }

  // matching
  const matches = (Array.isArray(value) ? value : []).filter((v): v is MatchingAnswer[number] => typeof v === "object" && v !== null && "optionId" in v);
  const targets = options.filter((o) => o.side === "RIGHT");
  const key = asMatches(result?.correctAnswer);
  return (
    <div className="grid gap-2">
      {options.filter((o) => o.side !== "RIGHT").map((o) => {
        const id = o.id || "";
        const current = matches.find((m) => m.optionId === id)?.matchText ?? "";
        const want = key.find((m) => m.optionId === id)?.matchText ?? "";
        const state = !locked ? "off" : current === want ? "right" : "wrong";
        return (
          <div key={id} className={cn("grid items-center gap-2 rounded-md p-2 sm:grid-cols-[minmax(0,14rem)_auto_minmax(0,1fr)]", locked ? mark(state) : "bg-soft")}>
            <span className="px-1 font-code text-base font-semibold text-fg">{o.optionText}</span>
            <MoveRight aria-hidden className="size-4 text-fg-subtle max-sm:hidden" />
            {locked ? (
              <span className="px-1 text-base font-semibold text-fg">
                {current || t("player:quiz.empty")}
                {state === "wrong" ? <small className="mt-0.5 block text-xs font-bold text-bad-strong">{t("player:quiz.correctWas", { v: want || "–" })}</small> : null}
              </span>
            ) : (
              <Select aria-label={o.optionText} placeholder={t("player:quiz.selectMatch")} value={current || undefined}
                onValueChange={(v) => onChange([...matches.filter((m) => m.optionId !== id), { optionId: id, matchText: v }])}>
                {targets.map((r) => <SelectItem key={r.id} value={r.optionText || r.id || ""}>{r.optionText}</SelectItem>)}
              </Select>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** "Vì sao" under a checked question. */
export function WhyNote({ text, className }: { text: string | null | undefined; className?: string }) {
  const { t } = useTranslation("player");
  if (!text) return null;
  return (
    <p className={cn("m-0 rounded-md bg-soft px-4 py-3 text-base leading-relaxed text-fg", className)}>
      <b className="mr-1 font-bold text-brand">{t("quiz.explanation")}</b>{text}
    </p>
  );
}
