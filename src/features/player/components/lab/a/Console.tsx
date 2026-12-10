import { useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, CornerDownLeft, FlaskConical, Lock, Play, SquareTerminal, TextCursorInput, TriangleAlert, WrapText } from "lucide-react";
import { Link } from "react-router";
import { Trans, useTranslation } from "react-i18next";
import type { LabAttempt, LabAttemptSummary, LabView } from "@/shared/types/lab";
import { Button } from "@/shared/ui/Button";
import { Field, Textarea } from "@/shared/ui/Field";
import { argsOf, checkInput, parseValue } from "@/shared/lib/lab-values";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import type { LabProblem } from "../use-lab";
import { RunResult, type PendingRun } from "./RunResult";
import { customReady, nextMonth } from "./format";
import { StatusDot } from "./marks";
import { CaseTable } from "./values";

export type ConsoleTab = "cases" | "result" | "custom";

interface ConsoleProps {
  view: LabView;
  attempt: LabAttempt | null;
  pending: PendingRun | null;
  history: LabAttemptSummary[];
  problem: LabProblem;
  outOfRuns: boolean;
  busy: boolean;
  tab: ConsoleTab;
  onTab: (tab: ConsoleTab) => void;
  collapsed: boolean;
  onToggle: () => void;
  now: number;
  custom: string;
  onCustom: (text: string) => void;
  onRun: (customInput?: string) => void;
  onAsk: (attempt: LabAttempt) => void;
  onNext?: () => void;
}

/** The panel under the editor: the sample cases, the result of the last run, and a run on your own input. */
export function Console(props: ConsoleProps) {
  const { t } = useTranslation("player");
  const { view, attempt, pending, history, problem, outOfRuns, busy, tab, onTab, collapsed, onToggle, now, custom, onCustom, onRun } = props;
  const settled = attempt && (attempt.status === "DONE" || attempt.status === "ERROR");
  const ok = settled && attempt.outcome === "OK" && (attempt.purpose === "SUBMIT" ? Boolean(attempt.passed) : attempt.cases.length > 0 && attempt.cases.every((c) => c.status === "PASSED"));
  const resultMark = pending || (attempt && !settled)
    ? <span aria-hidden className="size-2 rounded-full bg-brand" />
    : settled && attempt.customInput === null
      ? <span role="img" aria-label={ok ? t("lab.console.allPassed") : t("lab.console.someFailed")}><StatusDot status={ok ? "PASSED" : "WRONG_ANSWER"} size="sm" /></span>
      : null;

  return (
    <Tabs value={tab} onValueChange={(v) => { onTab(v as ConsoleTab); if (collapsed) onToggle(); }} className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line pr-2">
        <TabsList className="h-11 min-w-0 flex-1 gap-4 border-b-0 px-4">
          <TabsTrigger value="cases" className="h-11"><FlaskConical aria-hidden />{t("lab.console.tabCases")}</TabsTrigger>
          <TabsTrigger value="result" className="h-11"><SquareTerminal aria-hidden />{t("lab.console.tabResult")}{resultMark}</TabsTrigger>
          <TabsTrigger value="custom" className="h-11"><TextCursorInput aria-hidden />{t("lab.console.tabCustom")}</TabsTrigger>
        </TabsList>
        <Tooltip content={collapsed ? t("lab.console.open") : t("lab.console.collapse")}>
          <Button variant="ghost" size="iconSm" aria-label={collapsed ? t("lab.console.open") : t("lab.console.collapse")} aria-expanded={!collapsed} onClick={onToggle}>
            <ChevronDown aria-hidden className={cn("transition-transform duration-base ease-standard", collapsed && "rotate-180")} />
          </Button>
        </Tooltip>
      </div>
      {collapsed ? null : (
        <>
          <Notice problem={problem} outOfRuns={outOfRuns} now={now} />
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
            <TabsContent value="cases" className="px-4 pb-5 pt-3">
              <Cases view={view} onUse={(input) => { onCustom(input); onTab("custom"); }} />
            </TabsContent>
            <TabsContent value="result" className="px-4 pb-5 pt-3">
              <RunResult view={view} attempt={attempt} pending={pending} history={history} now={now} onAsk={props.onAsk} onNext={props.onNext} onRun={() => onRun()} canRun={!busy && !outOfRuns} />
            </TabsContent>
            <TabsContent value="custom" className="px-4 pb-5 pt-3">
              {view.mode === "FUNCTION" && view.signature ? (
                <FunctionInput view={view} value={custom} onChange={onCustom} onRun={() => onRun(custom)} disabled={busy || outOfRuns || !customReady(view, custom)} />
              ) : (
                <CustomInput view={view} value={custom} onChange={onCustom} onRun={() => onRun(custom)} disabled={busy || outOfRuns || !customReady(view, custom)} />
              )}
            </TabsContent>
          </div>
        </>
      )}
    </Tabs>
  );
}

export function Notice({ problem, outOfRuns, now }: { problem: LabProblem; outOfRuns: boolean; now: number }) {
  const { t } = useTranslation("player");
  const strong = { b: <strong className="font-semibold" /> };
  let body: ReactNode = null;
  if (outOfRuns || problem === "QUOTA") {
    body = (
      <>
        <span className="min-w-0 flex-1">
          <Trans t={t} i18nKey="lab.notice.quota" values={{ date: nextMonth(now) }} components={strong} />
        </span>
        <Link to="/plans" className="inline-flex min-h-6 shrink-0 items-center rounded-xs font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warn/50">{t("lab.notice.plans")}</Link>
      </>
    );
  } else if (problem === "NOT_ENTITLED") {
    body = (
      <>
        <span className="min-w-0 flex-1"><Trans t={t} i18nKey="lab.notice.notEntitled" components={strong} /></span>
        <Link to="/plans" className="inline-flex min-h-6 shrink-0 items-center rounded-xs font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warn/50">{t("lab.notice.plans")}</Link>
      </>
    );
  } else if (problem === "IN_FLIGHT") {
    body = <span className="min-w-0 flex-1"><Trans t={t} i18nKey="lab.notice.inFlight" components={strong} /></span>;
  } else if (problem === "USED_UP") {
    body = <span className="min-w-0 flex-1"><Trans t={t} i18nKey="lab.notice.usedUp" components={strong} /></span>;
  } else if (problem === "RATE") {
    body = <span className="min-w-0 flex-1"><Trans t={t} i18nKey="lab.notice.rate" components={strong} /></span>;
  } else if (problem === "FAILED") {
    body = <span className="min-w-0 flex-1"><Trans t={t} i18nKey="lab.notice.failed" components={strong} /></span>;
  }
  if (!body) return null;
  return (
    <div role="status" className="flex shrink-0 items-start gap-2.5 bg-warn-subtle px-4 py-2.5 text-sm text-warn-strong">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {body}
    </div>
  );
}

function Cases({ view, onUse }: { view: LabView; onUse: (input: string) => void }) {
  const { t } = useTranslation("player");
  return (
    <div className="flex flex-col gap-3">
      {view.mode === "FUNCTION" && view.signature ? <CaseTable view={view} onUse={onUse} /> : <div className="grid grid-cols-3 gap-3 max-xl:grid-cols-2">
        {view.visibleCases.map((c, i) => (
          <section key={c.id} aria-label={c.name ? t("lab.io.testNamed", { n: i + 1, name: c.name }) : t("lab.io.test", { n: i + 1 })} className="flex min-w-0 flex-col gap-2 rounded-md bg-canvas p-3">
            <div className="flex items-center gap-2">
              <h3 className="m-0 min-w-0 flex-1 truncate text-sm font-normal"><span className="font-bold text-fg">{t("lab.io.test", { n: i + 1 })}</span>{c.name ? <span className="text-fg-subtle"> · {c.name}</span> : null}</h3>
              <Tooltip content={t("lab.io.copyToCustom")}>
                <Button variant="ghost" size="iconSm" aria-label={t("lab.io.useAsCustom", { n: i + 1 })} onClick={() => onUse(c.input)}><TextCursorInput aria-hidden /></Button>
              </Tooltip>
            </div>
            <Io title={t("lab.io.input")} text={c.input} />
            <Io title={t("lab.io.expectedOutput")} text={c.expected} />
          </section>
        ))}
      </div>}
      <p className="m-0 flex items-center gap-2 text-sm text-fg-muted">
        <Lock aria-hidden className="size-4 shrink-0 text-fg-subtle" />
        {t("lab.console.hiddenNote", { count: view.hiddenCaseCount })}
      </p>
    </div>
  );
}

function Io({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-semibold text-fg-subtle">{title}</span>
      <pre className="m-0 overflow-x-auto rounded-sm bg-surface px-3 py-2 font-code text-sm leading-relaxed text-fg shadow-xs scrollbar-thin">{text}</pre>
    </div>
  );
}

function CustomInput({ view, value, onChange, onRun, disabled }: { view: LabView; value: string; onChange: (v: string) => void; onRun: () => void; disabled: boolean }) {
  const { t } = useTranslation("player");
  const [touched, setTouched] = useState(false);
  return (
    <div data-laba-custom className="flex flex-col gap-3">
      <label htmlFor="laba-custom" className="text-sm text-fg-muted">
        <Trans t={t} i18nKey="lab.console.customLabel" components={{ b: <strong className="font-semibold text-fg" /> }} />
      </label>
      <Textarea
        id="laba-custom"
        value={value}
        onChange={(e) => { onChange(e.target.value); setTouched(true); }}
        onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !disabled) { e.preventDefault(); e.stopPropagation(); onRun(); } }}
        placeholder={view.visibleCases[0]?.input ?? ""}
        spellCheck={false}
        className="min-h-28 font-code text-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onRun} disabled={disabled}><Play aria-hidden />{t("lab.console.customRun")}</Button>
        {!value && !touched ? (
          <Button variant="ghost" size="sm" onClick={() => onChange(view.visibleCases[0]?.input ?? "")}><CornerDownLeft aria-hidden />{t("lab.console.useSample")}</Button>
        ) : null}
      </div>
    </div>
  );
}

const oneLine = (v: string) => {
  const parts = v.split("\n");
  if (parts.length === 1) return v;
  const last = parts.length - 1;
  // each newline run, with the blanks around it, becomes one space
  return parts.map((s, i) => (i === 0 ? s.trimEnd() : i === last ? s.trimStart() : s.trim())).filter((s, i) => i === 0 || i === last || s).join(" ");
};

/**
 * FUNCTION mode: one field per parameter, each checked as it is typed, or ("Văn bản") the whole input as text, one
 * literal per line. Either way the value kept is the text form, so the run and the shortcut read the same thing.
 */
function FunctionInput({ view, value, onChange, onRun, disabled }: { view: LabView; value: string; onChange: (v: string) => void; onRun: () => void; disabled: boolean }) {
  const { t } = useTranslation("player");
  const params = view.signature?.params ?? [];
  const [asText, setAsText] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const lines = value.split("\n");
  const fields = params.map((_, i) => lines[i] ?? "");
  const sample = argsOf(view.visibleCases[0]?.input ?? "");
  const setField = (i: number, v: string) => onChange(params.map((_, j) => (j === i ? oneLine(v) : fields[j])).join("\n"));
  const toggle = () => {
    // the fields read line by line, so blank lines go before switching to them
    if (asText) onChange(argsOf(value).join("\n"));
    setAsText(!asText);
  };
  const issues = asText && (value.trim() || touched.text) ? checkInput(value, params) : [];
  // a field holds one literal: Enter does not add a line (⌘↵ still runs)
  const noNewline = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) e.preventDefault();
  };

  return (
    <div data-laba-custom className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <p className="m-0 min-w-0 flex-1 text-sm text-fg-muted">
          <Trans t={t} i18nKey="lab.console.fnIntro" components={{ b: <strong className="font-semibold text-fg" /> }} />
        </p>
        <Tooltip content={asText ? t("lab.console.toParams") : t("lab.console.toText")}>
          <Button variant="ghost" size="sm" aria-pressed={asText} onClick={toggle} className="shrink-0 aria-pressed:bg-brand-subtle aria-pressed:text-brand"><WrapText aria-hidden />{t("lab.console.text")}</Button>
        </Tooltip>
      </div>
      {asText ? (
        <Field
          label={<>{t("lab.io.input")} <span className="font-normal text-fg-subtle">{t("lab.console.perLine", { names: params.map((p) => p.name).join(", ") })}</span></>}
          error={issues.length ? issues.map((x) => <span key={`${x.line}-${x.message}`} className="block">{t("lab.console.lineIssue", { line: x.line, message: x.message })}</span>) : undefined}
        >
          <Textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, text: true }))}
            placeholder={view.visibleCases[0]?.input ?? ""}
            spellCheck={false}
            className="min-h-24 font-code text-sm"
          />
        </Field>
      ) : (
        <div className="flex flex-col gap-3">
          {params.map((p, i) => {
            const check = parseValue(fields[i], p.type);
            const show = !check.ok && (fields[i].trim() !== "" || touched[p.name]);
            return (
              <Field
                key={p.name}
                label={<><span className="font-code">{p.name}</span> <span className="font-normal text-fg-subtle">· <span className="font-code">{p.type}</span></span></>}
                error={show && !check.ok ? `${p.name}: ${check.error}` : undefined}
              >
                <Textarea
                  rows={1}
                  value={fields[i]}
                  onChange={(e) => setField(i, e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, [p.name]: true }))}
                  onKeyDown={noNewline}
                  placeholder={sample[i] ?? ""}
                  spellCheck={false}
                  className="field-sizing-content min-h-10 resize-none py-2 font-code text-sm"
                />
              </Field>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onRun} disabled={disabled}><Play aria-hidden />{t("lab.console.customRun")}</Button>
        {!value.trim() ? (
          <Button variant="ghost" size="sm" onClick={() => onChange(view.visibleCases[0]?.input ?? "")}><CornerDownLeft aria-hidden />{t("lab.console.useSample")}</Button>
        ) : null}
      </div>
    </div>
  );
}
