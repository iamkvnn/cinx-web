import { useEffect, useRef, type ReactNode } from "react";
import { CircleCheck, Loader, MonitorSmartphone, Play, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNow } from "@/features/instructor/lib/use-now";
import { btn } from "../../../../ui/classes";
import { StudioDialog } from "../../../../ui/StudioDialog";
import { Kbd } from "../../../ui/Kbd";
import { ProjectAiButton } from "../cozx/buttons";
import { inCode, isTyping } from "../s3/model";
import { LiveLine, ReleaseButton, VersionList, Versions } from "../s3/Status";
import { CheckChip, IssueList } from "./Status";
import type { CheckKind, Issue, Target } from "./model";
import type { LabProjectSession } from "./use-lab-project-studio";

export interface ShellProps {
  s: LabProjectSession;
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
  /** N: a new file, where the concept has a tree on screen */
  onAddFile: () => void;
  /** ⌘J: the bottom panel */
  onPanel?: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
  /** shown first in the header strip (the concept's tabs) */
  lead?: ReactNode;
  initialFocus?: string;
  children: ReactNode;
}

/**
 * The workspace dialog both concepts share: the header strip (check chip, live line, versions, release), the keys
 * (⌘S, N, ⌘⇧↵) and the state-only view below md. What sits between the header and the footer is the concept's.
 */
export function Shell({ s, lessonTitle, wide, check, issues, ready, block, releaseOpen, onReleaseOpen, onJump, onClose, onAddFile, onPanel, fullscreen, onFullscreen, lead, initialFocus, children }: ShellProps) {
  const { t } = useTranslation("studio");
  const now = useNow();
  const next = (s.live?.version ?? 0) + 1;
  const blank = !s.content?.files.length;

  // the keys live on the window: a click on plain text leaves focus on the dialog itself, outside any React handler
  const keys = useRef({ flush: s.flush, ready, onAddFile, onPanel, onFullscreen, enabled: wide && !blank });
  useEffect(() => { keys.current = { flush: s.flush, ready, onAddFile, onPanel, onFullscreen, enabled: wide && !blank }; });
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      const k = keys.current;
      const cmd = e.metaKey || e.ctrlKey;
      if (cmd && e.shiftKey && e.code === "KeyF") k.onFullscreen();
      else if (cmd && e.code === "KeyJ" && k.enabled && k.onPanel) k.onPanel();
      else if (cmd && e.code === "KeyS") void k.flush();
      else if (cmd && e.shiftKey && (e.code === "Enter" || e.code === "NumpadEnter")) {
        const trigger = document.querySelector<HTMLButtonElement>("[data-s3-release]");
        if (!k.ready || !trigger) return;
        // through the button itself, a frame later: opened from inside a field, the dialog's focus trap takes focus back
        requestAnimationFrame(() => { trigger.focus(); trigger.click(); });
      } else if (e.code === "KeyN" && !cmd && !e.altKey && !e.shiftKey && k.enabled && e.target instanceof Element && !isTyping(e.target) && !inCode(e.target) && document.querySelectorAll("[role=dialog][data-state=open]").length === 1) k.onAddFile();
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
            <Kbd>⌘S</Kbd>{t("editor.lab.workspace.saveNow")}{sep}<Kbd>N</Kbd>{t("editor.labProject.workspace.addFile")}{sep}<Kbd>⌘J</Kbd>{t("editor.labProject.workspace.panel")}{sep}<Kbd>⌘⇧↵</Kbd>{t("editor.lab.workspace.release")}{sep}<Kbd>Esc</Kbd>{t("editor.lab.workspace.closePopups")}
          </span>
          <span className="mr-auto hidden self-center text-xs text-fg-subtle md:inline lg:hidden">{t("editor.lab.workspace.autosave")}</span>
          <button type="button" onClick={onClose} className={btn("ghost", "md", "max-md:ml-auto")}>{t("editor.lab.common.close")}</button>
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-5 py-2.5 max-sm:px-4">
          {wide && !blank ? lead : null}
          <CheckChip check={check} issues={issues} next={next} onJump={wide ? onJump : undefined} onRetry={() => void s.flush()} />
          {wide ? (
            <>
              <ProjectAiButton s={s} mode="draft" />
              <ProjectAiButton s={s} mode="fix" />
            </>
          ) : null}
          <LiveLine s={s} className="max-sm:hidden" />
          <span className="ml-auto flex items-center gap-x-3">
            {s.locked || !wide || blank ? null : (
              <>
                <button type="button" disabled={s.saveState === "saving" || s.checking} onClick={() => void s.flush()} className={btn("ghost", "md")}><Save aria-hidden />{t("editor.lab.workspace.save")}</button>
                <button type="button" disabled={s.saveState === "saving" || s.checking || s.checkState === "checking"} onClick={() => void s.runCheck()} className={btn("ghost", "md")}>
                  {s.checking || s.checkState === "checking" ? <Loader aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Play aria-hidden />}{t("editor.lab.workspace.runCheck")}
                </button>
              </>
            )}
            <Versions s={s} now={now} />
            <ReleaseButton s={s} ready={ready} block={block} open={releaseOpen} onOpenChange={onReleaseOpen} />
          </span>
        </div>
        {!wide ? <NarrowView s={s} issues={issues} ready={ready} block={block} check={check} next={next} now={now} /> : children}
      </div>
    </StudioDialog>
  );
}

/** Below md there is no room for the editors: what blocks a release, and the versions. */
function NarrowView({ s, issues, ready, block, check, next, now }: Pick<ShellProps, "s" | "issues" | "ready" | "block" | "check"> & { next: number; now: ReturnType<typeof useNow> }) {
  const { t } = useTranslation("studio");
  return (
    <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto bg-canvas p-4 scrollbar-thin">
      <p className="m-0 flex items-start gap-2 text-sm text-fg-muted">
        <MonitorSmartphone aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        {t("editor.labProject.workspace.narrow")}
      </p>
      <section aria-label={t("editor.lab.workspace.status")} className="rounded-md border border-line bg-surface p-1.5">
        <h3 className="m-0 px-2.5 pb-1 pt-1.5 text-xs font-semibold text-fg-subtle">{issues.length ? t("editor.lab.chip.before", { version: next }) : t("editor.lab.workspace.status")}</h3>
        {issues.length ? <IssueList issues={issues} /> : (
          <p className="m-0 flex items-center gap-2 px-2.5 py-2 text-sm"><CircleCheck aria-hidden className="size-4 text-ok" />{ready ? t("editor.lab.workspace.ready", { version: next }) : (block ?? check.text)}</p>
        )}
        <p className="m-0 border-t border-line px-2.5 pb-1.5 pt-2"><LiveLine s={s} /></p>
      </section>
      <section aria-label={t("editor.lab.versions.label")} className="rounded-md border border-line bg-surface p-1.5">
        <h3 className="m-0 px-2.5 pb-1 pt-1.5 text-xs font-semibold text-fg-subtle">{t("editor.lab.versions.label")}</h3>
        <VersionList s={s} now={now} />
      </section>
    </div>
  );
}
