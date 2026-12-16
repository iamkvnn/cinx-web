import { useState } from "react";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

interface ReviewComposerProps {
  initial?: { rating: number; content: string };
  busy?: boolean;
  /** Editing an existing review: "Lưu" + "Huỷ" instead of "Gửi đánh giá". */
  editing?: boolean;
  onSubmit: (value: { rating: number; content: string }) => void;
  onCancel?: () => void;
}

const MIN = 10;

/** Owners review the course here: 1–5 stars and at least 10 characters. */
export function ReviewComposer({ initial, busy, editing, onSubmit, onCancel }: ReviewComposerProps) {
  const { t } = useTranslation("course");
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [content, setContent] = useState(initial?.content ?? "");
  const words = t("composer.words", { returnObjects: true }) as string[];
  const valid = rating >= 1 && content.trim().length >= MIN;

  return (
    <form
      className="mb-3 flex flex-col gap-1 rounded-[18px] bg-surface p-[18px] shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1.5px_var(--color-brand-subtle)]"
      onSubmit={(e) => { e.preventDefault(); if (valid && !busy) onSubmit({ rating, content: content.trim() }); }}
    >
      <b className="text-base font-extrabold leading-snug text-fg">{t("composer.title")}</b>
      <small className="text-[13px] font-semibold text-fg-subtle">{t("composer.text")}</small>
      <div className="mb-2 mt-2.5 flex items-center gap-0.5" role="radiogroup" aria-label={t("composer.stars")}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={t("composer.star", { n })}
            onClick={() => setRating(n)}
            className="grid size-[34px] place-items-center border-0 bg-transparent p-0.5"
          >
            <Star aria-hidden className={cn("size-7", n <= rating ? "fill-star text-star" : "text-line-strong")} />
          </button>
        ))}
        {rating > 0 ? <em className="ml-2 text-[13px] font-bold not-italic text-warn-strong">{t("composer.score", { n: rating, word: words[rating - 1] })}</em> : null}
      </div>
      <textarea
        rows={3}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={t("composer.placeholder")}
        aria-label={t("composer.label")}
        className="w-full resize-y rounded-[14px] border-0 bg-canvas px-3.5 py-3 text-[14.5px] font-medium leading-normal text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
      />
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <span className="text-[12.5px] font-semibold text-fg-subtle">{rating < 1 ? t("composer.needStars") : t("composer.min")}</span>
        <span className="flex gap-2.5">
          {editing ? (
            <button type="button" onClick={onCancel} className="inline-flex h-11 items-center rounded-[14px] bg-surface px-4 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
              {t("composer.cancel")}
            </button>
          ) : null}
          <button type="submit" disabled={!valid || busy} className="tactile inline-flex h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
            {editing ? t("composer.save") : t("composer.submit")}
          </button>
        </span>
      </div>
    </form>
  );
}
