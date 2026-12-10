import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Braces, CircleAlert, FileCode, FileText, FlaskConical, Lightbulb, Loader, PencilLine, RotateCcw, Sparkles, X } from "lucide-react";
import { LabMarkdown } from "@/features/player/components/lab/a/LabMarkdown";
import { useNow } from "@/features/instructor/lib/use-now";
import type { LabAiDraft, LabRuntimeId } from "@/shared/types/lab";
import { btn } from "../../../../ui/classes";
import { inputClass } from "../../../ui/field-classes";
import { Field } from "../../../ui/fields";
import { Kbd } from "../../../ui/Kbd";
import { Select } from "../../../ui/settings";
import type { LabStudioSession } from "../use-lab-studio";
import { callOf, casesSummary, lineCount, RUNTIME_SHORT, runtimeOf } from "./model";

const OFFERED: LabRuntimeId[] = ["python-3.12", "java-21", "cpp-gcc14", "node-22-js", "node-22-ts"];

/** While CozX writes: the three parts it is writing, and how long it has been at it. */
function Working({ since, runtimeId, onCancel }: { since: number; runtimeId: LabRuntimeId; onCancel: () => void }) {
  const { t } = useTranslation("studio");
  const now = useNow(1000);
  const secs = Math.max(0, Math.round((now - since) / 1000));
  const parts = [
    { icon: FileText, text: t("editor.lab.start.partStatement") },
    { icon: FileCode, text: t("editor.lab.start.partSolution", { language: RUNTIME_SHORT[runtimeId] }) },
    { icon: FlaskConical, text: t("editor.lab.start.partCases") },
  ];
  return (
    <div role="status" aria-live="polite" className="grid gap-4">
      <div className="flex items-center gap-3">
        <Loader aria-hidden className="size-5 animate-spin text-ai motion-reduce:animate-none" />
        <span className="min-w-0 flex-1">
          <b className="block text-base font-semibold">{t("editor.lab.start.writing")}</b>
          <span className="text-sm text-fg-muted">{secs ? t("editor.lab.start.etaSecs", { n: secs }) : t("editor.lab.start.eta")}</span>
        </span>
        <button type="button" onClick={onCancel} className={btn("ghost", "sm")}><X aria-hidden />{t("editor.lab.start.stop")}</button>
      </div>
      <ul className="m-0 grid list-none gap-2 rounded-md border border-line p-3 text-sm text-fg-muted">
        {parts.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-2.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-subtle"><Icon aria-hidden />{text}</li>
        ))}
      </ul>
    </div>
  );
}

/** CozX's proposal as a preview: nothing is written until the author takes it. */
function Proposal({ p, prompt, onUse, onAgain, onDrop }: { p: LabAiDraft; prompt: string; onUse: () => void; onAgain: () => void; onDrop: () => void }) {
  const { t } = useTranslation("studio");
  const visible = p.cases.filter((k) => k.visible).length;
  const facts = [
    ...(p.mode === "FUNCTION" && p.signature ? [{ icon: Braces, text: t("editor.lab.start.factFunction", { call: callOf(p.signature), returns: p.signature.returnType }) }] : []),
    { icon: FileCode, text: t("editor.lab.start.factSolution", { language: RUNTIME_SHORT[p.runtimeId], count: lineCount(p.solutionCode) }) },
    { icon: FlaskConical, text: casesSummary(t, p.cases.length, visible) },
    { icon: Lightbulb, text: t("editor.lab.count.hints", { count: p.hints.length }) },
  ];
  return (
    <div className="s3-rise grid gap-4">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-ctl bg-ai-subtle text-ai [&_svg]:size-4"><Sparkles /></span>
        <span className="min-w-0 flex-1">
          <b className="block text-base font-semibold">{t("editor.lab.start.proposalTitle")}</b>
          <span className="line-clamp-1 text-sm text-fg-muted">{t("editor.lab.start.from", { prompt })}</span>
        </span>
      </div>
      <div className="rounded-md border border-line">
        <div className="s3-excerpt max-h-48 overflow-hidden px-4 pt-3 text-sm">
          <LabMarkdown text={p.statement} />
        </div>
        <p className="m-0 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line px-4 py-2.5 text-sm text-fg-muted">
          {facts.map(({ icon: Icon, text }) => <span key={text} className="inline-flex items-center gap-1.5 [&_svg]:size-3.5 [&_svg]:text-fg-subtle"><Icon aria-hidden />{text}</span>)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onUse} className={btn("primary")}><Sparkles aria-hidden />{t("editor.lab.start.use")}</button>
        <button type="button" onClick={onAgain} className={btn("ghost")}><RotateCcw aria-hidden />{t("editor.lab.start.again")}</button>
        <button type="button" onClick={onDrop} className={btn("plain")}>{t("editor.lab.start.drop")}</button>
        <span className="text-xs text-fg-subtle max-sm:basis-full sm:ml-auto">{t("editor.lab.start.after")}</span>
      </div>
    </div>
  );
}

const KNOWN_PROBLEMS = ["QUOTA_EXCEEDED", "CAPABILITY_DISABLED", "TIMEOUT"];

/** Why CozX gave no draft, quietly above the form; the author can retry or write it by hand. */
function AiNotice({ problem }: { problem: { code: string; reason: string | null } }) {
  const { t } = useTranslation("studio");
  const known = KNOWN_PROBLEMS.includes(problem.code);
  return (
    <div role="alert" className="mb-4 flex items-start gap-2 rounded-md bg-warn-subtle px-3 py-2.5 text-sm text-warn-strong [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
      <CircleAlert aria-hidden />
      <span className="min-w-0">
        <span className="block font-medium">{t(known ? `editor.lab.start.problem.${problem.code}` : "editor.lab.start.problem.failed")}</span>
        {!known && problem.reason ? <span className="mt-0.5 block text-xs font-normal text-fg-muted">{problem.reason}</span> : null}
      </span>
    </div>
  );
}

/**
 * A lab with nothing in it starts calm: one sentence for CozX to draft from, or a blank page. CozX's draft is a
 * preview first; applying it fills the workspace.
 */
export function StartPanel({ s, onApply, onBlank }: { s: LabStudioSession; onApply: (p: LabAiDraft) => void; onBlank: () => void }) {
  const { t } = useTranslation("studio");
  const [prompt, setPrompt] = useState("");
  const [rt, setRt] = useState<LabRuntimeId>(s.content?.languages[0]?.runtimeId ?? "python-3.12");
  const [since, setSince] = useState(0);
  const [asked, setAsked] = useState("");
  const ask = (text = prompt) => {
    if (!text.trim() || s.aiWorking) return;
    setAsked(text.trim());
    setSince(Date.now());
    void s.askAi(text.trim(), rt);
  };

  return (
    <div className="grid min-h-full place-items-center p-6 max-sm:p-4">
      <div className="w-full max-w-2xl rounded-md border border-line bg-surface p-6 shadow-sm max-sm:p-4">
        {s.aiWorking ? (
          <Working since={since} runtimeId={rt} onCancel={s.dismissProposal} />
        ) : s.proposal ? (
          <Proposal p={s.proposal} prompt={asked || prompt} onUse={() => onApply(s.proposal!)} onAgain={() => ask(asked || prompt)} onDrop={s.dismissProposal} />
        ) : (
          <>
          {s.aiProblem ? <AiNotice problem={s.aiProblem} /> : null}
          <form className="grid gap-1" onSubmit={(e) => { e.preventDefault(); ask(); }}>
            <div className="mb-4 flex items-start gap-3">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-ctl bg-ai-subtle text-ai [&_svg]:size-4.5"><Sparkles /></span>
              <span className="min-w-0">
                <h3 className="m-0 text-lg font-semibold">{t("editor.lab.start.heading")}</h3>
                <p className="m-0 mt-0.5 text-sm text-fg-muted">{t("editor.lab.start.intro")}</p>
              </span>
            </div>
            <Field id="s3-ai-prompt" label={t("editor.lab.start.promptLabel")} className="mb-4">
              <textarea
                id="s3-ai-prompt"
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.code === "Enter") { e.preventDefault(); ask(); } }}
                placeholder={t("editor.lab.start.promptPlaceholder")}
                className={inputClass(false, "resize-none")}
              />
            </Field>
            <Field id="s3-ai-lang" label={t("editor.lab.start.langLabel")} className="mb-5" info={t("editor.lab.start.langInfo")}>
              <Select id="s3-ai-lang" value={rt} onChange={(v) => setRt(v as LabRuntimeId)} options={OFFERED.map((id) => ({ value: id, label: runtimeOf(s.runtimes, id).label }))} className="sm:w-64" />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" disabled={!prompt.trim()} className={btn("primary")}><Sparkles aria-hidden />{t("editor.lab.start.draft")}<Kbd className="border-0 bg-transparent text-white/80 shadow-none ring-1 ring-inset ring-white/40">⌘↵</Kbd></button>
              <button type="button" onClick={onBlank} className={btn("ghost")}><PencilLine aria-hidden />{t("editor.lab.start.blank")}</button>
              {!prompt.trim() ? <span className="text-xs text-fg-subtle max-sm:basis-full sm:ml-auto">{t("editor.lab.start.needPrompt")}</span> : null}
            </div>
          </form>
          </>
        )}
      </div>
    </div>
  );
}
