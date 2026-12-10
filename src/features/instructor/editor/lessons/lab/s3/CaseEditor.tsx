import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ListTree, Lock, RotateCcw, TextCursorInput, Wand } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { checkInput, parseValue } from "@/shared/lib/lab-values";
import type { LabDraftCase } from "@/shared/types/lab";
import { inputClass } from "../../../ui/field-classes";
import { InfoTip, Tip } from "../../../ui/Tip";
import type { LabStudioSession } from "../use-lab-studio";
import { exampleCase, lineIssue, referenceOf, RUNTIME_SHORT, statusLabel, valuesOf } from "./model";
import { Segmented } from "./SolutionCard";

const mono = (bad: boolean, extra?: string) => inputClass(bad, cn("s3-noliga block w-full resize-none py-1.5 font-code text-xs leading-5 field-sizing-content scrollbar-thin", extra));

/** The format of a function-mode test as text, with an example built from this signature's types. */
export function FormatTip({ s }: { s: LabStudioSession }) {
  const { t } = useTranslation("studio");
  const sig = s.content?.signature;
  if (!sig) return null;
  return (
    <InfoTip
      label={t("editor.lab.caseEditor.formatLabel")}
      text={
        <span className="s3-noliga">
          <Trans t={t} i18nKey="editor.lab.caseEditor.format" values={{ params: sig.params.map((p) => `${p.name}: ${p.type}`).join(", ") }} components={{ code: <code className="font-code" /> }} />
          <pre className="m-0 mt-1.5 whitespace-pre-wrap font-code text-xs">{exampleCase(sig)}</pre>
        </span>
      }
    />
  );
}

interface CaseEditorProps {
  s: LabStudioSession;
  kase: LabDraftCase;
  index: number;
  waiting: boolean;
}

/**
 * One test case opened under its row. Function mode: a field per parameter, checked against its type as the author
 * types, or the same values as text (one per line). Program mode: stdin and stdout as text.
 */
export function CaseEditor({ s, kase: k, index, waiting }: CaseEditorProps) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const sig = c.mode === "FUNCTION" ? c.signature : null;
  const ref = referenceOf(c);
  const [asText, setAsText] = useState(false);
  const [touched, setTouched] = useState<Set<number>>(() => new Set());
  const set = (patch: Partial<LabDraftCase>) => s.edit((d) => ({ ...d, cases: d.cases.map((x) => (x.id === k.id ? { ...x, ...patch } : x)) }));
  const n = index + 1;

  const values = sig ? valuesOf(k.input, sig.params) : [];
  const setValue = (i: number, text: string) => set({ input: values.map((v, j) => (j === i ? text.replaceAll("\n", " ") : v)).join("\n") });
  const textIssues = sig ? checkInput(k.input, sig.params).map((i) => lineIssue(i, t)) : [];
  // what the server refused in the last save, under the field it names
  const refused = s.fieldErrors.filter((f) => f.caseId === k.id);
  const refusedExpected = refused.filter((f) => /expected/i.test(f.field)).map((f) => f.message);
  const refusedInput = refused.filter((f) => !/expected/i.test(f.field)).map((f) => f.message);
  const inputProblems = [...textIssues, ...refusedInput];
  const expectedCheck = sig && k.expectedLocked && k.expected.trim() ? parseValue(k.expected, sig.returnType) : null;
  const failures = (s.checkState === "failed" ? s.validation?.languages ?? [] : []).flatMap((l) => (l.solution?.failures ?? []).filter((f) => f.caseId === k.id).map((f) => ({ ...f, rt: l.runtimeId })));

  return (
    <div className="mx-2 mb-2 rounded-md border border-line px-3 py-2.5">
      {sig || k.name ? <div className="mb-2 flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        {sig ? <Segmented label={t("editor.lab.caseEditor.entryLabel", { n })} value={asText ? "text" : "fields"} onChange={(v) => setAsText(v === "text")} options={[{ value: "fields", label: t("editor.lab.caseEditor.byParam"), icon: ListTree }, { value: "text", label: t("editor.lab.caseEditor.asText"), icon: TextCursorInput }]} /> : null}
        {sig ? <FormatTip s={s} /> : null}
        {k.name ? <span className="min-w-0 truncate text-xs text-fg-subtle">{k.name}</span> : null}
      </div> : null}

      <div className="s3-edit">
        <div className="grid content-start gap-2.5">
          {sig && !asText ? (
            sig.params.map((p, i) => {
              const v = values[i];
              const r = parseValue(v, p.type);
              const show = !r.ok && (v.trim() !== "" || touched.has(i));
              const id = `s3-arg-${k.id}-${i}`;
              return (
                <div key={i} className="grid gap-1">
                  <label htmlFor={id} className="flex items-baseline gap-1.5 text-xs"><span className="font-code font-semibold text-fg">{p.name}</span><span className="font-code text-fg-subtle">· {p.type}</span></label>
                  <textarea
                    id={id}
                    data-input={i === 0 ? k.id : undefined}
                    rows={1}
                    value={v}
                    readOnly={s.locked}
                    spellCheck={false}
                    onBlur={() => setTouched((t) => new Set(t).add(i))}
                    onChange={(e) => setValue(i, e.target.value)}
                    aria-invalid={show || undefined}
                    aria-describedby={show ? `${id}-e` : undefined}
                    className={mono(show, "max-h-28")}
                  />
                  {show && !r.ok ? <p id={`${id}-e`} className="m-0 text-xs font-medium text-bad-strong">{r.error}</p> : null}
                </div>
              );
            })
          ) : (
            <div className="grid gap-1">
              <label htmlFor={`s3-in-${k.id}`} className="text-xs font-semibold">{t("editor.lab.caseEditor.input")} {sig ? <span className="font-normal text-fg-subtle">· {t("editor.lab.caseEditor.inputFunction")}</span> : <span className="font-normal text-fg-subtle">· {t("editor.lab.caseEditor.stdin")}</span>}</label>
              <textarea
                id={`s3-in-${k.id}`}
                data-input={sig ? undefined : k.id}
                rows={Math.max(3, (sig?.params.length ?? 0) + 1)}
                value={k.input}
                readOnly={s.locked}
                spellCheck={false}
                onChange={(e) => set({ input: e.target.value })}
                aria-invalid={inputProblems.length > 0 || undefined}
                className={mono(inputProblems.length > 0, "max-h-60")}
              />
              {inputProblems.length ? <ul className="m-0 grid list-none gap-0.5 p-0 text-xs font-medium text-bad-strong">{inputProblems.map((m) => <li key={m}>{m}</li>)}</ul> : null}
            </div>
          )}
          {sig && !asText && refusedInput.length ? <ul className="m-0 grid list-none gap-0.5 p-0 text-xs font-medium text-bad-strong">{refusedInput.map((m) => <li key={m}>{m}</li>)}</ul> : null}
          {failures.length ? (
            <ul className="m-0 grid list-none gap-0.5 p-0 text-xs text-bad-strong">
              {failures.map((f) => (
                <li key={f.rt}>
                  {t("editor.lab.caseEditor.failure", { language: RUNTIME_SHORT[f.rt], status: statusLabel(t, f.status).toLowerCase() })}
                  {f.stdout ? <> · {t("editor.lab.caseEditor.returned")} <code className="whitespace-pre-wrap font-code text-fg">{f.stdout.replaceAll("\n", " · ")}</code></> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="grid content-start gap-1">
          <label htmlFor={`s3-exp-${k.id}`} className="flex items-baseline gap-1.5 text-xs font-semibold">{t("editor.lab.caseEditor.expected")}{sig ? <span className="font-code font-normal text-fg-subtle">· {sig.returnType}</span> : <span className="font-normal text-fg-subtle">· {t("editor.lab.caseEditor.stdout")}</span>}</label>
          <textarea
            id={`s3-exp-${k.id}`}
            rows={sig ? 1 : 3}
            value={k.expected}
            readOnly={s.locked}
            spellCheck={false}
            onChange={(e) => set({ expected: e.target.value, expectedLocked: true })}
            placeholder={t(ref ? "editor.lab.caseEditor.placeholder" : "editor.lab.caseEditor.placeholderNoRef")}
            aria-invalid={Boolean(expectedCheck && !expectedCheck.ok) || refusedExpected.length > 0 || undefined}
            className={mono(Boolean(expectedCheck && !expectedCheck.ok) || refusedExpected.length > 0, cn("max-h-40", !k.expectedLocked && "bg-canvas text-fg-muted ring-line", waiting && "opacity-45"))}
          />
          {expectedCheck && !expectedCheck.ok ? <p className="m-0 text-xs font-medium text-bad-strong">{expectedCheck.error}</p> : null}
          {refusedExpected.map((m) => <p key={m} className="m-0 text-xs font-medium text-bad-strong">{m}</p>)}
          <span className="flex min-h-5 items-center gap-1.5 text-xs text-fg-subtle [&_svg]:size-3">
            {k.expectedLocked ? (
              <>
                <Lock aria-hidden />{t("editor.lab.common.manual")}
                {s.locked || !ref ? null : (
                  <Tip label={t("editor.lab.caseEditor.resetTip", { language: RUNTIME_SHORT[ref.runtimeId] })}>
                    <button type="button" onClick={() => set({ expectedLocked: false })} className="inline-flex min-h-6 items-center gap-1 rounded-sm font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"><RotateCcw aria-hidden />{t("editor.lab.caseEditor.reset")}</button>
                  </Tip>
                )}
              </>
            ) : waiting ? t("editor.lab.caseEditor.refill") : k.expected && ref ? <><Wand aria-hidden />{t("editor.lab.caseEditor.autoFrom", { language: RUNTIME_SHORT[ref.runtimeId] })}</> : null}
          </span>
        </div>
      </div>
    </div>
  );
}
