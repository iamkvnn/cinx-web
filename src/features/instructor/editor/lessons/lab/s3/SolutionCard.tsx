import { useRef, useState, type ReactNode, type RefObject } from "react";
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
import { codeLanguageOf, hasSolution, isIdent, kb, keepInView, lineCount, markedLines, markerOf, overLimit, referenceOf, RUNTIME_SHORT, runtimeOf, seconds, statusLabel, templateOf, textKey, type CodeView } from "./model";
import { insertMarkers } from "@/shared/lib/lab-markers";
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

type Language = NonNullable<LabStudioSession["content"]>["languages"][number];
type Validation = NonNullable<LabStudioSession["validation"]> | null;
type SetLang = (id: LabRuntimeId, change: (l: Language) => Language) => void;

/** How the last check of one language went; a passed one stamps itself in. */
function TabDot({ s, id, validation }: { s: LabStudioSession; id: LabRuntimeId; validation: Validation }) {
  const { t } = useTranslation("studio");
  // the server refused the last save for this language: a red mark with a name
  if (s.fieldErrors.some((f) => f.runtimeId === id)) return <span role="img" aria-label={t("editor.lab.solution.serverError", { language: RUNTIME_SHORT[id] })} className="size-2 shrink-0 rounded-full bg-bad" />;
  if (s.checkState === "checking") return <StatusDot status="pending" size="sm" />;
  const l = validation?.languages.find((x) => x.runtimeId === id);
  if (!l) return null;
  if (!l.solution) return <StatusDot status="pending" size="sm" />;
  return <StatusDot key={validation!.id} status={worstStatus(l) ?? "PASSED"} size="sm" className="s3-stamp" />;
}

function worstStatus(l: NonNullable<Validation>["languages"][number]) {
  const failed = l.solution?.failures[0]?.status;
  if (failed) return failed;
  if (l.solution?.compileOutput) return "RUNTIME_ERROR";
  return l.starter && !l.starter.ok ? "WRONG_ANSWER" : null;
}

function LanguageTabs({ s, current, unused, validation, onTab, onAdd }: {
  s: LabStudioSession; current?: LabRuntimeId; unused: LabRuntimeId[]; validation: Validation;
  onTab: (id: LabRuntimeId) => void; onAdd: (id: LabRuntimeId) => void;
}) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  return (
    <div role="tablist" aria-label={t("editor.lab.solution.tabs")} className="flex flex-wrap items-end gap-x-1 border-b border-line px-3">
      {c.languages.map((l) => {
        const on = l.runtimeId === current;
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
            <TabDot s={s} id={l.runtimeId} validation={validation} />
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
            {unused.map((id) => <DropdownMenuItem key={id} onSelect={() => onAdd(id)}>{runtimeOf(s.runtimes, id).label}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

/** What the last check found wrong with this language: failed tests, a compile error, or a starter that passes. */
function CheckBanner({ s, lang, validation, onJumpCase }: { s: LabStudioSession; lang: Language; validation: Validation; onJumpCase: (caseId: string) => void }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const name = RUNTIME_SHORT[lang.runtimeId];
  const vl = validation?.languages.find((x) => x.runtimeId === lang.runtimeId);
  const failures = vl?.solution?.failures ?? [];
  if (failures.length) {
    return (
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
    );
  }
  if (vl?.solution?.compileOutput) {
    return (
      <div role="alert" className="border-b border-line px-4 py-2 text-sm text-bad-strong">
        <p className="m-0 flex items-center gap-1.5 font-semibold"><CircleX aria-hidden className="size-4 text-bad" />{t("editor.lab.solution.noCompile", { language: name })}</p>
        <pre className="m-0 mt-1.5 max-h-32 overflow-auto whitespace-pre-wrap font-code text-xs text-fg-muted">{vl.solution.compileOutput}</pre>
      </div>
    );
  }
  if (!vl?.starter || vl.starter.ok) return null;
  const fix = c.mode === "FUNCTION" ? "editor.lab.solution.starterFixFunction" : "editor.lab.solution.starterFixProgram";
  return (
      <p role="alert" className="m-0 flex items-start gap-2 border-b border-line px-4 py-2 text-sm text-bad-strong">
        <CircleX aria-hidden className="mt-0.5 size-4 shrink-0 text-bad" />
        <span><Trans t={t} i18nKey="editor.lab.solution.starterPasses" values={{ language: name, fix: t(fix) }} components={{ b: <b className="font-semibold" /> }} /></span>
      </p>
  );
}

const WARNING = "inline-flex items-center gap-1.5 text-xs font-medium text-warn-strong";

function missesFunction(c: NonNullable<LabStudioSession["content"]>, lang: Language) {
  const name = c.signature?.functionName;
  return hasSolution(lang) && !!name && isIdent(name) && !new RegExp(`\\b${name}\\b`).test(lang.solutionCode!);
}

/** The note beside the view switch while writing a function solution. */
function FunctionNote({ s, lang }: { s: LabStudioSession; lang: Language }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  if (missesFunction(c, lang)) {
    return <span className={WARNING}><TriangleAlert aria-hidden className="size-3.5 text-warn" /><Trans t={t} i18nKey="editor.lab.solution.missingFunction" values={{ name: c.signature!.functionName }} components={{ code: <code className="font-code" /> }} /></span>;
  }
  return <span className="inline-flex items-center gap-1.5 text-xs text-fg-subtle"><Code aria-hidden className="size-3.5" /><Trans t={t} i18nKey="editor.lab.solution.wholeClass" components={{ code: <code className="font-code text-fg" /> }} /></span>;
}

/** The note beside the view switch while writing a program solution: what the markers hide from learners. */
function MarkerNote({ s, lang, editor }: { s: LabStudioSession; lang: Language; editor: RefObject<CodeEditorHandle | null> }) {
  const { t } = useTranslation("studio");
  if (!hasSolution(lang)) return null;
  const marked = markedLines(lang.solutionCode!, lang.runtimeId);
  if (marked === 0) return <span className={WARNING}><TriangleAlert aria-hidden className="size-3.5 text-warn" />{t("editor.lab.solution.markedNone")}</span>;
  if (marked !== null) return <span className="inline-flex items-center gap-1.5 text-xs text-fg-subtle"><Check aria-hidden className="size-3.5 text-ok" />{t("editor.lab.solution.marked", { count: marked })}</span>;
  const insert = () => editor.current?.setValue(insertMarkers(editor.current.getValue(), markerOf(lang.runtimeId), editor.current.lineRange()));
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      <span className="inline-flex items-center gap-1.5 font-medium text-warn-strong"><TriangleAlert aria-hidden className="size-3.5 text-warn" />{t("editor.lab.solution.noMarkers")}</span>
      {s.locked ? null : (
        <Tip label={t("editor.lab.solution.insertTip", { begin: markerOf(lang.runtimeId).begin })}>
          <button type="button" onClick={insert} className={btn("ghost", "sm")}><Plus aria-hidden />{t("editor.lab.solution.insert")}</button>
        </Tip>
      )}
    </span>
  );
}

const STARTER_COPY = {
  function: { auto: "editor.lab.solution.autoFunction", edit: "editor.lab.solution.editTipFunction", back: "editor.lab.solution.backAutoTipFunction" },
  program: { auto: "editor.lab.solution.autoStarter", edit: "editor.lab.solution.editTipStarter", back: "editor.lab.solution.backAutoTipStarter" },
} as const;

/** Whether learners' code follows the solution or has been taken over by hand. */
function StarterNote({ s, lang, auto, setLang }: { s: LabStudioSession; lang: Language; auto: boolean; setLang: SetLang }) {
  const { t } = useTranslation("studio");
  const fn = s.content!.mode === "FUNCTION";
  const copy = STARTER_COPY[fn ? "function" : "program"];
  const own = (starterEdited: boolean) => setLang(lang.runtimeId, (l) => ({ ...l, starterEdited }));
  if (auto) {
    return (
      <>
        <span className="inline-flex items-center gap-1.5"><Wand aria-hidden className="size-3.5" />{t(copy.auto)}</span>
        {s.locked ? null : <Tip label={t(copy.edit)}><button type="button" onClick={() => own(true)} className={btn("ghost", "sm")}><PencilLine aria-hidden />{t("editor.lab.common.manual")}</button></Tip>}
      </>
    );
  }
  if (!hasSolution(lang) && !fn) return <span>{t("editor.lab.solution.noSolutionView")}</span>;
  return (
    <>
      <span className="inline-flex items-center gap-1.5 font-medium text-fg-muted"><Lock aria-hidden className="size-3.5" />{t("editor.lab.common.manual")}</span>
      {s.locked ? null : <Tip label={t(copy.back)}><button type="button" onClick={() => own(false)} className={btn("ghost", "sm")}><RotateCcw aria-hidden />{t("editor.lab.solution.backAuto")}</button></Tip>}
    </>
  );
}

/** The text of the view: the author's own, else the template while it still follows the signature. */
function shownCode(c: NonNullable<LabStudioSession["content"]>, lang: Language, view: CodeView, template: string | null) {
  if (view === "solution") return lang.solutionCode ?? template;
  return c.mode === "FUNCTION" && !lang.starterEdited ? template : lang.starterCode;
}

interface BodyProps {
  s: LabStudioSession; lang: Language; view: CodeView; validation: Validation; editor: RefObject<CodeEditorHandle | null>;
  setLang: SetLang; onView: (v: CodeView) => void; onJumpCase: (caseId: string) => void; onRemove: () => void;
}

/** One language: what the check found, the view switch, the editor and its facts. */
function SolutionBody({ s, lang, view, validation, editor, setLang, onView, onJumpCase, onRemove }: BodyProps) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const fn = c.mode === "FUNCTION";
  const name = RUNTIME_SHORT[lang.runtimeId];
  // until the author types, the solution is the template and follows the signature; it is not saved as a solution
  const template = templateOf(c, runtimeOf(s.runtimes, lang.runtimeId));
  const code = shownCode(c, lang, view, template);
  const starterAuto = (fn || hasSolution(lang)) && !lang.starterEdited;
  const readOnly = s.locked || (view === "starter" && starterAuto);
  return (
    <>
      <CheckBanner s={s} lang={lang} validation={validation} onJumpCase={onJumpCase} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3">
        <Segmented label={t("editor.lab.solution.viewLabel")} value={view} onChange={onView} options={[{ value: "solution", label: t("editor.lab.solution.viewSolution"), icon: Code }, { value: "starter", label: t("editor.lab.solution.viewStarter"), icon: Eye }]} />
        <span className="min-w-0 flex-1">
          {view === "starter" ? (
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle"><StarterNote s={s} lang={lang} auto={starterAuto} setLang={setLang} /></span>
          ) : fn ? <FunctionNote s={s} lang={lang} /> : <MarkerNote s={s} lang={lang} editor={editor} />}
        </span>
        {s.locked ? null : <IconButton label={t("editor.lab.solution.removeLanguage", { language: name })} icon={Trash} tone="bad" onClick={onRemove} />}
      </div>
      <div className="p-4 pt-3">
        {code === null ? <NoStarter /> : <CodeBox s={s} lang={lang} view={view} code={code} template={template} readOnly={readOnly} editor={editor} setLang={setLang} />}
        <CodeFacts s={s} lang={lang} code={code} />
      </div>
    </>
  );
}

function NoStarter() {
  const { t } = useTranslation("studio");
  return (
            <div className="grid h-80 place-content-center justify-items-center gap-2 rounded-md border border-dashed border-line-strong px-6 text-center">
              <FileCode aria-hidden className="size-8 text-line-strong" strokeWidth={1.5} />
              <span className="max-w-md text-sm text-fg-muted">{t("editor.lab.solution.noSolutionView")}</span>
            </div>
  );
}

function CodeBox({ s, lang, view, code, template, readOnly, editor, setLang }: Pick<BodyProps, "s" | "lang" | "view" | "editor" | "setLang"> & { code: string; template: string | null; readOnly: boolean }) {
  const { t } = useTranslation("studio");
  const rt = runtimeOf(s.runtimes, lang.runtimeId);
  // a read-only or untouched text is replaced from outside, so the editor starts over when it changes
  const version = readOnly ? textKey(code) : view === "solution" ? textKey(template ?? "") : "w";
  const change = (text: string) => setLang(lang.runtimeId, (l) => (view === "solution" ? { ...l, solutionCode: text } : { ...l, starterCode: text, starterEdited: hasSolution(l) ? true : l.starterEdited }));
  return (
    // data-audit-skip: a long line makes the text area wider than its frame, and the focus check aims at its far-off centre
    <div data-audit-skip onFocus={(e) => keepInView(e.currentTarget)} className={cn("s3-code overflow-hidden rounded-md ring-1 ring-line transition-shadow duration-fast", readOnly && "bg-canvas")}>
      <CodeEditor
        key={`${lang.runtimeId}-${view}-${version}`}
        ref={view === "solution" ? editor : undefined}
        defaultValue={code}
        language={codeLanguageOf(lang.runtimeId)}
        readOnly={readOnly}
        onChange={change}
        minHeight="20rem"
        label={t(view === "solution" ? "editor.lab.solution.editorSolution" : "editor.lab.solution.editorStarter", { language: rt.label })}
      />
    </div>
  );
}

/** Under the editor: the file, its size, the time limit, and which solution is the reference. */
function CodeFacts({ s, lang, code }: { s: LabStudioSession; lang: Language; code: string | null }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const rt = runtimeOf(s.runtimes, lang.runtimeId);
  const ref = referenceOf(c);
  return (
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
  );
}

interface SolutionCardProps {
  s: LabStudioSession;
  active: LabRuntimeId | null;
  view: CodeView;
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
export function SolutionCard({ s, active, view, onTab, onView, onJumpCase, className, style }: SolutionCardProps) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const editor = useRef<CodeEditorHandle>(null);
  const [removing, setRemoving] = useState<LabRuntimeId | null>(null);
  const lang = c.languages.find((l) => l.runtimeId === active) ?? c.languages[0];
  const unused = ALL.filter((id) => !c.languages.some((l) => l.runtimeId === id));
  const v = s.validation && (s.checkState === "passed" || s.checkState === "failed") ? s.validation : null;
  const fn = c.mode === "FUNCTION";

  const setLang = (id: LabRuntimeId, fn: (l: (typeof c.languages)[number]) => (typeof c.languages)[number]) =>
    s.edit((d) => ({ ...d, languages: d.languages.map((l) => (l.runtimeId === id ? fn(l) : l)) }));
  const add = (id: LabRuntimeId) => {
    s.edit((d) => ({ ...d, languages: [...d.languages, { runtimeId: id, starterCode: "", solutionCode: null }] }));
    onTab(id);
    onView("solution");
  };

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
      <LanguageTabs s={s} current={lang?.runtimeId} unused={unused} validation={v} onTab={onTab} onAdd={add} />
      {lang ? <SolutionBody s={s} lang={lang} view={view} validation={v} editor={editor} setLang={setLang} onView={onView} onJumpCase={onJumpCase} onRemove={() => setRemoving(lang.runtimeId)} /> : null}
      {removing ? (
        <ConfirmDialog title={t("editor.lab.solution.confirmTitle", { language: RUNTIME_SHORT[removing] })} confirmLabel={t("editor.lab.solution.confirm", { language: RUNTIME_SHORT[removing] })} tone="badSolid" onConfirm={async () => { s.edit((d) => ({ ...d, languages: d.languages.filter((l) => l.runtimeId !== removing) })); onTab(c.languages.find((l) => l.runtimeId !== removing)?.runtimeId ?? removing); }} onClose={() => setRemoving(null)}>
          <p className="m-0">{t("editor.lab.solution.confirmBody", { language: RUNTIME_SHORT[removing] })}</p>
        </ConfirmDialog>
      ) : null}
    </Card>
  );
}
