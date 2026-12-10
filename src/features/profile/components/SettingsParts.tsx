import { useEffect, type ReactNode, type Ref } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import type { ProfileEditor } from "../lib/use-profile-editor";

/** A section's title (focused on a tab change), one meta line, and its own controls on the right. */
export function SectionHead({ title, meta, headingRef, children }: { title: string; meta?: ReactNode; headingRef?: Ref<HTMLHeadingElement>; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="mr-auto min-w-0">
        <h2 ref={headingRef} tabIndex={-1} className="m-0 text-2xl font-extrabold leading-tight tracking-tight text-fg outline-none">{title}</h2>
        {meta ? <p className="m-0 mt-1 text-sm font-semibold text-fg-muted">{meta}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** A group of settings as an inset grouped list: a small heading, one surface with no outline, inset hairlines. */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="m-0 mb-2 px-1 text-sm font-bold text-fg">{title}</h3>
      <div className="divide-inset-5 overflow-hidden rounded-lg bg-surface [--divide-end:1.25rem]">{children}</div>
    </section>
  );
}

/** One setting: the label and a line of why on the left, the control at the end (stacked under it when wide). */
export function SettingRow({ label, help, htmlFor, stack, children }: { label: ReactNode; help?: ReactNode; htmlFor?: string; stack?: boolean; children: ReactNode }) {
  return (
    <div className={cn("grid gap-3 px-5 py-4", !stack && "sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6")}>
      <div className="min-w-0">
        {htmlFor ? <label htmlFor={htmlFor} className="text-base font-semibold text-fg">{label}</label> : <p className="m-0 text-base font-semibold text-fg">{label}</p>}
        {help ? <p className="m-0 mt-0.5 text-sm text-fg-muted">{help}</p> : null}
      </div>
      <div className={cn("min-w-0", !stack && "sm:justify-self-end")}>{children}</div>
    </div>
  );
}

/**
 * Unsaved changes, said where the eye is: pinned above the phone tab bar, floating at the bottom of the column from
 * `lg`. It lifts the assistant button while shown, like StickyActionBar.
 */
export function SaveBar({ editor }: { editor: ProfileEditor }) {
  const { t } = useTranslation("profile");
  const shown = editor.dirty || editor.status !== "idle";
  useEffect(() => {
    if (!shown) return;
    document.body.dataset.fabLift = "";
    return () => { delete document.body.dataset.fabLift; };
  }, [shown]);
  if (!shown) return null;
  const busy = editor.status === "saving" || editor.photo.uploading;
  return (
    <div data-pinned-bar="" role="status" className="fixed inset-x-0 bottom-(--bottom-offset) z-sticky flex animate-pop-in items-center gap-3 bg-surface/95 px-4 py-3 shadow-lg backdrop-blur pb-safe sm:pb-3 lg:sticky lg:inset-x-auto lg:bottom-6 lg:rounded-lg lg:px-5">
      <span className="mr-auto flex min-w-0 items-center gap-2 text-sm font-semibold text-fg">
        {editor.status === "saved" && !editor.dirty ? <><CircleCheck aria-hidden className="size-4 shrink-0 text-ok" />{t("v2.savedNow")}</>
          : editor.status === "error" ? <><CircleAlert aria-hidden className="size-4 shrink-0 text-bad" /><span className="line-clamp-2">{t("form.saveFailed")}</span></>
          : <><span aria-hidden className="size-2 shrink-0 rounded-full bg-warn" />{t("v2.unsaved", { n: editor.changed })}</>}
      </span>
      {editor.dirty ? (
        <>
          <Button variant="ghost" onClick={editor.reset} disabled={busy}>{t("form.reset")}</Button>
          <Button variant="tactile" onClick={() => void editor.save()} loading={busy}>{editor.status === "saving" ? t("form.saving") : t("form.save")}</Button>
        </>
      ) : null}
    </div>
  );
}
