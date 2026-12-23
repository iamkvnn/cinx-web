import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { LabEnvironmentAiDraft } from "@/shared/types/lab-environment";
import type { LabProjectAiDraft } from "@/shared/types/lab-project";
import { recipeLine } from "../environment/model";

function Fold({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <details className="border-line [&+details]:border-t">
      <summary className="cursor-pointer px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
        <span className="break-all font-medium">{title}</span>
        {note ? <span className="ml-2 text-xs text-fg-subtle">{note}</span> : null}
      </summary>
      <div className="grid gap-2 px-3 pb-3">{children}</div>
    </details>
  );
}

function Code({ label, text }: { label?: string; text: string }) {
  return (
    <div className="grid gap-1">
      {label ? <span className="text-xs font-semibold text-fg-subtle">{label}</span> : null}
      <pre className="m-0 max-h-56 overflow-auto rounded-sm bg-canvas px-3 py-2 font-code text-xs leading-relaxed text-fg ring-1 ring-inset ring-line scrollbar-thin">{text}</pre>
    </div>
  );
}

export function ProjectFiles({ p }: { p: LabProjectAiDraft }) {
  const { t } = useTranslation("studio");
  return (
    <div className="rounded-md border border-line">
      {p.files.map((f) => <Fold key={f.path} title={f.path} note={t(`editor.labProject.role.${f.role}`)}><Code text={f.solution} /></Fold>)}
    </div>
  );
}

export function EnvironmentParts({ p }: { p: LabEnvironmentAiDraft }) {
  const { t } = useTranslation("studio");
  const r = p.recipe;
  return (
    <div className="rounded-md border border-line">
      {r.packages.length || r.services.length || r.files.length || r.learnerScript.trim() || r.app ? (
        <Fold title={t("editor.lab.cozx.machine")} note={recipeLine(t, r)}>
          {r.packages.length ? <p className="m-0 text-sm">{t("editor.lab.cozx.packages", { list: r.packages.join(", ") })}</p> : null}
          {r.services.length ? <p className="m-0 text-sm">{t("editor.lab.cozx.services", { list: r.services.map((x) => x.id).join(", ") })}</p> : null}
          {r.files.map((f) => <Code key={f.path} label={f.path} text={f.content} />)}
          {r.learnerScript.trim() ? <Code label={t("editor.lab.cozx.learnerScript")} text={r.learnerScript} /> : null}
          {r.app ? <Code label={t("editor.lab.cozx.app")} text={r.app.command} /> : null}
        </Fold>
      ) : null}
      {p.steps.map((x, i) => (
        <Fold key={x.id || i} title={`${i + 1}. ${x.title}`}>
          {x.body ? <p className="m-0 whitespace-pre-line text-sm text-fg">{x.body}</p> : null}
          <Code label={t("editor.lab.cozx.checkScript")} text={x.checkScript} />
          <Code label={t("editor.lab.cozx.solveScript")} text={x.solveScript} />
          {x.hints?.length ? <ul className="m-0 grid gap-1 pl-4 text-sm text-fg-muted">{x.hints.map((h) => <li key={h}>{h}</li>)}</ul> : null}
        </Fold>
      ))}
    </div>
  );
}
