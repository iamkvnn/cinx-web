import { useEffect } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { btn } from "@/features/instructor/ui/classes";
import { cn } from "@/shared/lib/utils";

export type SaveBarState = "clean" | "dirty" | "saving" | "invalid" | "fresh";

interface SaveBarProps {
  state: SaveBarState;
  errorCount: number;
  onSave: () => void;
  onDiscard: () => void;
}

/** Sticky at the bottom of the form. Saving is always an explicit press, never on change; a disabled save says why. */
export function SaveBar({ state, errorCount, onSave, onDiscard }: SaveBarProps) {
  const { t } = useTranslation("studio");
  const canSave = state === "dirty";

  // lift the floating assistant launcher above this bar so it does not cover the save button (globals.css --fab-bottom)
  useEffect(() => {
    document.body.dataset.fabLift = "";
    return () => { delete document.body.dataset.fabLift; };
  }, []);
  const message = {
    clean: t("profile.bar.clean"),
    dirty: t("profile.bar.dirty"),
    saving: t("profile.bar.saving"),
    invalid: t("profile.bar.invalid", { n: errorCount }),
    fresh: t("profile.bar.fresh"),
  }[state];

  return (
    <div data-pinned-bar className="sticky bottom-(--bottom-offset) z-10 mt-6 bg-gradient-to-t from-canvas from-70% to-transparent pb-5 pt-3 max-md:pb-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-surface py-3 pl-5 pr-3.5 shadow-[0_8px_28px_rgba(20,19,43,.12),0_0_0_1px_var(--color-line)] max-sm:px-4">
        <p
          role="status"
          className={cn(
            "m-0 flex min-w-0 flex-1 basis-48 items-center gap-2 text-sm font-semibold max-sm:basis-full",
            state === "dirty" ? "text-fg" : state === "invalid" ? "text-bad" : "text-fg-muted",
          )}
        >
          {state === "dirty" ? <span aria-hidden className="size-2 rounded-full bg-star" /> : null}
          {state === "invalid" ? <CircleAlert aria-hidden className="size-4" /> : null}
          {state === "saving" ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : null}
          {message}
        </p>
        <div className="flex shrink-0 items-center gap-3 max-sm:w-full max-sm:justify-end">
          {state === "dirty" || state === "invalid" ? (
            <button type="button" onClick={onDiscard} className={btn("plain", "md", "h-10 text-sm")}>{t("profile.bar.discard")}</button>
          ) : null}
          <button
            type="button"
            onClick={onSave}
            disabled={!canSave}
            aria-busy={state === "saving"}
            className={btn("primary", "md", "h-10 text-sm")}
          >
            {state === "saving" ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
            {state === "saving" ? t("profile.bar.saving") : t("profile.bar.save")}
          </button>
        </div>
      </div>
    </div>
  );
}
