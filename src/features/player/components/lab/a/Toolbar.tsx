import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { FileCode, Play, RotateCcw, SendHorizontal } from "lucide-react";
import type { LabLanguage, LabRuntimeId } from "@/shared/types/lab";
import { Button } from "@/shared/ui/Button";
import { Select, SelectItem } from "@/shared/ui/Field";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { SaveState } from "../project/Toolbar";

interface ToolbarProps {
  languages: LabLanguage[];
  language: LabLanguage;
  onLanguage: (id: LabRuntimeId) => void;
  saveState: "idle" | "saving" | "saved" | "error";
  onRetrySave: () => void;
  /** The learner has saved code for this lab (idle then reads "Đã lưu"). */
  hasDraft: boolean;
  onReset: () => void;
  onRun: () => void;
  onSubmit: () => void;
  running: "RUN" | "SUBMIT" | null;
  busy: boolean;
  /** Why Run and Submit are off, when they are. */
  blocked: string | null;
}

/** A disabled button cannot take focus, so its reason sits on a focusable wrapper. */
function Why({ reason, children }: { reason: string | null; children: ReactElement }) {
  if (!reason) return children;
  return <Tooltip content={reason}><span tabIndex={0} className="inline-flex rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{children}</span></Tooltip>;
}

/** The editor's header: the file and its language, the save state, reset, Chạy thử and Nộp bài. */
export function Toolbar({ languages, language, onLanguage, saveState, onRetrySave, hasDraft, onReset, onRun, onSubmit, running, busy, blocked }: ToolbarProps) {
  const { t } = useTranslation("player");
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line pl-2 pr-2.5">
      <span className="inline-flex h-8 min-w-0 items-center gap-1.5 rounded-sm bg-canvas px-2.5 font-code text-sm font-medium text-fg max-xl:hidden">
        <FileCode aria-hidden className="size-4 shrink-0 text-brand" />
        <span className="truncate">{language.fileName}</span>
      </span>
      <Select value={language.runtimeId} onValueChange={(v) => onLanguage(v as LabRuntimeId)} size="sm" aria-label={t("lab.toolbar.language")} className="w-auto min-w-36 max-w-52 shadow-none hover:bg-soft">
        {languages.map((l) => <SelectItem key={l.runtimeId} value={l.runtimeId}>{l.label}</SelectItem>)}
      </Select>
      <SaveState state={saveState} hasSaved={hasDraft} onRetry={onRetrySave} />
      <span className="flex-1" />
      <Tooltip content={t("lab.toolbar.resetTip")}>
        <Button variant="ghost" size="iconSm" aria-label={t("lab.toolbar.reset")} onClick={onReset}><RotateCcw aria-hidden /></Button>
      </Tooltip>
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
    </div>
  );
}
