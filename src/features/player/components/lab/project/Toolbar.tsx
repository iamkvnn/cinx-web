import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { Check, Loader, Lock, Play, RotateCcw, SendHorizontal, TriangleAlert } from "lucide-react";
import type { LabAttemptPurpose } from "@/shared/types/lab";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { baseName, dirName } from "./model";

/** A disabled button cannot take focus, so its reason sits on a focusable wrapper. */
function Why({ reason, children }: { reason: string | null; children: ReactElement }) {
  if (!reason) return children;
  return <Tooltip content={reason}><span tabIndex={0} className="inline-flex rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{children}</span></Tooltip>;
}

/** "Đã lưu" and its siblings: the autosave line. */
export function SaveState({ state, hasSaved, onRetry }: { state: "idle" | "saving" | "saved" | "error"; hasSaved: boolean; onRetry?: () => void }) {
  const { t } = useTranslation("player");
  if (state === "error") {
    return (
      <span role="status" className="inline-flex min-w-0 items-center gap-1.5 px-1 text-xs font-medium text-bad-strong">
        <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate">{t("lab.project.editor.saveFailed")}</span>
        {onRetry ? <Button variant="link" size="sm" onClick={onRetry} className="text-xs">{t("lab.retry")}</Button> : null}
      </span>
    );
  }
  const text = state === "saving" ? t("lab.toolbar.saving") : state === "saved" || hasSaved ? t("lab.toolbar.saved") : t("lab.toolbar.autosave");
  return (
    <span role="status" className="inline-flex min-w-0 items-center gap-1.5 px-1 text-xs font-medium text-fg-subtle">
      {state === "saving" ? <Loader aria-hidden className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" /> : state === "saved" || hasSaved ? <Check aria-hidden className="size-3.5 shrink-0 text-ok" /> : null}
      <span className="truncate">{text}</span>
    </span>
  );
}

/** A file's path as a crumb: the folder quiet, the name strong; a lock when it is read only. */
export function PathCrumb({ path, locked, className }: { path: string; locked: boolean; className?: string }) {
  const dir = dirName(path);
  return (
    <span title={path} className={`inline-flex min-w-0 items-center gap-1.5 font-code text-sm ${className ?? ""}`}>
      {locked ? <Lock aria-hidden className="size-3.5 shrink-0 text-fg-subtle" /> : null}
      <span className="min-w-0 truncate">
        {dir ? <span className="text-fg-subtle">{dir}/</span> : null}<span className="font-medium text-fg">{baseName(path)}</span>
      </span>
    </span>
  );
}

export function ResetButton({ path, disabled, onReset }: { path: string; disabled: boolean; onReset: () => void }) {
  const { t } = useTranslation("player");
  return (
    <Tooltip content={t("lab.project.editor.resetTip", { name: baseName(path) })}>
      <Button variant="ghost" size="iconSm" aria-label={t("lab.project.editor.resetFile")} onClick={onReset} disabled={disabled}><RotateCcw aria-hidden /></Button>
    </Tooltip>
  );
}

interface RunButtonsProps {
  onRun: () => void;
  onSubmit: () => void;
  running: LabAttemptPurpose | null;
  busy: boolean;
  /** Why Run and Submit are off, when they are. */
  blocked: string | null;
}

/** Chạy thử and Nộp bài, with their keys in the tooltips. */
export function RunButtons({ onRun, onSubmit, running, busy, blocked }: RunButtonsProps) {
  const { t } = useTranslation("player");
  return (
    <>
      <Why reason={blocked}>
        {blocked ? (
          <Button variant="secondary" size="sm" disabled><Play aria-hidden />{t("lab.toolbar.run")}</Button>
        ) : (
          <Tooltip content={<span className="flex items-center gap-1.5">{t("lab.toolbar.runTip")}<Kbd>⌘'</Kbd></span>}>
            <Button variant="secondary" size="sm" onClick={onRun} disabled={busy} loading={running === "RUN"} aria-keyshortcuts="Meta+'">{running === "RUN" ? null : <Play aria-hidden />}{t("lab.toolbar.run")}</Button>
          </Tooltip>
        )}
      </Why>
      <Why reason={blocked}>
        {blocked ? (
          <Button variant="tactile" size="sm" disabled><SendHorizontal aria-hidden />{t("lab.toolbar.submit")}</Button>
        ) : (
          <Tooltip content={<span className="flex items-center gap-1.5">{t("lab.toolbar.submitTip")}<Kbd>⌘↵</Kbd></span>}>
            <Button variant="tactile" size="sm" onClick={onSubmit} disabled={busy} loading={running === "SUBMIT"} aria-keyshortcuts="Meta+Enter">{running === "SUBMIT" ? null : <SendHorizontal aria-hidden />}{t("lab.toolbar.submit")}</Button>
          </Tooltip>
        )}
      </Why>
    </>
  );
}
