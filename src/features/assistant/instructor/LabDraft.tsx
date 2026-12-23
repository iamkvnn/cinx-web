import { useTranslation } from "react-i18next";
import { LabMarkdown } from "@/features/player/components/lab/a/LabMarkdown";
import { codeFacts, environmentFacts, projectFacts, type AiFact } from "@/features/instructor/editor/lessons/lab/cozx/facts";
import { EnvironmentParts, ProjectFiles } from "@/features/instructor/editor/lessons/lab/cozx/review";
import type { LabAiDraft, LabAiSource } from "@/shared/types/lab";
import type { LabEnvironmentAiDraft } from "@/shared/types/lab-environment";
import type { LabProjectAiDraft } from "@/shared/types/lab-project";

type CardLab = { lessonTitle: string; newLesson: boolean; replaces: boolean; statement: string; sources?: LabAiSource[] };

/** The lab on a `lab.write` card: where it goes, the statement, its parts and the materials used. */
export function LabDraftPreview({ preview }: { preview: Record<string, unknown> }) {
  const { t } = useTranslation("assistant");
  const { t: ts } = useTranslation("studio");
  const lab = preview as unknown as CardLab & (LabAiDraft | LabProjectAiDraft | LabEnvironmentAiDraft);
  const kind = preview.kind as "CODE" | "PROJECT" | "ENVIRONMENT";
  const facts: AiFact[] = kind === "PROJECT" ? projectFacts(ts, lab as unknown as LabProjectAiDraft)
    : kind === "ENVIRONMENT" ? environmentFacts(ts, lab as unknown as LabEnvironmentAiDraft)
    : codeFacts(ts, lab as unknown as LabAiDraft);
  const sources = lab.sources ?? [];
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 font-semibold">{t(lab.newLesson ? "instructor.labNew" : "instructor.labExisting", { title: lab.lessonTitle })}</p>
      {lab.replaces ? <p className="m-0 rounded-lg bg-warn-subtle px-2 py-1.5 text-xs font-bold text-warn-strong">{t("instructor.labReplaces")}</p> : null}
      <div className="max-h-56 overflow-y-auto rounded-lg border border-line px-3 py-2 text-sm scrollbar-thin"><LabMarkdown text={lab.statement} /></div>
      <p className="m-0 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-fg-muted">
        {facts.map(({ icon: Icon, text }) => <span key={text} className="inline-flex items-center gap-1 [&_svg]:size-3.5"><Icon aria-hidden />{text}</span>)}
      </p>
      {kind === "PROJECT" ? <ProjectFiles p={lab as unknown as LabProjectAiDraft} />
        : kind === "ENVIRONMENT" ? <EnvironmentParts p={lab as unknown as LabEnvironmentAiDraft} />
        : <pre className="m-0 max-h-56 overflow-auto rounded-lg bg-surface px-3 py-2 font-code text-xs leading-relaxed ring-1 ring-inset ring-line scrollbar-thin">{(lab as unknown as LabAiDraft).solutionCode}</pre>}
      <small className="text-xs font-semibold text-fg-subtle">
        {sources.length ? `${ts("editor.lab.cozx.sources")} ${sources.map((x) => [x.file, x.locator].filter(Boolean).join(" · ")).join(", ")}` : ts("editor.lab.cozx.noSources")}
      </small>
    </div>
  );
}
