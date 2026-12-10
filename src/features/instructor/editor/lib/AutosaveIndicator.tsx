import { CloudCheck, CloudOff, LoaderCircle, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { clockTime, dayMonth, isoDay } from "../../lib/studio-format";
import { useSaveSnapshot, type SaveTracker } from "./save-tracker";

/** Top-bar save status: polite while saving or saved, an alert (focus untouched) on failure. */
export function AutosaveIndicator({ tracker }: { tracker: SaveTracker }) {
  const { t, i18n } = useTranslation("studio");
  const { state, savedAt, blocked } = useSaveSnapshot(tracker);

  if (state === "error" || state === "conflict") {
    return (
      <span role="alert" className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium ${state === "conflict" ? "text-warn-strong" : "text-bad-strong"}`}>
        {state === "conflict" ? <TriangleAlert aria-hidden className="size-[15px]" /> : <CloudOff aria-hidden className="size-[15px]" />}
        {t(state === "conflict" ? "editor.save.conflict" : "editor.save.failed")} ·{" "}
        <button type="button" onClick={tracker.retryAll} className="inline-flex min-h-6 items-center rounded font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30">
          {t("common.retry")}
        </button>
      </span>
    );
  }
  if (state === "saving") {
    return (
      <span role="status" className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium text-fg-subtle">
        <LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />
        {t("editor.save.saving")}
      </span>
    );
  }
  if (blocked) {
    return (
      <span role="alert" className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium text-warn-strong">
        <TriangleAlert aria-hidden className="size-[15px]" />
        {t("editor.save.blocked")}
      </span>
    );
  }
  if (state === "saved" && savedAt) {
    const saved = new Date(savedAt);
    const clock = clockTime(saved.toISOString(), i18n.language);
    // an older save (a draft reopened days later) also names its day
    const time = isoDay(saved) === isoDay(new Date()) ? clock : `${dayMonth(saved)} ${clock}`;
    return (
      <span role="status" className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium text-fg-subtle">
        <CloudCheck aria-hidden className="size-[15px] text-ok" />
        {t("editor.save.saved", { time })}
      </span>
    );
  }
  return <span role="status" className="sr-only" />;
}
