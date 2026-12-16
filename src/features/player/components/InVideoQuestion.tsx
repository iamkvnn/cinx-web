import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Check, Loader2, Pause, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { VideoQuestionResponse } from "@/shared/types/course";
import { clock } from "@/features/catalog/components/course/course-model";

export type AnswerResult = "right" | "wrong" | "failed";

interface InVideoQuestionProps {
  question: VideoQuestionResponse;
  index: number;
  total: number;
  atSeconds: number;
  /** A right answer resumes the video; "failed" means the answer never reached the server. */
  onAnswer: (optionIds: string[]) => Promise<AnswerResult>;
  onRewind: () => void;
}

/** The checkpoint over the paused frame (VA, D50): glass overlay, A–D tiles, answer to resume. */
export function InVideoQuestion({ question, index, total, atSeconds, onAnswer, onRewind }: InVideoQuestionProps) {
  const { t } = useTranslation("player");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const wrong = result === "wrong";
  const failed = result === "failed";
  const panelRef = useRef<HTMLDivElement>(null);
  const multi = question.questionType === "MULTI_CHOICE";
  const options = question.options ?? [];

  useEffect(() => {
    setSelected([]);
    setResult(null);
    panelRef.current?.querySelector<HTMLElement>("button")?.focus();
  }, [question.id]);

  function toggle(id: string) {
    setResult(null);
    setSelected((current) => (multi ? (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]) : [id]));
  }

  async function answer() {
    if (!selected.length || busy) return;
    setBusy(true);
    setResult(null);
    const outcome = await onAnswer(selected);
    setBusy(false);
    setResult(outcome);
  }

  /** Enter on a button activates that button (an option, rewind, answer); Tab stays inside the overlay. */
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Enter" && !(e.target as HTMLElement).closest("button")) {
      e.preventDefault();
      void answer();
      return;
    }
    if (e.key !== "Tab" || !panelRef.current) return;
    const items = [...panelRef.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vq-title"
      onKeyDown={onKeyDown}
      className="absolute inset-0 z-20 flex flex-col justify-center gap-[18px] bg-[radial-gradient(120%_80%_at_50%_40%,rgba(22,20,58,.35),rgba(8,7,24,.8))] px-12 pb-[90px] pt-[34px] font-learn text-white backdrop-blur-[3px] max-md:px-5"
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex h-7 items-center gap-[7px] rounded-full bg-amber-400 pl-[9px] pr-[11px] text-[11.5px] font-extrabold tracking-[.04em] text-[#3b2503]">
          <Pause aria-hidden className="size-[13px]" />{t("vq.stop", { t: clock(atSeconds) })}
        </span>
        <span className="ml-auto inline-flex items-center gap-[5px]">
          {Array.from({ length: total }, (_, i) => <i key={i} className={cn("h-1.5 w-[22px] rounded-md", i <= index ? "bg-amber-400" : "bg-white/20")} />)}
          <b className="ml-1.5 text-[12.5px] font-bold text-white/70">{t("vq.count", { k: index + 1, n: total })}</b>
        </span>
      </div>
      <h3 id="vq-title" className="m-0 text-[22px] font-extrabold leading-snug tracking-[-0.01em]">{question.questionText}</h3>
      <div role={multi ? "group" : "radiogroup"} aria-labelledby="vq-title" className={cn("grid grid-cols-2 gap-2.5 max-md:grid-cols-1", wrong && "vq-shake")}>
        {options.map((option, i) => {
          const id = option.id || option.optionText || String(i);
          const on = selected.includes(id);
          return (
            <button
              key={id}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={on}
              onClick={() => toggle(id)}
              className={cn(
                "flex min-h-[58px] items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition",
                on ? "bg-pop/15 shadow-[inset_0_0_0_2px_var(--color-pop)]" : "bg-white/[.07] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.14)] hover:bg-white/[.12]",
              )}
            >
              <span className={cn("grid size-[30px] shrink-0 place-items-center rounded-[10px] text-[13px] font-extrabold", on ? "bg-pop text-on-pop" : "bg-white/[.12]")}>
                {on ? <Check aria-hidden className="size-4" /> : String.fromCodePoint(65 + i)}
              </span>
              <span className="font-code text-[13.5px] font-semibold leading-snug">{option.optionText}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-[12.5px] font-semibold text-white/60">
        <span aria-live="polite" className={wrong || failed ? "font-bold text-amber-300" : undefined}>
          {failed ? t("vq.failed") : wrong ? t("vq.wrong") : multi ? t("vq.multi", { n: selected.length }) : t("vq.single")}
        </span>
        <span className="flex-1" />
        <button type="button" onClick={onRewind} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/[.08] px-3 text-[13px] font-bold text-white hover:bg-white/[.14]">
          <RotateCcw aria-hidden className="size-[15px]" />{t("vq.rewind")}
        </button>
        <button
          type="button"
          onClick={() => void answer()}
          disabled={!selected.length || busy}
          className="inline-flex h-11 items-center gap-2 rounded-[14px] bg-pop px-5 text-[14.5px] font-extrabold text-on-pop shadow-[0_4px_0_var(--color-pop-depth)] disabled:opacity-60"
        >
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}{t("vq.answer")}<ArrowRight aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
