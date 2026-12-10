import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Flag, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import type { UpsertStudyPlan } from "@/shared/types/study-plan";
import { daysBetween, fullDate } from "../lib/dates";
import { isPlanValid, usePlanPreview } from "../lib/plan";
import { ReminderSettings } from "./ReminderSettings";
import { PlanFields } from "./PlanFields";

interface PlanSettingsDialogProps {
  initial: UpsertStudyPlan;
  currentFinish: string;
  pathTitle?: string | null;
  courses: { id: string; title: string }[];
  saving: boolean;
  onClose: () => void;
  onSave: (value: UpsertStudyPlan) => void;
}

/** "Ngày rảnh & thời lượng": portal, Esc, scroll lock and a focus trap (pattern of shared/ui/shared/ConfirmModal.tsx). */
export function PlanSettingsDialog({ initial, currentFinish, pathTitle, courses, saving, onClose, onSave }: PlanSettingsDialogProps) {
  const { t } = useTranslation("week");
  const confirm = useConfirmStore((s) => s.confirm);
  const [value, setValue] = useState<UpsertStudyPlan>(initial);
  const { preview, pending } = usePlanPreview(value, true);
  const panelRef = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(value) !== JSON.stringify(initial);

  async function requestClose() {
    if (dirty) {
      const ok = await confirm({ title: t("dialog.discardTitle"), message: t("dialog.discardText"), confirmText: t("dialog.discard"), cancelText: t("dialog.cancel"), type: "warning" });
      if (!ok) return;
    }
    onClose();
  }

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    document.body.style.overflow = "hidden";
    panel?.querySelector<HTMLElement>("button, [href], input")?.focus();
    return () => {
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    // the discard confirm on top owns Escape and Tab while it is open
    if (useConfirmStore.getState().isOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      void requestClose();
      return;
    }
    if (event.key !== "Tab" || !panelRef.current) return;
    const focusable = [...panelRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), [href], input")];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  const shift = preview ? daysBetween(currentFinish, preview.finishDate) : 0;

  return createPortal(
    <div role="presentation" className="fixed inset-0 z-50 grid grid-cols-1 place-items-center bg-[rgba(20,19,43,.45)] p-4 font-learn max-sm:place-items-end max-sm:p-0" onMouseDown={(e) => { if (e.target === e.currentTarget) void requestClose(); }}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-settings-title"
        onKeyDown={onKeyDown}
        className="max-h-[calc(100dvh-32px)] w-[640px] max-w-full overflow-y-auto rounded-[26px] bg-surface p-6 shadow-[0_30px_60px_rgba(20,19,43,.3)] max-sm:max-h-[90dvh] max-sm:rounded-b-none max-sm:p-5 max-sm:pb-safe"
      >
        <div className="flex items-center">
          <h2 id="plan-settings-title" className="m-0 text-xl font-extrabold leading-snug text-fg">{t("dialog.title")}</h2>
          <button type="button" onClick={() => void requestClose()} aria-label={t("dialog.close")} className="ml-auto grid size-9 place-items-center rounded-[10px] bg-soft text-fg-muted hover:text-fg">
            <X aria-hidden className="size-[18px]" />
          </button>
        </div>
        <PlanFields value={value} onChange={setValue} pathTitle={pathTitle} courses={courses} />
        <div aria-live="polite" className="mt-5 flex items-center gap-3.5 rounded-2xl bg-pop-subtle px-4 py-3.5 text-on-pop">
          <Flag aria-hidden className="size-[22px] shrink-0" />
          {preview ? (
            <span className={pending ? "opacity-60" : undefined}>
              <b className="block text-base font-extrabold leading-tight">{t("dialog.estimate", { date: fullDate(preview.finishDate) })}</b>
              <small className="text-[12.5px] font-semibold opacity-80">
                {shift < 0 ? t("dialog.earlier", { n: -shift }) : shift > 0 ? t("dialog.later", { n: shift }) : t("dialog.same")}
              </small>
            </span>
          ) : (
            <b className="text-sm font-bold">{value.freeDays.length === 0 ? t("setup.needDay") : !isPlanValid(value) ? t("setup.needCourse") : "…"}</b>
          )}
        </div>
        <p className="m-0 mt-3.5 text-[13px] font-semibold leading-normal text-fg-muted">{t("dialog.note")}</p>
        <ReminderSettings />
        <div className="mt-5 flex justify-end gap-2.5">
          <button type="button" onClick={() => void requestClose()} className="inline-flex h-12 items-center rounded-[14px] bg-surface px-5 text-[15px] font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
            {t("dialog.cancel")}
          </button>
          <button
            type="button"
            disabled={!isPlanValid(value) || saving}
            onClick={() => onSave(value)}
            className="tactile inline-flex h-12 items-center rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60"
          >
            {t("dialog.save")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
