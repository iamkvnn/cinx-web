import { useRef } from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Plus, X } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Select, SelectItem } from "@/shared/ui/Field";
import { LAB_VALUE_TYPES, type LabValueType } from "@/shared/lib/lab-values";
import type { LabMode, LabSignature } from "@/shared/types/lab";
import { useEditor } from "../../../editor-context";
import { inputClass } from "../../../ui/field-classes";
import { IconButton, InfoTip, Tip } from "../../../ui/Tip";
import type { LabStudioSession } from "../use-lab-studio";
import { DEFAULT_SIGNATURE, isIdent, signatureErrors } from "./model";

const GROUPS: { id: string; test: (t: LabValueType) => boolean }[] = [
  { id: "single", test: (t) => !t.includes("[") && t !== "ListNode" && t !== "TreeNode" },
  { id: "array", test: (t) => t.endsWith("[]") && !t.endsWith("[][]") },
  { id: "matrix", test: (t) => t.endsWith("[][]") },
  { id: "struct", test: (t) => t === "ListNode" || t === "TreeNode" },
];

/** A value type, grouped (single values, arrays, 2-D arrays, ListNode and TreeNode), in the platform's own list. */
export function TypeSelect({ value, onChange, label, className, disabled, bare }: { value: LabValueType; onChange: (t: LabValueType) => void; label: string; className?: string; disabled?: boolean; bare?: boolean }) {
  const { t } = useTranslation("studio");
  return (
    <span className={cn("relative inline-flex", className)}>
      <Select
        size="sm"
        aria-label={label}
        value={value}
        disabled={disabled}
        onValueChange={(v) => onChange(v as LabValueType)}
        className={cn("rounded-ctl pl-2.5 pr-2 font-code text-xs shadow-none disabled:opacity-55", bare ? "bg-transparent hover:bg-soft focus:ring-inset" : "ring-1 ring-inset ring-line-strong hover:ring-fg-subtle/40 focus:ring-2 focus:ring-brand/60")}
      >
        {GROUPS.map((g) => (
          <SelectPrimitive.Group key={g.id}>
            <SelectPrimitive.Label className="px-3 pb-1 pt-2 text-xs font-semibold text-fg-subtle">{t(`editor.lab.signature.group.${g.id}`)}</SelectPrimitive.Label>
            {LAB_VALUE_TYPES.filter((v) => g.test(v.type)).map((v) => <SelectItem key={v.type} value={v.type} className="font-code text-sm">{v.type}</SelectItem>)}
          </SelectPrimitive.Group>
        ))}
      </Select>
    </span>
  );
}

const MODES: LabMode[] = ["FUNCTION", "PROGRAM"];

/** "Hàm | Chương trình": how learners' code is run; switching keeps the tests and can be undone. */
export function ModeSwitch({ s }: { s: LabStudioSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const { toasts } = useEditor();
  const last = useRef<LabSignature | null>(c.signature);
  const set = (mode: LabMode) => {
    if (mode === c.mode || s.locked) return;
    const before = { mode: c.mode, signature: c.signature };
    if (c.signature) last.current = c.signature;
    s.edit((d) => ({ ...d, mode, signature: mode === "FUNCTION" ? (last.current ?? DEFAULT_SIGNATURE) : null }));
    toasts.push({
      text: t(mode === "FUNCTION" ? "editor.lab.signature.toFunction" : "editor.lab.signature.toProgram"),
      tone: "info",
      action: { label: t("editor.lab.common.undo"), onClick: () => s.edit((d) => ({ ...d, ...before })) },
    });
  };
  return (
    <span className="inline-flex items-center gap-1">
      <span role="radiogroup" aria-label={t("editor.lab.signature.modeLabel")} className="inline-flex shrink-0 gap-0.5 rounded-ctl bg-soft p-0.5">
        {MODES.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={c.mode === m} disabled={s.locked} onClick={() => set(m)} className={cn("inline-flex h-7 items-center rounded-sm px-2.5 text-xs font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", c.mode === m ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}>
            {t(`editor.lab.signature.mode.${m}`)}
          </button>
        ))}
      </span>
      <InfoTip label={t("editor.lab.signature.modeLabel")} text={<Trans t={t} i18nKey="editor.lab.signature.modeInfo" components={{ b: <b className="font-semibold" />, br: <br /> }} />} />
    </span>
  );
}

/**
 * The function learners write, as one compact line: name ( parameters ) → return type. Every save regenerates each
 * language's stub from it; removing a parameter also drops its line from every test.
 */
export function SignatureEditor({ s }: { s: LabStudioSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const sig = c.signature ?? DEFAULT_SIGNATURE;
  const errors = signatureErrors(c.signature, t);
  const set = (next: LabSignature) => s.edit((d) => ({ ...d, signature: next }));
  const setParam = (i: number, patch: Partial<LabSignature["params"][number]>) => set({ ...sig, params: sig.params.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const removeParam = (i: number) =>
    s.edit((d) => ({
      ...d,
      signature: { ...sig, params: sig.params.filter((_, j) => j !== i) },
      cases: d.cases.map((k) => ({ ...k, input: k.input.split("\n").filter((_, j) => j !== i).join("\n") })),
    }));
  const addParam = () => {
    let n = sig.params.length + 1;
    while (sig.params.some((p) => p.name === `p${n}`)) n++;
    set({ ...sig, params: [...sig.params, { name: `p${n}`, type: "int" }] });
  };
  const field = (bad: boolean, extra: string) => inputClass(bad, cn("h-8 min-h-8 py-1 font-code text-xs", extra));

  const label = "w-16 shrink-0 pt-1.5 text-xs font-semibold text-fg-muted";
  return (
    <div className="grid gap-2 border-b border-line px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <span className={cn(label, "inline-flex items-center gap-0.5 pt-0")}>
          {t("editor.lab.signature.function")}
          <InfoTip label={t("editor.lab.signature.infoLabel")} text={t("editor.lab.signature.info")} />
        </span>
        <input aria-label={t("editor.lab.signature.nameLabel")} value={sig.functionName} readOnly={s.locked} spellCheck={false} onChange={(e) => set({ ...sig, functionName: e.target.value.trim() })} className={field(!isIdent(sig.functionName), "w-36")} />
        <span className="text-xs text-fg-subtle">{t("editor.lab.signature.returns")}</span>
        <TypeSelect label={t("editor.lab.signature.returnLabel")} value={sig.returnType} disabled={s.locked} onChange={(returnType) => set({ ...sig, returnType })} className="w-28" />
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <span className={cn(label, "pt-0")}>{t("editor.lab.signature.paramsHeading")}</span>
        {sig.params.map((p, i) => {
          const bad = !isIdent(p.name) || sig.params.findIndex((x) => x.name === p.name) !== i;
          return (
            <span key={i} className={cn("inline-flex h-8 items-center rounded-ctl bg-surface ring-1 ring-inset", bad ? "ring-bad" : "ring-line-strong")}>
              <input aria-label={t("editor.lab.signature.paramName", { n: i + 1 })} aria-invalid={bad || undefined} value={p.name} readOnly={s.locked} spellCheck={false} onChange={(e) => setParam(i, { name: e.target.value.trim() })} className="h-8 w-20 rounded-l-ctl border-0 bg-transparent px-2.5 font-code text-xs text-fg focus:ring-2 focus:ring-inset focus:ring-brand/60" />
              <span aria-hidden className="h-4 w-px bg-line" />
              <TypeSelect bare label={t("editor.lab.signature.typeOf", { name: p.name || t("editor.lab.signature.paramFallback", { n: i + 1 }) })} value={p.type} disabled={s.locked} onChange={(type) => setParam(i, { type })} className="w-28" />
              {s.locked || sig.params.length === 1 ? null : <IconButton label={t("editor.lab.signature.removeParam", { name: p.name })} icon={X} tone="bad" className="mr-0.5 size-7" onClick={() => removeParam(i)} />}
            </span>
          );
        })}
        {s.locked || sig.params.length >= 8 ? null : (
          <Tip label={t("editor.lab.signature.addTip")}>
            <button type="button" onClick={addParam} className="inline-flex h-8 items-center gap-1 rounded-sm px-1.5 text-xs font-semibold text-brand transition-colors duration-fast hover:bg-brand-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5"><Plus aria-hidden />{t("editor.lab.signature.params")}</button>
          </Tip>
        )}
      </div>
      {c.signature && errors.length ? <p role="alert" className="m-0 text-xs font-medium text-bad-strong">{errors.join(" · ")}</p> : null}
    </div>
  );
}
