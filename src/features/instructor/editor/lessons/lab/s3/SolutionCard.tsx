import { useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Check, CircleX, Code, Eye, FileCode, Hourglass, Lock, PencilLine, Plus, RotateCcw, Trash, TriangleAlert, Wand } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { StatusDot } from "@/features/player/components/lab/a/marks";
import { CodeEditor, type CodeEditorHandle } from "@/shared/ui/CodeEditor";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import type { LabRuntimeId } from "@/shared/types/lab";
import { btn } from "../../../../ui/classes";
import { ConfirmDialog } from "../../../../ui/ConfirmDialog";
import { Select } from "../../../ui/settings";
import { IconButton, InfoTip, Tip } from "../../../ui/Tip";
import type { LabStudioSession } from "../use-lab-studio";
import { ModeSwitch, SignatureEditor } from "./Signature";
import { codeLanguageOf, hasSolution, isIdent, kb, keepInView, lineCount, markedLines, markerOf, overLimit, referenceOf, RUNTIME_SHORT, runtimeOf, seconds, STARTER, statusLabel, textKey, withMarkers, type CodeView } from "./model";
import { localeOf } from "@/shared/i18n";

const ALL: LabRuntimeId[] = ["python-3.12", "java-21", "cpp-gcc14", "node-22-js", "node-22-ts", "postgres-16"];

/** A segmented two-way switch (Soạn · Xem, Lời giải · Học viên thấy). */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon: typeof Eye }[]; label: string }) {
  return (
    <span role="group" aria-label={label} className="inline-flex shrink-0 gap-0.5 rounded-ctl bg-soft p-0.5">
      {options.map(({ value: v, label: l, icon: Icon }) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={cn("inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-xs font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5", value === v ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}>
          <Icon aria-hidden />{l}
        </button>
      ))}
    </span>
  );
}

/** A card of the workspace: an icon tile, a title, a quiet note, actions at the far end. */
export function Card({ id, icon: Icon, title, note, info, actions, className, style, children }: { id: string; icon: typeof Eye; title: string; note?: ReactNode; info?: ReactNode; actions?: ReactNode; className?: string; style?: React.CSSProperties; children: ReactNode }) {
  return (
    <section id={id} aria-label={title} style={style} className={cn("min-w-0 rounded-md border border-line bg-surface", className)}>
      <div className="flex min-h-13 flex-wrap items-center gap-x-3 gap-y-1 py-2 pl-4 pr-3">
        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-ctl bg-canvas text-fg-muted ring-1 ring-inset ring-line [&_svg]:size-3.5"><Icon /></span>
        <h3 className="m-0 flex min-w-0 flex-1 items-center gap-1">
          <span className="shrink-0 text-sm font-semibold">{title}</span>
          {info ? <InfoTip text={info} label={title} /> : null}
          {note ? <span className="ml-1 min-w-0 truncate text-xs font-normal tabular-nums text-fg-subtle">{note}</span> : null}
        </h3>
        {actions ? <span className="flex items-center gap-1.5">{actions}</span> : null}
      </div>
      {children}
    </section>
  );
}

interface SolutionCardProps {
  s: LabStudioSession;
  active: LabRuntimeId | null;
  view: CodeView;
  /** bumps when the text was replaced from outside (a CozX proposal), so the editors reload it */
  epoch: number;
  onTab: (id: LabRuntimeId) => void;
  onView: (v: CodeView) => void;
  onJumpCase: (caseId: string) => void;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * The reference solutions, one tab per language. The solution is what the author writes; what learners see is derived
 * from it (the part between the markers becomes a TODO), and can be taken over by hand.
 */
export function SolutionCard({ s, active, view, epoch, onTab, onView, onJumpCase, className, style }: SolutionCardProps) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const editor = useRef<CodeEditorHandle>(null);
  const [removing, setRemoving] = useState<LabRuntimeId | null>(null);
  const lang = c.languages.find((l) => l.runtimeId === active) ?? c.languages[0];
  const ref = referenceOf(c);
  const unused = ALL.filter((id) => !c.languages.some((l) => l.runtimeId === id));
  const v = s.validation && (s.checkState === "passed" || s.checkState === "failed") ? s.validation : null;
  const fn = c.mode === "FUNCTION";

  const setLang = (id: LabRuntimeId, fn: (l: (typeof c.languages)[number]) => (typeof c.languages)[number]) =>
    s.edit((d) => ({ ...d, languages: d.languages.map((l) => (l.runtimeId === id ? fn(l) : l)) }));
  const add = (id: LabRuntimeId) => {
    s.edit((d) => ({ ...d, languages: [...d.languages, { runtimeId: id, starterCode: STARTER[id] ?? "", solutionCode: null }] }));
    onTab(id);
    onView("solution");
  };

  const tabDot = (id: LabRuntimeId) => {
    // the server refused the last save for this language: a red mark with a name
    if (s.fieldErrors.some((f) => f.runtimeId === id)) return <span role="img" aria-label={t("editor.lab.solution.serverError", { language: RUNTIME_SHORT[id] })} className="size-2 shrink-0 rounded-full bg-bad" />;
    if (s.checkState === "checking") return <StatusDot status="pending" size="sm" />;
    const l = v?.languages.find((x) => x.runtimeId === id);
    if (!l) return null;
    if (!l.solution) return <StatusDot status="pending" size="sm" />;
    const bad = l.solution.failures[0]?.status ?? (l.solution.compileOutput ? "RUNTIME_ERROR" : l.starter && !l.starter.ok ? "WRONG_ANSWER" : null);
    return <StatusDot key={v!.id} status={bad ?? "PASSED"} size="sm" className="s3-stamp" />;
  };

  let body: ReactNode = null;
  if (lang) {
    const rt = runtimeOf(s.runtimes, lang.runtimeId);
    const name = RUNTIME_SHORT[lang.runtimeId];
    const vl = v?.languages.find((x) => x.runtimeId === lang.runtimeId);
    const solved = hasSolution(lang);
    const marked = solved ? markedLines(lang.solutionCode!, lang.runtimeId) : null;
    const code = view === "solution" ? lang.solutionCode : lang.starterCode;
    const starterAuto = (fn || solved) && !lang.starterEdited;

    const failures = vl?.solution?.failures ?? [];
    const banner = failures.length ? (
      <p role="alert" className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-2 text-sm">
        <span className="inline-flex items-center gap-1.5 font-semibold text-bad-strong"><CircleX aria-hidden className="size-4 text-bad" />{t("editor.lab.solution.failedTests", { language: name, count: failures.length })}</span>
        {failures.map((f) => {
          const i = c.cases.findIndex((k) => k.id === f.caseId);
          return (
            <button key={f.caseId} type="button" onClick={() => onJumpCase(f.caseId)} className="inline-flex min-h-6 items-center gap-1 rounded-sm text-sm text-fg hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5">
              {f.status === "TIME_LIMIT" ? <Hourglass aria-hidden className="text-warn" /> : <CircleX aria-hidden className="text-bad" />}
              {t("editor.lab.common.testN", { n: i + 1 })} <span className="text-fg-subtle">({statusLabel(t, f.status).toLowerCase()})</span>
            </button>
          );
        })}
      </p>
    ) : vl?.solution?.compileOutput ? (
      <div role="alert" className="border-b border-line px-4 py-2 text-sm text-bad-strong">
        <p className="m-0 flex items-center gap-1.5 font-semibold"><CircleX aria-hidden className="size-4 text-bad" />{t("editor.lab.solution.noCompile", { language: name })}</p>
        <pre className="m-0 mt-1.5 max-h-32 overflow-auto whitespace-pre-wrap font-code text-xs text-fg-muted">{vl.solution.compileOutput}</pre>
      </div>
    ) : vl?.starter && !vl.starter.ok ? (
      <p role="alert" className="m-0 flex items-start gap-2 border-b border-line px-4 py-2 text-sm text-bad-strong">
        <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-bad" />
        <span><Trans t={t} i18nKey="editor.lab.solution.starterPasses" values={{ language: name, fix: t(fn ? "editor.lab.solution.starterFixFunction" : "editor.lab.solution.starterFixProgram") }} components={{ b: <b className="font-semibold" /> }} /></span>
      </p>
    ) : null;

    const tools = view === "solution" ? (
      fn ? (
        solved && c.signature && isIdent(c.signature.functionName) && !new RegExp(`\\b${c.signature.functionName}\\b`).test(lang.solutionCode!) ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warn-strong"><TriangleAlert aria-hidden className="size-3.5 text-warn" /><Trans t={t} i18nKey="editor.lab.solution.missingFunction" values={{ name: c.signature.functionName }} components={{ code: <code className="font-code" /> }} /></span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-fg-subtle"><Code aria-hidden className="size-3.5" /><Trans t={t} i18nKey="editor.lab.solution.wholeClass" components={{ code: <code className="font-code text-fg" /> }} /></span>
        )
      ) : solved ? (
        marked !== null ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-fg-subtle"><Check aria-hidden className="size-3.5 text-ok" />{t("editor.lab.solution.marked", { count: marked })}</span>
        ) : (
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-warn-strong"><TriangleAlert aria-hidden className="size-3.5 text-warn" />{t("editor.lab.solution.noMarkers")}</span>
            {s.locked ? null : (
              <Tip label={t("editor.lab.solution.insertTip", { begin: markerOf(lang.runtimeId).begin })}>
                <button type="button" onClick={() => editor.current?.setValue(withMarkers(editor.current.getValue(), lang.runtimeId))} className={btn("ghost", "sm")}><Plus aria-hidden />{t("editor.lab.solution.insert")}</button>
              </Tip>
            )}
          </span>
        )
      ) : null
    ) : (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle">
        {starterAuto ? (
          <>
            <span className="inline-flex items-center gap-1.5"><Wand aria-hidden className="size-3.5" />{t(fn ? "editor.lab.solution.autoFunction" : "editor.lab.solution.autoStarter")}</span>
            {s.locked ? null : <Tip label={t(fn ? "editor.lab.solution.editTipFunction" : "editor.lab.solution.editTipStarter")}><button type="button" onClick={() => setLang(lang.runtimeId, (l) => ({ ...l, starterEdited: true }))} className={btn("ghost", "sm")}><PencilLine aria-hidden />{t("editor.lab.common.manual")}</button></Tip>}
          </>
        ) : solved || fn ? (
          <>
            <span className="inline-flex items-center gap-1.5 font-medium text-fg-muted"><Lock aria-hidden className="size-3.5" />{t("editor.lab.common.manual")}</span>
            {s.locked ? null : <Tip label={t(fn ? "editor.lab.solution.backAutoTipFunction" : "editor.lab.solution.backAutoTipStarter")}><button type="button" onClick={() => setLang(lang.runtimeId, (l) => ({ ...l, starterEdited: false }))} className={btn("ghost", "sm")}><RotateCcw aria-hidden />{t("editor.lab.solution.backAuto")}</button></Tip>}
          </>
        ) : (
          <span>{t("editor.lab.solution.noSolutionView")}</span>
        )}
      </span>
    );

    const readOnly = s.locked || (view === "starter" && starterAuto);
    body = (
      <>
        {banner}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3">
          <Segmented label={t("editor.lab.solution.viewLabel")} value={view} onChange={onView} options={[{ value: "solution", label: t("editor.lab.solution.viewSolution"), icon: Code }, { value: "starter", label: t("editor.lab.solution.viewStarter"), icon: Eye }]} />
          <span className="min-w-0 flex-1">{tools}</span>
          {s.locked ? null : <IconButton label={t("editor.lab.solution.removeLanguage", { language: name })} icon={Trash} tone="bad" onClick={() => setRemoving(lang.runtimeId)} />}
        </div>
        <div className="p-4 pt-3">
          {code === null ? (
            <div className="grid h-80 place-content-center justify-items-center gap-2 rounded-md border border-dashed border-line-strong px-6 text-center">
              <FileCode aria-hidden className="size-8 text-line-strong" strokeWidth={1.5} />
              <b className="text-base font-semibold">{t("editor.lab.solution.emptyTitle", { language: name })}</b>
              <span className="max-w-md text-sm text-fg-muted">{t("editor.lab.solution.emptyBody", { language: name })}</span>
              {s.locked ? null : <button type="button" onClick={() => setLang(lang.runtimeId, (l) => ({ ...l, solutionCode: l.starterCode }))} className={btn("ghost", "md", "mt-2")}><PencilLine aria-hidden />{t(fn ? "editor.lab.solution.writeFromFunction" : "editor.lab.solution.writeFromStarter")}</button>}
            </div>
          ) : (
            // data-audit-skip: a long line makes the text area wider than its frame, and the focus check aims at its far-off centre
            <div data-audit-skip onFocus={(e) => keepInView(e.currentTarget)} className={cn("s3-code overflow-hidden rounded-md ring-1 ring-line transition-shadow duration-fast", readOnly && "bg-canvas")}>
              <CodeEditor
                key={`${lang.runtimeId}-${view}-${epoch}-${readOnly ? textKey(code) : "w"}`}
                ref={view === "solution" ? editor : undefined}
                defaultValue={code}
                language={codeLanguageOf(lang.runtimeId)}
                readOnly={readOnly}
                onChange={(text) => setLang(lang.runtimeId, (l) => (view === "solution" ? { ...l, solutionCode: text } : { ...l, starterCode: text, starterEdited: hasSolution(l) ? true : l.starterEdited }))}
                minHeight="20rem"
                label={t(view === "solution" ? "editor.lab.solution.editorSolution" : "editor.lab.solution.editorStarter", { language: rt.label })}
              />
            </div>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs tabular-nums text-fg-subtle">
            {code !== null ? (
              <>
                <span className="font-code">{c.mode === "PROGRAM" && rt.programFileName ? rt.programFileName : rt.fileName}</span>
                <span>{t("editor.lab.count.lines", { count: lineCount(code) })}</span>
                <span className={cn(overLimit(code) && "font-semibold text-bad-strong")}>{kb(code)} / 64 KB</span>
                <span>{rt.timeFactor !== 1 ? t("editor.lab.solution.limitFactor", { time: seconds(c.timeLimitMs * rt.timeFactor), factor: rt.timeFactor.toLocaleString(localeOf()) }) : t("editor.lab.solution.limit", { time: seconds(c.timeLimitMs * rt.timeFactor) })}</span>
              </>
            ) : null}
            {ref ? (
              <span className="ml-auto inline-flex items-center gap-2 text-sm text-fg-muted">
                <label htmlFor="s3-ref" className="whitespace-nowrap">{t("editor.lab.solution.reference")}</label>
                <Select
                  id="s3-ref"
                  className="w-36"
                  value={ref.runtimeId}
                  onChange={(id) => s.edit((d) => ({ ...d, referenceRuntimeId: id as LabRuntimeId }))}
                  options={c.languages.filter(hasSolution).map((l) => ({ value: l.runtimeId, label: RUNTIME_SHORT[l.runtimeId] }))}
                />
              </span>
            ) : null}
          </div>
        </div>
      </>
    );
  }

  return (
    <Card
      id="s3-solution"
      icon={FileCode}
      title={t("editor.lab.solution.title")}
      className={className}
      style={style}
      info={
        fn ? (
          <Trans t={t} i18nKey="editor.lab.solution.infoFunction" components={{ code: <code className="font-code" /> }} />
        ) : (
          <Trans t={t} i18nKey="editor.lab.solution.infoProgram" components={{ code: <code className="font-code" /> }} />
        )
      }
      note={t("editor.lab.solution.note", { done: c.languages.filter(hasSolution).length, total: c.languages.length })}
      actions={<ModeSwitch s={s} />}
    >
      {fn ? <SignatureEditor s={s} /> : null}
      <div role="tablist" aria-label={t("editor.lab.solution.tabs")} className="flex flex-wrap items-end gap-x-1 border-b border-line px-3">
        {c.languages.map((l) => {
          const on = l.runtimeId === lang?.runtimeId;
          return (
            <button
              key={l.runtimeId}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onTab(l.runtimeId)}
              className={cn(
                "relative inline-flex h-10 items-center gap-1.5 rounded-t-sm px-2.5 text-sm transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40",
                on ? "font-semibold text-fg after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand" : "text-fg-muted hover:text-fg",
              )}
            >
              {tabDot(l.runtimeId)}
              {RUNTIME_SHORT[l.runtimeId]}
              {!hasSolution(l) ? <span className="text-xs font-normal text-fg-subtle">{t("editor.lab.common.unchecked")}</span> : null}
            </button>
          );
        })}
        {s.locked || !unused.length ? null : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="mb-1 inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-sm font-semibold text-brand transition-colors duration-fast hover:bg-brand-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5"><Plus aria-hidden />{t("editor.lab.solution.addLanguage")}</button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="z-float">
              {unused.map((id) => <DropdownMenuItem key={id} onSelect={() => add(id)}>{runtimeOf(s.runtimes, id).label}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {body}
      {removing ? (
        <ConfirmDialog title={t("editor.lab.solution.confirmTitle", { language: RUNTIME_SHORT[removing] })} confirmLabel={t("editor.lab.solution.confirm", { language: RUNTIME_SHORT[removing] })} tone="badSolid" onConfirm={async () => { s.edit((d) => ({ ...d, languages: d.languages.filter((l) => l.runtimeId !== removing) })); onTab(c.languages.find((l) => l.runtimeId !== removing)?.runtimeId ?? removing); }} onClose={() => setRemoving(null)}>
          <p className="m-0">{t("editor.lab.solution.confirmBody", { language: RUNTIME_SHORT[removing] })}</p>
        </ConfirmDialog>
      ) : null}
    </Card>
  );
}
