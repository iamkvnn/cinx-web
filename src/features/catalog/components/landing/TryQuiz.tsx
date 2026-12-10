import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Timer, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import type { DailyQuiz } from "@/shared/types/featured";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { cn } from "@/shared/lib/utils";

/** Used when no daily question is configured or the call fails, and for "Câu khác" after the daily one. */
const BUILT_IN: DailyQuiz[] = [
  {
    id: "built-in-404",
    topic: "BACKEND",
    prompt: "Không tìm thấy đơn hàng, API nên trả về mã nào?",
    codeSnippet: '@GetMapping("/orders/{id}")\nOrder get(@PathVariable Long id) {\n  return repo.findById(id).orElseThrow(/* ? */);\n}',
    options: [
      { key: "A", text: "200 OK" },
      { key: "B", text: "400 Bad Request" },
      { key: "C", text: "404 Not Found" },
      { key: "D", text: "500 Server Error" },
    ],
    answerKey: "C",
    explanation: "404 Not Found: tài nguyên được yêu cầu không tồn tại. 400 dành cho yêu cầu sai định dạng, 500 cho lỗi phía server.",
  },
  {
    id: "built-in-409",
    topic: "BACKEND",
    prompt: "Tạo đơn trùng mã đã có, API nên trả về mã nào?",
    codeSnippet: null,
    options: [
      { key: "A", text: "400 Bad Request" },
      { key: "B", text: "409 Conflict" },
      { key: "C", text: "422 Unprocessable" },
      { key: "D", text: "500 Server Error" },
    ],
    answerKey: "B",
    explanation: "409 Conflict: yêu cầu hợp lệ nhưng xung đột với trạng thái hiện tại của tài nguyên.",
  },
  {
    id: "built-in-key",
    topic: "FRONTEND",
    prompt: "Trong React, prop nào giúp React nhận ra từng phần tử khi render một danh sách?",
    codeSnippet: "items.map((item) => <Row ??? />)",
    options: [
      { key: "A", text: "id" },
      { key: "B", text: "ref" },
      { key: "C", text: "key" },
      { key: "D", text: "name" },
    ],
    answerKey: "C",
    explanation: "key giúp React so khớp phần tử giữa các lần render; nên dùng id ổn định, không dùng chỉ số mảng.",
  },
];

interface TryQuizProps {
  /** Light side-box variant ("Tuần của tôi"): no code block, 2×2 options, the caller's heading. */
  compact?: boolean;
  title?: string;
}

/** The hero's 30-second question (D22: daily question from the API, rotating pool managed in admin). */
export function TryQuiz({ compact, title }: TryQuizProps = {}) {
  const { t } = useTranslation("home");
  const daily = useQuery({
    queryKey: ["home", "daily-quiz"],
    queryFn: async () => (await FeaturedApi.getDailyQuiz()).data,
    retry: false,
    staleTime: 60 * 60 * 1000,
  });
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const questions = daily.data ? [daily.data, ...BUILT_IN] : BUILT_IN;
  const quiz = questions[index % questions.length];

  if (daily.isPending && compact) {
    return (
      <div aria-busy className="flex flex-col gap-2.5 rounded-[22px] bg-surface p-[18px] shadow-[0_0_0_1px_var(--color-line)]">
        <Skeleton className="h-3 w-2/5" />
        <Skeleton className="h-4 w-4/5" />
        <div className="grid grid-cols-2 gap-1.5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[38px]" />)}</div>
      </div>
    );
  }

  if (daily.isPending) {
    return (
      <div aria-busy className="flex flex-col gap-3 rounded-3xl bg-ink p-5">
        <Skeleton className="h-3 w-2/5 opacity-20" />
        <Skeleton className="h-5 w-4/5 opacity-20" />
        <Skeleton className="h-24 w-full opacity-20" />
        <div className="grid grid-cols-2 gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11 opacity-20" />)}</div>
      </div>
    );
  }

  const answered = picked !== null;
  const correct = picked === quiz.answerKey;

  if (compact) {
    return (
      <section className="rounded-[22px] bg-surface p-[18px] font-learn shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]">
        <h2 className="m-0 mb-2.5 flex items-center text-xs font-extrabold tracking-[.05em] text-fg-subtle">
          {title}
          <span className="ml-auto inline-flex items-center gap-1 text-brand"><Timer aria-hidden className="size-3.5" />{t("quiz.seconds")}</span>
        </h2>
        <b className="block text-[14.5px] font-extrabold leading-snug text-fg">{quiz.prompt}</b>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5" role="group" aria-label={quiz.prompt}>
          {quiz.options.map((option) => {
            const isAnswer = option.key === quiz.answerKey;
            const isPicked = option.key === picked;
            return (
              <button
                key={option.key}
                type="button"
                disabled={answered}
                onClick={() => setPicked(option.key)}
                className={cn(
                  "flex min-h-[38px] items-center rounded-[10px] px-2.5 py-1.5 text-left text-[12.5px] font-bold leading-tight transition",
                  !answered && "bg-soft text-fg hover:bg-brand-subtle",
                  answered && isAnswer && "bg-pop text-on-pop",
                  answered && isPicked && !isAnswer && "bg-bad-subtle text-bad",
                  answered && !isAnswer && !isPicked && "bg-soft text-fg-subtle opacity-60",
                )}
              >
                {option.text}
              </button>
            );
          })}
        </div>
        <div aria-live="polite">
          {answered ? (
            <p className="m-0 mt-2.5 text-[12.5px] leading-relaxed text-fg-muted">
              <b className={correct ? "text-ok-strong" : "text-fg"}>{correct ? t("quiz.correct") : t("quiz.wrong", { key: quiz.answerKey })}</b>{" "}
              {quiz.explanation}
            </p>
          ) : null}
        </div>
        {answered ? (
          <button type="button" onClick={() => { setIndex(index + 1); setPicked(null); }} className="mt-2 text-[12.5px] font-extrabold text-brand hover:underline">
            {t("quiz.next")} →
          </button>
        ) : null}
      </section>
    );
  }

  return (
    <div className="rounded-3xl bg-ink p-5 font-learn text-white shadow-[0_24px_50px_rgba(22,20,58,.35)]">
      <div className="flex items-center gap-2 text-[11.5px] font-extrabold tracking-wider text-white/60">
        {t("quiz.eyebrow")}
        <span className="ml-auto inline-flex h-6 items-center gap-1.5 rounded-full bg-white/10 px-2.5 text-white">
          <Timer aria-hidden className="size-3.5" />{t("quiz.seconds")}
        </span>
      </div>
      <h3 className="mb-3 mt-3 text-lg font-extrabold leading-snug text-white">{quiz.prompt}</h3>
      {quiz.codeSnippet ? (
        <pre className="m-0 overflow-x-auto rounded-xl bg-white/[.06] px-3.5 py-3 font-code text-[12.5px] leading-relaxed text-[#c7c9f0]">{quiz.codeSnippet}</pre>
      ) : null}
      <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={quiz.prompt}>
        {quiz.options.map((option) => {
          const isAnswer = option.key === quiz.answerKey;
          const isPicked = option.key === picked;
          return (
            <button
              key={option.key}
              type="button"
              disabled={answered}
              onClick={() => setPicked(option.key)}
              className={cn(
                "flex h-11 items-center gap-2.5 rounded-xl px-3 text-left text-[13px] font-bold shadow-[inset_0_0_0_2px_rgba(255,255,255,.14)] transition",
                !answered && "bg-white/[.07] hover:bg-white/[.12]",
                answered && isAnswer && "bg-pop text-on-pop shadow-none",
                answered && isPicked && !isAnswer && "bg-bad/80 shadow-none",
                answered && !isAnswer && !isPicked && "bg-white/[.04] opacity-60",
              )}
            >
              <b className="grid size-6 shrink-0 place-items-center rounded-lg bg-white/[.12] text-[11px]">
                {answered && isAnswer ? <Check aria-hidden className="size-3.5" /> : answered && isPicked ? <X aria-hidden className="size-3.5" /> : option.key}
              </b>
              {option.text}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="mt-3 min-h-5 text-[13px] leading-relaxed">
        {answered ? (
          <p className="m-0 text-white/85">
            <b className={correct ? "text-pop" : "text-white"}>{correct ? t("quiz.correct") : t("quiz.wrong", { key: quiz.answerKey })}</b>{" "}
            {quiz.explanation}
          </p>
        ) : null}
      </div>
      {answered ? (
        <button type="button" onClick={() => { setIndex(index + 1); setPicked(null); }} className="mt-2 text-[13px] font-extrabold text-pop hover:underline">
          {t("quiz.next")} →
        </button>
      ) : null}
    </div>
  );
}
