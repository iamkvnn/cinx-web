import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ChevronRight, CircleAlert, ClipboardPaste, Eye, EyeOff, FlaskConical, Lock, Plus, Trash, Wand } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { StatusDot } from "@/features/player/components/lab/a/marks";
import { argsOf, checkInput, exampleOf, parseValue, splitPasted } from "@/shared/lib/lab-values";
import type { LabDraftCase } from "@/shared/types/lab";
import { btn } from "../../../../ui/classes";
import { StudioDialog } from "../../../../ui/StudioDialog";
import { useEditor } from "../../../editor-context";
import { inputClass } from "../../../ui/field-classes";
import { Kbd } from "../../../ui/Kbd";
import { IconButton, InfoTip, Tip } from "../../../ui/Tip";
import type { LabStudioSession } from "../use-lab-studio";
import { CaseEditor, FormatTip } from "./CaseEditor";
import { caseIssues, casesSummary, exampleCase, lineIssue, MAX_CASES, newCase, reducedMotion, referenceOf, RUNTIME_SHORT, statusLabel, tokenMs, verdictOf } from "./model";
import { Card } from "./SolutionCard";

interface CasesCardProps {
  s: LabStudioSession;
  savedInput: (id: string) => string | undefined;
  fill: { tick: number; ids: string[] };
  expanded: string | null;
  onExpand: (id: string | null) => void;
  onAdd: () => void;
  className?: string;
  style?: React.CSSProperties;
}

/** Lines of a program-mode value on one line. */
const flat = (text: string) => text.split("\n").filter((l) => l.trim()).join(" · ");

/**
 * The test cases as a dense list, one line each: the input by parameter (`codes = […] · k = 2`), the expected value,
 * weight. A row opens its editor under it. Expected values fill themselves from the reference solution on every save.
 */
export function CasesCard({ s, savedInput, fill, expanded, onExpand, onAdd, className, style }: CasesCardProps) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const { toasts } = useEditor();
  const list = useRef<HTMLUListElement>(null);
  const [pasting, setPasting] = useState(false);
  const sig = c.mode === "FUNCTION" ? c.signature : null;
  const ref = referenceOf(c);
  const visible = c.cases.filter((k) => k.visible).length;
  const weight = c.cases.reduce((n, k) => n + k.weight, 0);
  const full = c.cases.length >= MAX_CASES;

  // the outputs the last save filled play in top to bottom, a quick cascade
  useEffect(() => {
    if (!fill.ids.length || reducedMotion()) return;
    const order = c.cases.map((k) => k.id).filter((id) => fill.ids.includes(id));
    order.forEach((id, i) => {
      list.current?.querySelector(`[data-exp="${id}"]`)?.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: tokenMs("slow"), delay: i * 45, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- plays once per save
  }, [fill.tick]);

  const setCase = (id: string, patch: Partial<LabDraftCase>) => s.edit((d) => ({ ...d, cases: d.cases.map((k) => (k.id === id ? { ...k, ...patch } : k)) }));
  const remove = (id: string) => {
    const at = c.cases.findIndex((k) => k.id === id);
    const gone = c.cases[at];
    if (expanded === id) onExpand(null);
    s.edit((d) => ({ ...d, cases: d.cases.filter((k) => k.id !== id) }));
    toasts.push({ text: t("editor.lab.cases.removed", { n: at + 1 }), tone: "info", action: { label: t("editor.lab.common.undo"), onClick: () => s.edit((d) => ({ ...d, cases: [...d.cases.slice(0, at), gone, ...d.cases.slice(at)] })) } });
  };

  const inputOf = (k: LabDraftCase): ReactNode => {
    if (!k.input.trim()) return <span className="font-sans text-fg-subtle">{t("editor.lab.cases.noInput")}</span>;
    if (!sig) return flat(k.input);
    const lines = argsOf(k.input);
    return sig.params.map((p, i) => (
      <span key={i}>
        {i ? <span className="font-sans text-fg-subtle"> · </span> : null}
        <span className="text-fg-subtle">{p.name} = </span>
        <span className={lines[i] === undefined ? "text-bad-strong" : "text-fg"}>{lines[i] ?? "?"}</span>
      </span>
    ));
  };
  const fullText = (k: LabDraftCase) => {
    const input = sig ? sig.params.map((p, i) => `${p.name} = ${argsOf(k.input)[i] ?? "?"}`).join("\n") : k.input;
    return `${k.name ? `${k.name}\n\n` : ""}${input}\n→ ${k.expected || t("editor.lab.cases.noExpected")}`;
  };

  return (
    <Card
      id="s3-cases"
      icon={FlaskConical}
      title={t("editor.lab.cases.title")}
      className={className}
      style={style}
      info={ref ? t("editor.lab.cases.info", { language: RUNTIME_SHORT[ref.runtimeId] }) : t("editor.lab.cases.infoNoRef")}
      note={c.cases.length ? t("editor.lab.cases.note", { summary: casesSummary(t, c.cases.length, visible), weight }) : t("editor.lab.cases.noteEmpty")}
      actions={
        s.locked ? null : (
          <>
            <Tip label={t("editor.lab.cases.pasteTip")}>
              <button type="button" onClick={() => setPasting(true)} disabled={full} className={btn("ghost", "sm")}><ClipboardPaste aria-hidden /><span className="max-sm:sr-only">{t("editor.lab.cases.paste")}</span></button>
            </Tip>
            <Tip label={full ? t("editor.lab.cases.addFull", { max: MAX_CASES }) : t("editor.lab.cases.add")} keys={full ? undefined : "N"}>
              <button type="button" onClick={onAdd} aria-disabled={full || undefined} className={btn("ghost", "sm", full ? "cursor-not-allowed opacity-55" : undefined)}><Plus aria-hidden />{t("editor.lab.cases.add")}</button>
            </Tip>
          </>
        )
      }
    >
      {c.cases.length ? (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-160">
            <div aria-hidden className="s3-row h-8 px-2 text-xs font-semibold text-fg-subtle">
              <span />
              <span className="col-span-1">{t("editor.lab.cases.colTest")}</span>
              <span className="truncate">{t("editor.lab.cases.colInput")}{sig ? <span className="font-code font-normal"> · {sig.params.map((p) => p.name).join(", ")}</span> : null}</span>
              <span className="truncate">{t("editor.lab.cases.colExpected")}{sig ? <span className="font-code font-normal"> · {sig.returnType}</span> : null}</span>
              <span>{t("editor.lab.cases.colWeight")}</span>
              <span />
            </div>
            <ul ref={list} className="m-0 list-none p-0">
              {c.cases.map((k, i) => {
                const verdict = verdictOf(s, k.id);
                const local = caseIssues(c, k, t);
                const problems = [...local, ...s.fieldErrors.filter((f) => f.caseId === k.id).map((f) => f.message)];
                const serverOnly = !local.length;
                const waiting = !k.expectedLocked && Boolean(ref) && savedInput(k.id) !== k.input;
                const open = expanded === k.id;
                return (
                  <li key={k.id} data-case={k.id} className="border-t border-line">
                    <div className={cn("s3-row min-h-10 px-2 transition-colors duration-fast", !open && "hover:bg-canvas/60")}>
                      <IconButton
                        label={t(k.visible ? "editor.lab.cases.visibleTip" : "editor.lab.cases.hiddenTip")}
                        icon={k.visible ? Eye : EyeOff}
                        tone="brand"
                        aria-pressed={k.visible}
                        disabled={s.locked}
                        onClick={() => setCase(k.id, { visible: !k.visible })}
                        className={k.visible ? "text-brand" : "text-fg-subtle"}
                      />
                      <Tip label={<span className="block max-w-96 whitespace-pre-wrap font-code">{fullText(k)}{problems.length ? `\n\n${problems.join("\n")}` : ""}</span>}>
                        <button type="button" aria-expanded={open} onClick={() => onExpand(open ? null : k.id)} className="s3-sum min-h-10 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40">
                          <span data-case-label className="flex items-center gap-1.5">
                            {verdict ? (
                              <StatusDot key={`${s.validation?.id}-${verdict.status}`} status={verdict.status} size="sm" className={verdict.status === "pending" ? undefined : "s3-stamp"} style={{ "--d": `${i * 35}ms` } as React.CSSProperties} />
                            ) : <span aria-hidden className="size-4 shrink-0" />}
                            <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{t("editor.lab.common.testN", { n: i + 1 })}</span>
                            <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 text-fg-subtle transition-transform duration-fast", open && "rotate-90")} />
                          </span>
                          <span className={cn("flex min-w-0 items-center gap-1.5 font-code text-xs", problems.length && "text-bad-strong")}>
                            {problems.length ? <CircleAlert aria-label={t(serverOnly ? "editor.lab.cases.serverRefused" : "editor.lab.cases.typeMismatch")} className="size-3.5 shrink-0 text-bad" /> : null}
                            <span className="min-w-0 truncate">{inputOf(k)}</span>
                          </span>
                          <span data-exp={k.id} className={cn("flex min-w-0 items-center gap-1.5 font-code text-xs", waiting && "opacity-45")}>
                            {k.expectedLocked ? <Lock aria-label={t("editor.lab.common.manual")} className="size-3 shrink-0 text-fg-muted" /> : k.expected && ref ? <Wand aria-label={t("editor.lab.cases.auto")} className="size-3 shrink-0 text-fg-subtle" /> : null}
                            <span className={cn("min-w-0 truncate", k.expectedLocked ? "text-fg" : "text-fg-muted")}>{k.expected ? (sig ? k.expected : flat(k.expected)) : <span className="font-sans text-fg-subtle">{waiting || ref ? t("editor.lab.cases.fillOnSave") : "—"}</span>}</span>
                          </span>
                        </button>
                      </Tip>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        aria-label={t("editor.lab.cases.weightLabel", { n: i + 1 })}
                        value={k.weight}
                        readOnly={s.locked}
                        onChange={(e) => setCase(k.id, { weight: Math.max(1, Math.min(10, Math.round(Number(e.target.value)) || 1)) })}
                        className={cn("h-8 w-14 rounded-ctl border-0 bg-transparent px-2 text-center text-xs tabular-nums ring-1 ring-inset ring-transparent transition-shadow duration-fast hover:ring-line-strong focus:ring-2 focus:ring-brand/60", k.weight === 1 ? "text-fg-subtle" : "font-semibold text-fg")}
                      />
                      {s.locked ? <span /> : <IconButton label={t("editor.lab.cases.remove", { n: i + 1 })} icon={Trash} tone="bad" onClick={() => remove(k.id)} />}
                    </div>
                    {open ? <CaseEditor s={s} kase={k} index={i} waiting={waiting} /> : null}
                    {verdict && verdict.status !== "PASSED" && verdict.status !== "pending" && !open ? (
                      <p className="m-0 -mt-1 pb-2 pl-12 text-xs text-bad-strong">{t("editor.lab.cases.verdict", { who: verdict.who, status: statusLabel(t, verdict.status).toLowerCase() })}</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : (
        <div className="mx-4 mb-4 grid justify-items-center gap-1.5 rounded-md border border-dashed border-line-strong px-6 py-8 text-center">
          <b className="text-base font-semibold">{t("editor.lab.cases.emptyTitle")}</b>
          <span className="max-w-md text-sm text-fg-muted">{t(sig ? "editor.lab.cases.emptyFunction" : "editor.lab.cases.emptyProgram")}</span>
          {s.locked ? null : (
            <span className="mt-2 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={onAdd} className={btn("primary")}><Plus aria-hidden />{t("editor.lab.cases.add")}<Kbd className="border-0 bg-transparent text-white/80 shadow-none ring-1 ring-inset ring-white/40">N</Kbd></button>
              <button type="button" onClick={() => setPasting(true)} className={btn("ghost")}><ClipboardPaste aria-hidden />{t("editor.lab.cases.paste")}</button>
            </span>
          )}
        </div>
      )}
      {pasting ? <PasteDialog s={s} onClose={() => setPasting(false)} onAdd={(items) => s.edit((d) => ({ ...d, cases: [...d.cases, ...items.map((p, i) => newCase(d.cases.length + i, p.input, p.expected || null))] }))} /> : null}
    </Card>
  );
}

/** Many test cases at once as text: blocks separated by `---`; in function mode every line is checked against its parameter. */
function PasteDialog({ s, onClose, onAdd }: { s: LabStudioSession; onClose: () => void; onAdd: (items: { input: string; expected: string }[]) => void }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const sig = c.mode === "FUNCTION" ? c.signature : null;
  const [text, setText] = useState("");
  const items = splitPasted(text);
  const room = MAX_CASES - c.cases.length;
  const errors = sig
    ? items.flatMap((it, n) => [
        ...checkInput(it.input, sig.params).map((x) => t("editor.lab.cases.pasteLine", { n: n + 1, message: lineIssue(x, t) })),
        ...(it.expected ? (() => { const r = parseValue(it.expected, sig.returnType); return r.ok ? [] : [t("editor.lab.cases.pasteLine", { n: n + 1, message: t("editor.lab.cases.expectedError", { error: r.error }) })]; })() : []),
      ])
    : [];
  const withExpected = items.filter((p) => p.expected).length;
  const over = items.length > room;
  const example = sig ? `${exampleCase(sig)}\n---\n${sig.params.map((p) => p.type === "int" ? "1" : exampleOf(p.type)).join("\n")}` : "6 2\nB2\nB1\nB2\n===\nB2 2\nB1 1\n---\n1 1\nZ99";
  return (
    <StudioDialog
      title={t("editor.lab.cases.pasteTitle")}
      closeLabel={t("editor.lab.common.close")}
      onClose={onClose}
      className="w-160"
      footer={
        <>
          <span className="mr-auto self-center text-sm text-fg-muted" role="status">
            {!items.length ? t("editor.lab.cases.pasteNone")
              : errors.length ? <span className="font-medium text-bad-strong">{t("editor.lab.cases.pasteFix", { count: errors.length })}</span>
              : over ? <span className="font-medium text-bad-strong">{t("editor.lab.cases.pasteOver", { room, max: MAX_CASES })}</span>
              : <Trans t={t} i18nKey={withExpected ? "editor.lab.cases.pasteGotExpected" : "editor.lab.cases.pasteGot"} count={items.length} values={{ withExpected }} components={{ b: <b className="font-semibold text-fg" /> }} />}
          </span>
          <button type="button" onClick={onClose} className={btn("ghost")}>{t("editor.lab.common.cancel")}</button>
          <button type="button" disabled={!items.length || over || errors.length > 0} onClick={() => { onAdd(items); onClose(); }} className={btn("primary")}><Plus aria-hidden />{items.length ? t("editor.lab.cases.pasteAdd", { count: items.length }) : t("editor.lab.cases.add")}</button>
        </>
      }
    >
      <div className="grid gap-3 px-5 py-4">
        <p className="s3-noliga m-0 flex items-start gap-1 text-sm leading-relaxed text-fg-muted">
          <span>
            {sig ? <Trans t={t} i18nKey="editor.lab.cases.pasteIntroFunction" values={{ params: sig.params.map((p) => `${p.name}: ${p.type}`).join(", ") }} components={{ code: <code className="font-code text-fg" /> }} /> : t("editor.lab.cases.pasteIntroProgram")}{" "}
            <Trans t={t} i18nKey="editor.lab.cases.pasteRule" components={{ code: <code className="font-code text-fg" /> }} />
          </span>
          {sig ? <FormatTip s={s} /> : <InfoTip label={t("editor.lab.cases.pasteHowLabel")} text={t("editor.lab.cases.pasteHow")} />}
        </p>
        <textarea
          aria-label={t("editor.lab.cases.pasteField")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={example}
          spellCheck={false}
          aria-invalid={errors.length > 0 || undefined}
          className={inputClass(errors.length > 0, "s3-noliga block h-64 w-full resize-none py-2.5 font-code text-xs leading-5 scrollbar-thin")}
        />
        {errors.length ? (
          <ul role="alert" className="m-0 grid max-h-28 list-none gap-0.5 overflow-y-auto p-0 text-xs font-medium text-bad-strong scrollbar-thin">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        ) : null}
      </div>
    </StudioDialog>
  );
}
