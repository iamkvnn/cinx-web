import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, Loader, MonitorSmartphone, Play, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNow } from "@/features/instructor/lib/use-now";
import type { LabRuntimeId } from "@/shared/types/lab";
import { btn } from "../../../../ui/classes";
import { StudioDialog } from "../../../../ui/StudioDialog";
import { Kbd } from "../../../ui/Kbd";
import { CodeFixButton } from "../cozx/buttons";
import type { LabStudioSession } from "../use-lab-studio";
import { CasesCard } from "./CasesCard";
import { inCode, isBlank, isTyping, MAX_CASES, newCase, reducedMotion, tokenMs, type CheckKind, type CodeView, type Issue, type Target } from "./model";
import { SolutionCard } from "./SolutionCard";
import { StartPanel } from "./StartPanel";
import { StatementCard } from "./StatementCard";
import { CheckChip, IssueList, LiveLine, ReleaseButton, VersionList, Versions } from "./Status";
import { useLandOnce } from "../../../lib/use-land-once";

/** Scrolls the one scroller to an element by hand (never scrollIntoView inside a clipped dialog), then marks it once. */
function reveal(box: HTMLElement | null, el: Element | null, focus?: HTMLElement | null) {
  if (!el || !box) return;
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 16;
  box.scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" });
  focus?.focus({ preventScroll: true });
  if (!reducedMotion()) el.animate([{ opacity: 0.35, transform: "scale(0.97)" }, { opacity: 1, transform: "none" }], { duration: tokenMs("slow"), delay: 180, easing: "cubic-bezier(0.3, 1.3, 0.6, 1)", fill: "backwards" });
}

interface WorkspaceProps {
  s: LabStudioSession;
  lessonTitle: string;
  wide: boolean;
  saved: { pending: boolean; savedInput: (id: string) => string | undefined; fill: { tick: number; ids: string[] } };
  check: { kind: CheckKind; text: string };
  issues: Issue[];
  ready: boolean;
  block: string | null;
  releaseOpen: boolean;
  onReleaseOpen: (open: boolean) => void;
  /** where to land when opened from the lesson page's list */
  initial: Target | null;
  onClose: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
}

/**
 * The lab workspace, one screen: statement, reference solution and test-case inputs. Saving, the check and the expected
 * outputs happen on their own and show as one chip in the header strip; release is one button beside it.
 */
export function Workspace({ s, lessonTitle, wide, saved, check, issues, ready, block, releaseOpen, onReleaseOpen, initial, onClose, fullscreen, onFullscreen }: WorkspaceProps) {
  const { t } = useTranslation("studio");
  const now = useNow();
  const c = s.content!;
  const scroller = useRef<HTMLDivElement>(null);
  const [manual, setManual] = useState(false);
  // the tab that opens: the first language the check found at fault, else the reference solution
  const [tab, setTab] = useState<LabRuntimeId | null>(() => {
    const bad = s.checkState === "failed" ? s.validation?.languages.find((l) => (l.solution && !l.solution.ok) || (l.starter && !l.starter.ok))?.runtimeId : undefined;
    return bad ?? c.languages.find((l) => l.runtimeId === c.referenceRuntimeId)?.runtimeId ?? c.languages.find((l) => l.solutionCode)?.runtimeId ?? c.languages[0]?.runtimeId ?? null;
  });
  const [view, setView] = useState<CodeView>("solution");
  const [focusCase, setFocusCase] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const next = (s.live?.version ?? 0) + 1;
  const start = !manual && isBlank(c);

  const jump = useCallback((t: Target) => {
    if (t.kind === "case") setExpanded(t.caseId);
    if (t.kind === "solution") {
      setManual(true);
      setTab(t.runtimeId);
      setView(t.view);
    }
    // the target may need this render (a tab switch) before it can be found
    requestAnimationFrame(() => {
      const box = scroller.current;
      if (!box) return;
      if (t.kind === "statement") reveal(box, box.querySelector("#s3-statement"), box.querySelector<HTMLElement>("#s3-statement-text"));
      else if (t.kind === "solution") reveal(box, box.querySelector("#s3-solution"));
      else if (t.kind === "cases") reveal(box, box.querySelector("#s3-cases"));
      else {
        const row = box.querySelector(`[data-case="${t.caseId}"]`);
        reveal(box, row?.querySelector("[data-case-label]") ?? row ?? null, box.querySelector<HTMLElement>(`[data-input="${t.caseId}"]`));
      }
    });
  }, []);

  // opened from a line of the lesson page's list: land on it once
  useLandOnce(initial, wide, jump);

  // a test case just added gets the caret in its input
  useEffect(() => {
    if (!focusCase) return;
    const el = scroller.current?.querySelector<HTMLElement>(`[data-input="${focusCase}"]`);
    if (!el) return;
    reveal(scroller.current, el.closest("tr")?.querySelector("[data-case-label]") ?? el, el);
    const id = requestAnimationFrame(() => setFocusCase(null));
    return () => cancelAnimationFrame(id);
  }, [focusCase, c.cases.length]);

  const addCase = () => {
    if (s.locked || c.cases.length >= MAX_CASES) return;
    const k = newCase(c.cases.length);
    setManual(true);
    s.edit((d) => ({ ...d, cases: [...d.cases, k] }));
    setExpanded(k.id);
    setFocusCase(k.id);
  };

  // the language picked on the start panel opens as a tab; its template is not a solution until the author types
  const blank = (runtimeId: LabRuntimeId) => {
    const program = s.runtimes.find((r) => r.id === runtimeId)?.functionMode === false;
    s.edit((d) => ({
      ...d,
      ...(program ? { mode: "PROGRAM" as const, signature: null } : {}),
      languages: d.languages.some((l) => l.runtimeId === runtimeId) ? d.languages : [{ runtimeId, starterCode: "", solutionCode: null }, ...d.languages],
    }));
    setTab(runtimeId);
    setView("solution");
    setManual(true);
  };

  // the keys live on the window: a click on plain text leaves focus on the dialog itself, outside any React handler
  const keys = useRef({ flush: s.flush, ready, addCase, onFullscreen, enabled: wide && !start });
  useEffect(() => { keys.current = { flush: s.flush, ready, addCase, onFullscreen, enabled: wide && !start }; });
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      const k = keys.current;
      const cmd = e.metaKey || e.ctrlKey;
      if (cmd && e.shiftKey && e.code === "KeyF") k.onFullscreen();
      else if (cmd && e.code === "KeyS") void k.flush();
      else if (cmd && e.shiftKey && (e.code === "Enter" || e.code === "NumpadEnter")) {
        const trigger = document.querySelector<HTMLButtonElement>("[data-s3-release]");
        if (!k.ready || !trigger) return;
        // through the button itself, a frame later: opened from inside a field, the dialog's focus trap takes focus back
        requestAnimationFrame(() => { trigger.focus(); trigger.click(); });
      } else if (e.code === "KeyN" && !cmd && !e.altKey && !e.shiftKey && k.enabled && e.target instanceof Element && !isTyping(e.target) && !inCode(e.target) && document.querySelectorAll("[role=dialog][data-state=open]").length === 1) k.addCase();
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
      initialFocus={start ? "#s3-ai-prompt" : "#s3-statement-text"}
      fullscreen={fullscreen}
      onFullscreen={onFullscreen}
      className="flex h-dvh w-7xl flex-col overflow-hidden 2xl:w-400"
      footer={
        <>
          <span className="mr-auto hidden items-center gap-1.5 self-center text-xs text-fg-subtle lg:inline-flex">
            <Kbd>⌘S</Kbd>{t("editor.lab.workspace.saveNow")}{sep}<Kbd>N</Kbd>{t("editor.lab.workspace.addTest")}{sep}<Kbd>⌘⇧↵</Kbd>{t("editor.lab.workspace.release")}{sep}<Kbd>Esc</Kbd>{t("editor.lab.workspace.closePopups")}
          </span>
          <span className="mr-auto hidden self-center text-xs text-fg-subtle md:inline lg:hidden">{t("editor.lab.workspace.autosave")}</span>
          <button type="button" onClick={onClose} className={btn("ghost", "md", "max-md:ml-auto")}>{t("editor.lab.common.close")}</button>
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-5 py-2.5 max-sm:px-4">
          <CheckChip check={check} issues={issues} next={next} onJump={wide ? jump : undefined} onRetry={() => void s.flush()} />
          {wide ? <CodeFixButton s={s} /> : null}
          <LiveLine s={s} className="max-sm:hidden" />
          <span className="ml-auto flex items-center gap-x-3">
            {s.locked ? null : (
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

        <div ref={scroller} data-s3-scroller className="min-h-0 flex-1 overflow-y-auto bg-canvas scrollbar-thin">
          {!wide ? (
            <div className="grid gap-4 p-4">
              <p className="m-0 flex items-start gap-2 text-sm text-fg-muted">
                <MonitorSmartphone aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
                {t("editor.lab.workspace.narrow")}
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
          ) : start ? (
            <StartPanel s={s} onBlank={blank} />
          ) : (
            <div className="grid gap-4 p-5 lg:grid-cols-5">
              <StatementCard s={s} className="flex flex-col lg:col-span-2" />
              <SolutionCard s={s} active={tab} view={view} onTab={setTab} onView={setView} onJumpCase={(id) => jump({ kind: "case", caseId: id })} className="lg:col-span-3" />
              <CasesCard s={s} savedInput={saved.savedInput} fill={saved.fill} expanded={expanded} onExpand={setExpanded} onAdd={addCase} className="lg:col-span-5" />
            </div>
          )}
        </div>
      </div>
    </StudioDialog>
  );
}
