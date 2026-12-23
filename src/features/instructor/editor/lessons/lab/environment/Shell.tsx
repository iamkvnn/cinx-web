import { useEffect, useRef, type ReactNode } from "react";
import { CircleCheck, Loader, MonitorSmartphone, Play, SquareTerminal } from "lucide-react";
import { PackageMenu } from "./Package";
import { useTranslation } from "react-i18next";
import { useNow } from "@/features/instructor/lib/use-now";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../../../ui/classes";
import { StudioDialog } from "../../../../ui/StudioDialog";
import { Kbd } from "../../../ui/Kbd";
import { Tip } from "../../../ui/Tip";
import { EnvAiButton } from "../cozx/buttons";
import { inCode, isTyping } from "../s3/model";
import { LiveLine, ReleaseButton, VersionList, Versions } from "../s3/Status";
import { EnvCheckChip, IssueList } from "./Chip";
import { ReviewLine } from "./Review";
import type { CheckKind, Issue, Target } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

export interface ShellProps {
  s: LabEnvSession;
  lessonTitle: string;
  wide: boolean;
  check: { kind: CheckKind; text: string };
  issues: Issue[];
  ready: boolean;
  block: string | null;
  releaseOpen: boolean;
  onReleaseOpen: (open: boolean) => void;
  onJump: (t: Target) => void;
  onClose: () => void;
  /** N: a new task */
  onAddTask: () => void;
  /** ⌘J: the machine pane */
  onPanel: () => void;
  panelLabel: string;
  fullscreen: boolean;
  onFullscreen: () => void;
  /** the concept's tabs, first in the header strip */
  lead?: ReactNode;
  /** a summary of the last check opened from the chip */
  summary?: ReactNode;
  /** the "Mở máy thử" button, which each concept wires its own way */
  machineButton: ReactNode;
  initialFocus?: string;
  children: ReactNode;
}

/** "Mở máy thử" / "Máy thử" / "Đang mở máy…": one button for the three states of the test machine. */
export function MachineButton({ s, onClick, active }: { s: LabEnvSession; onClick: () => void; active?: boolean }) {
  const { t } = useTranslation("studio");
  const m = s.machine;
  const Icon = m.opening || m.state === "starting" ? Loader : SquareTerminal;
  const label = m.state === "ready" ? t("editor.labEnv.machine.button.ready") : m.opening || m.state === "starting" ? t("editor.labEnv.machine.button.starting") : t("editor.labEnv.machine.button.open");
  return (
    <Tip label={m.state === "closed" ? t("editor.labEnv.machine.tip") : t("editor.labEnv.machine.tipOpen")}>
      <button type="button" data-se-machine aria-pressed={active} onClick={onClick} disabled={s.locked && m.state === "closed"} className={btn("ghost", "md", cn(active && "bg-soft"))}>
        <Icon aria-hidden className={cn((m.opening || m.state === "starting") && "animate-spin motion-reduce:animate-none")} />{label}
        {m.state === "ready" ? <span aria-hidden className="size-1.5 rounded-full bg-ok" /> : null}
      </button>
    </Tip>
  );
}

/**
 * The workspace dialog both concepts share: the header strip (tabs, check chip, "Kiểm tra", the test machine, live line,
 * versions, release), the keys (⌘S, N, ⌘J, ⌘⇧F, ⌘⇧↵) and the state-only view below md. What sits between the header
 * and the footer is the concept's.
 */
export function Shell({ s, lessonTitle, wide, check, issues, ready, block, releaseOpen, onReleaseOpen, onJump, onClose, onAddTask, onPanel, panelLabel, fullscreen, onFullscreen, lead, summary, machineButton, initialFocus, children }: ShellProps) {
  const { t } = useTranslation("studio");
  const now = useNow();
  const next = s.nextVersion;
  const checking = s.checkState === "checking";
  const blank = !s.content;

  // the keys live on the window: a click on plain text leaves focus on the dialog itself, outside any React handler
  const keys = useRef({ flush: s.flush, ready, onAddTask, onPanel, onFullscreen, enabled: wide && !blank });
  useEffect(() => { keys.current = { flush: s.flush, ready, onAddTask, onPanel, onFullscreen, enabled: wide && !blank }; });
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      const k = keys.current;
      const cmd = e.metaKey || e.ctrlKey;
      if (cmd && e.shiftKey && e.code === "KeyF") k.onFullscreen();
      else if (cmd && e.code === "KeyJ" && k.enabled) k.onPanel();
      else if (cmd && e.code === "KeyS") void k.flush();
      else if (cmd && e.shiftKey && (e.code === "Enter" || e.code === "NumpadEnter")) {
        const trigger = document.querySelector<HTMLButtonElement>("[data-s3-release]");
        if (!k.ready || !trigger) return;
        // through the button itself, a frame later: opened from inside a field, the dialog's focus trap takes focus back
        requestAnimationFrame(() => { trigger.focus(); trigger.click(); });
      } else if (e.code === "KeyN" && !cmd && !e.altKey && !e.shiftKey && k.enabled && e.target instanceof Element && !isTyping(e.target) && !inCode(e.target) && !e.target.closest(".xterm") && document.querySelectorAll("[role=dialog][data-state=open]").length === 1) k.onAddTask();
      else return;
      e.preventDefault();
      e.stopPropagation();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const sep = <span aria-hidden className="mx-2 h-3 w-px bg-line-strong" />;
  return (
    <StudioDialog
      title={t("editor.lab.workspace.title")}
      subtitle={lessonTitle}
      closeLabel={t("editor.lab.common.close")}
      onClose={onClose}
      initialFocus={initialFocus}
      fullscreen={fullscreen}
      onFullscreen={onFullscreen}
      className="flex h-dvh w-7xl flex-col overflow-hidden 2xl:w-400"
      footer={
        <>
          <span className="mr-auto hidden items-center gap-1.5 self-center text-xs text-fg-subtle lg:inline-flex">
            <Kbd>⌘S</Kbd>{t("editor.lab.workspace.saveNow")}{sep}<Kbd>N</Kbd>{t("editor.labEnv.workspace.addTask")}{sep}<Kbd>⌘J</Kbd>{panelLabel}{sep}<Kbd>⌘⇧↵</Kbd>{t("editor.lab.workspace.release")}{sep}<Kbd>Esc</Kbd>{t("editor.lab.workspace.closePopups")}
          </span>
          <span className="mr-auto hidden self-center text-xs text-fg-subtle md:inline lg:hidden">{t("editor.lab.workspace.autosave")}</span>
          <button type="button" onClick={onClose} className={btn("ghost", "md", "max-md:ml-auto")}>{t("editor.lab.common.close")}</button>
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-5 py-2.5 max-sm:px-4">
          {wide && !blank ? lead : null}
          <EnvCheckChip check={check} issues={issues} next={next} onJump={wide ? onJump : undefined} onRetry={() => void s.flush()} summary={summary} />
          {wide ? (
            <>
              <Tip label={t("editor.labEnv.check.tip")}>
                <button type="button" data-se-check onClick={s.startCheck} aria-disabled={checking || undefined} disabled={s.locked || checking || !s.content?.steps.length} className={btn("ghost", "md")}>
                  {checking ? <Loader aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Play aria-hidden />}{t("editor.labEnv.check.run")}
                </button>
              </Tip>
              {machineButton}
              <EnvAiButton s={s} mode="draft" />
              <EnvAiButton s={s} mode="fix" />
            </>
          ) : null}
          <LiveLine s={s} className="max-2xl:hidden" />
          <ReviewLine s={s} />
          <span className="ml-auto flex items-center gap-x-3">
            <Versions s={s} now={now} />
            {wide ? <PackageMenu s={s} lessonTitle={lessonTitle} /> : null}
            <ReleaseButton s={s} ready={ready} block={block} open={releaseOpen} onOpenChange={onReleaseOpen} toReview={s.content?.profile === "ROOT"} />
          </span>
        </div>
        {!wide ? (
          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto bg-canvas p-4 scrollbar-thin">
            <p className="m-0 flex items-start gap-2 text-sm text-fg-muted">
              <MonitorSmartphone aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
              {t("editor.labEnv.workspace.narrow")}
            </p>
            <section aria-label={t("editor.lab.workspace.status")} className="rounded-md border border-line bg-surface p-1.5">
              <h3 className="m-0 px-2.5 pb-1 pt-1.5 text-xs font-semibold text-fg-subtle">{issues.length ? t("editor.lab.chip.before", { version: next }) : t("editor.lab.workspace.status")}</h3>
              {issues.length ? <IssueList issues={issues} /> : (
                <p className="m-0 flex items-center gap-2 px-2.5 py-2 text-sm"><CircleCheck aria-hidden className="size-4 text-ok" />{ready ? t("editor.lab.workspace.ready", { version: next }) : (block ?? check.text)}</p>
              )}
              <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line px-2.5 pb-1.5 pt-2"><LiveLine s={s} /><ReviewLine s={s} /></p>
            </section>
            <section aria-label={t("editor.lab.versions.label")} className="rounded-md border border-line bg-surface p-1.5">
              <h3 className="m-0 px-2.5 pb-1 pt-1.5 text-xs font-semibold text-fg-subtle">{t("editor.lab.versions.label")}</h3>
              <VersionList s={s} now={now} />
            </section>
          </div>
        ) : children}
      </div>
    </StudioDialog>
  );
}
