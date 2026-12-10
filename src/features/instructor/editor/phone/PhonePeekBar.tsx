import { useRef } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ListTree } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

interface PhonePeekBarProps {
  chapter: number;
  index: number;
  count: number;
  onPrev?: () => void;
  onNext?: () => void;
  onOpen: () => void;
  /** "Soạn lần lượt": the bar offers skip and save-and-next instead of stepping by order */
  queue?: { index: number; total: number; hasNext: boolean; onSkip: () => void; onSaveNext: () => void } | null;
}

/**
 * Phone shape D, on a lesson: the curriculum peeks from the bottom. Tap or pull it up for the sheet; the arrows
 * step through lessons in order. Below 900px only. Portalled to the body: the glass centre's backdrop-filter
 * would otherwise anchor `fixed` to the centre instead of the viewport.
 */
export function PhonePeekBar({ chapter, index, count, onPrev, onNext, onOpen, queue }: PhonePeekBarProps) {
  const { t } = useTranslation("studio");
  const startY = useRef<number | null>(null);
  const arrow = "grid size-11 shrink-0 place-items-center rounded-md text-fg-muted transition-colors duration-fast hover:bg-soft disabled:opacity-40 [&_svg]:size-5";
  return createPortal(
    <div
      className="fixed inset-x-0 bottom-0 z-sticky rounded-t-2xl bg-surface/95 px-2 pb-safe-inset pt-1 shadow-lg ring-1 ring-line backdrop-blur-md ed:hidden"
      onPointerDown={(e) => {
        startY.current = e.clientY;
      }}
      onPointerUp={(e) => {
        if (startY.current !== null && startY.current - e.clientY > 24) onOpen();
        startY.current = null;
      }}
    >
      <span aria-hidden className="mx-auto mb-1 block h-1 w-10 rounded-full bg-line-strong" />
      {queue ? (
        <div className="flex items-center gap-2 px-1 pb-1">
          <button type="button" onClick={onOpen} className="min-h-11 min-w-0 flex-1 rounded-md px-2 text-left hover:bg-soft">
            <b className="block truncate text-sm font-bold text-warn-strong">{t("editor.queue.title", { i: queue.index || "–", n: queue.total })}</b>
            <span className="block truncate text-xs text-fg-muted">{t("editor.phone.pull")}</span>
          </button>
          <button type="button" disabled={!queue.hasNext} onClick={queue.onSkip} className="inline-flex h-11 shrink-0 items-center rounded-md px-3 text-sm font-semibold text-fg-muted hover:bg-soft disabled:opacity-40">{t("editor.queue.skip")}</button>
          <button type="button" onClick={queue.onSaveNext} className="inline-flex h-11 shrink-0 items-center rounded-md bg-brand px-3.5 text-sm font-bold text-on-brand hover:bg-brand-hover">{queue.hasNext ? t("editor.phone.saveNext") : t("editor.queue.saveDone")}</button>
        </div>
      ) : (
      <div className="flex items-center gap-1">
        <button type="button" onClick={onPrev} disabled={!onPrev} aria-label={t("editor.phone.prev")} className={arrow}><ChevronLeft aria-hidden /></button>
        <button type="button" onClick={onOpen} className={cn("flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-md px-2 text-left transition-colors duration-fast hover:bg-soft")}>
          <ListTree aria-hidden className="size-4 shrink-0 text-brand" />
          <span className="min-w-0">
            <b className="block truncate text-sm font-bold">{t("editor.phone.where", { chapter, index, count })}</b>
            <span className="block truncate text-xs text-fg-muted">{t("editor.phone.pull")}</span>
          </span>
        </button>
        <button type="button" onClick={onNext} disabled={!onNext} className="inline-flex h-11 shrink-0 items-center gap-1 rounded-md bg-soft px-3 text-sm font-bold text-fg transition-colors duration-fast hover:bg-line disabled:opacity-40 [&_svg]:size-4">
          {t("editor.phone.next")}
          <ChevronRight aria-hidden />
        </button>
      </div>
      )}
    </div>,
    document.body,
  );
}
