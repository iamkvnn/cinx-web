import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, CircleCheck, Target } from "lucide-react";
import type { LabAttempt, LabAttemptPurpose, LabView } from "@/shared/types/lab";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { CodeEditor } from "@/shared/ui/CodeEditor";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { LabLessonProps } from "../props";
import { languageOf } from "../../../lib/lab-data";
import type { LabSession } from "../use-lab";
import { Console, type ConsoleTab } from "./Console";
import { StatementPane, type StatementTab } from "./StatementPane";
import { StatusBar } from "./StatusBar";
import { Toolbar } from "./Toolbar";
import { Splitter } from "./Splitter";
import { Eyebrow } from "./shared";
import { askAbout } from "../environment/ask-excerpt";
import { customReady, excerptOf, nextMonth, score1 } from "./format";
import type { PendingRun } from "./RunResult";

const SIZES_KEY = "cinx.lab.a.sizes";
const CONSOLE_HEAD = 44;

function readSizes(): { statement?: number; console?: number } {
  try { return JSON.parse(localStorage.getItem(SIZES_KEY) ?? "{}") as { statement?: number; console?: number }; } catch { return {}; }
}

/** Width of an element and height of another, kept current. */
function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box] as const;
}

interface WorkspaceProps extends LabLessonProps {
  lab: LabSession;
  view: LabView;
  now: number;
}

/** Wide screens: the statement, the editor with its toolbar, the console under it, and a status line. */
export function Workspace({ lab, view, now, lesson, chapterSize, slim, onPrev, onNext, nextTitle }: WorkspaceProps) {
  const { t } = useTranslation("player");
  const addToast = useToastStore((s) => s.addToast);
  const { editor, codeFor, onCodeChange, attempt, starting, busy, problem, saveState, retrySave, switchRuntime, resetCode, attempts, run, submit } = lab;
  const history = attempts.data ?? [];
  const [stTab, setStTab] = useState<StatementTab>("statement");
  const [coTab, setCoTab] = useState<ConsoleTab>(history.length ? "result" : "cases");
  const [collapsed, setCollapsed] = useState(false);
  // a run reveals the console to at least half the column until the learner sizes it again
  const [reveal, setReveal] = useState(false);
  const [custom, setCustom] = useState("");
  // an attempt that is already there when the screen opens shows its result at once
  const [shownAttempt, setShownAttempt] = useState<string | null>(null);
  if (attempt && attempt.id !== shownAttempt) {
    setShownAttempt(attempt.id);
    setCoTab("result");
    setCollapsed(false);
  }
  const [pending, setPending] = useState<PendingRun | null>(null);
  const [sizes, setSizes] = useState(readSizes);
  const [rowRef, row] = useBox<HTMLDivElement>();
  const [colRef, col] = useBox<HTMLDivElement>();

  const language = lab.language ?? view.languages[0];
  const runtime = language.runtimeId;
  const outOfRuns = view.runsLeftThisMonth === 0 || problem === "QUOTA";
  const blocked = outOfRuns ? t("lab.workspace.blocked", { date: nextMonth(now) }) : null;
  const running: LabAttemptPurpose | null = starting ? pending?.purpose ?? null : busy ? attempt?.purpose ?? null : null;

  // sizes: what the learner dragged to, else a share of the room, always inside the bounds of the room
  const stMin = 320;
  const stMax = Math.max(stMin, Math.min(720, row.w - 420));
  const stWidth = Math.round(Math.min(stMax, Math.max(stMin, sizes.statement ?? row.w * 0.4)));
  const coMax = Math.max(160, col.h - 200);
  const coHeight = collapsed ? CONSOLE_HEAD : Math.round(Math.min(coMax, Math.max(140, sizes.console ?? col.h * 0.36, reveal ? col.h * 0.56 : 0)));
  const save = (next: { statement?: number; console?: number }) => {
    const merged = { ...sizes, ...next };
    setSizes(merged);
    try { localStorage.setItem(SIZES_KEY, JSON.stringify(merged)); } catch { /* no storage */ }
  };

  const start = useCallback((purpose: LabAttemptPurpose, customInput?: string) => {
    if (busy || starting || outOfRuns) return;
    setPending({ purpose, custom: customInput !== undefined });
    setCoTab("result");
    setCollapsed(false);
    setReveal(true);
    if (purpose === "SUBMIT") submit();
    else run(customInput);
  }, [busy, starting, outOfRuns, submit, run]);

  // ⌘↵ submits, ⌘' runs; in the custom input box ⌘↵ runs that input
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const inCustom = Boolean((e.target as HTMLElement | null)?.closest?.("[data-laba-custom]"));
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (inCustom) { if (customReady(view, custom)) start("RUN", custom); } else start("SUBMIT"); }
      else if (e.key === "'") { e.preventDefault(); e.stopPropagation(); start("RUN"); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [start, custom, view]);

  const reset = () => {
    const before = editor.current?.getValue() ?? "";
    resetCode();
    addToast(t("lab.workspace.resetDone"), "info", undefined, 6000, { label: t("lab.workspace.undo"), onClick: () => editor.current?.setValue(before) });
  };
  const ask = (a: LabAttempt) => {
    const failed = a.cases.filter((c) => c.status !== "PASSED").length;
    askAbout(excerptOf(t, a) || t("lab.tutor.fromResult", { count: failed }), "check", t("lab.tutor.fromResult", { count: failed }));
  };

  return (
    <div className="flex flex-col gap-3">
      <header className={cn("flex items-end gap-4 transition-[padding] duration-slow ease-standard motion-reduce:transition-none", slim && "pl-8")}>
        <div className="min-w-0 flex-1">
          <Eyebrow lesson={lesson} chapterSize={chapterSize} />
          <h1 className="m-0 mt-1 truncate text-2xl font-extrabold leading-tight tracking-tight text-fg">{lesson.title}</h1>
        </div>
        {view.passed ? (
          <Badge tone="ok" className="h-7 px-2.5 text-sm"><CircleCheck aria-hidden />{t("lab.workspace.passedScore", { score: score1(view.bestScore ?? 10) })}</Badge>
        ) : (
          <span className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-fg-muted"><Target aria-hidden className="size-4 text-brand" />{t("lab.workspace.goal", { score: view.passScore })}</span>
        )}
        <div className="flex items-center gap-1.5">
          <Tooltip content={t("lab.nav.prev")}><Button variant="secondary" size="iconSm" aria-label={t("lab.nav.prev")} onClick={onPrev} disabled={!onPrev}><ChevronLeft aria-hidden /></Button></Tooltip>
          <Tooltip content={nextTitle ? t("lab.nav.nextTitled", { title: nextTitle }) : t("lab.nav.next")}><Button variant="secondary" size="iconSm" aria-label={t("lab.nav.next")} onClick={onNext} disabled={!onNext}><ChevronRight aria-hidden /></Button></Tooltip>
        </div>
      </header>

      <div className="flex flex-col" style={{ height: "max(34rem, calc(100dvh - 13.75rem))" }}>
        <div ref={rowRef} className="flex min-h-0 flex-1">
          <section aria-label={t("lab.tabs.statement")} className="min-w-0 shrink-0 overflow-hidden rounded-lg bg-surface shadow-sm" style={{ width: stWidth } as CSSProperties}>
            <StatementPane
              view={view}
              history={history}
              tab={stTab}
              onTab={setStTab}
              now={now}
              onShowCases={() => { setCoTab("cases"); setCollapsed(false); }}
            />
          </section>
          <Splitter orientation="vertical" value={stWidth} min={stMin} max={stMax} onChange={(n) => save({ statement: n })} label={t("lab.workspace.resizeStatement")} />
          <div ref={colRef} className="flex min-h-0 min-w-0 flex-1 flex-col">
            <section aria-label={t("lab.workspace.editor")} className="laba-editor flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-surface shadow-sm transition-shadow duration-base ease-standard">
              <Toolbar
                languages={view.languages}
                language={language}
                onLanguage={switchRuntime}
                saveState={saveState}
                onRetrySave={retrySave}
                hasDraft={Boolean(view.workspace[runtime])}
                onReset={reset}
                onRun={() => start("RUN")}
                onSubmit={() => start("SUBMIT")}
                running={running}
                busy={busy || starting}
                blocked={blocked}
              />
              <div className="min-h-0 flex-1">
                <CodeEditor ref={editor} defaultValue={codeFor(runtime)} onChange={onCodeChange} language={languageOf(runtime)} label={t("lab.workspace.codeLabel", { file: language.fileName })} minHeight="0" />
              </div>
            </section>
            <Splitter orientation="horizontal" value={coHeight} min={CONSOLE_HEAD} max={coMax} direction={-1} onChange={(n) => { setReveal(false); setCollapsed(n <= CONSOLE_HEAD + 20); if (n > CONSOLE_HEAD + 20) save({ console: n }); }} label={t("lab.workspace.resizeConsole")} />
            <section aria-label={t("lab.workspace.console")} className="shrink-0 overflow-hidden rounded-lg bg-surface shadow-sm" style={{ height: coHeight }}>
              <Console
                view={view}
                attempt={attempt}
                pending={starting ? pending : null}
                history={history}
                problem={problem}
                outOfRuns={outOfRuns}
                busy={busy || starting}
                tab={coTab}
                onTab={setCoTab}
                collapsed={collapsed}
                onToggle={() => setCollapsed((c) => !c)}
                now={now}
                custom={custom}
                onCustom={setCustom}
                onRun={(input) => start("RUN", input)}
                onAsk={ask}
                onNext={onNext}
              />
            </section>
          </div>
        </div>
        <StatusBar view={view} language={language} now={now} />
      </div>
    </div>
  );
}
