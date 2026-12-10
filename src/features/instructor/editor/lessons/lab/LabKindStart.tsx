import { useState } from "react";
import { Braces, FolderTree, Server, SquareCode, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { previewProposal } from "@/shared/config/preview";
import type { FlatLesson } from "../../editor-model";
import { KIND_TINT } from "../../ui/kind-tint";
import { Section, TitleField } from "../LessonBits";
import { PrerequisitesSection } from "../PrerequisitesSection";
import { useLessonMeta } from "../use-lesson-meta";
import { EnvStart } from "./environment/EnvStart";
import { ProjectStart } from "./project/ProjectStart";
import { useWorkspaceParam } from "../../../ui/use-workspace-param";
import { TemplateGallery } from "./Templates";

function Choice({ icon: Icon, title, note, disabled, onClick, kind }: { icon: LucideIcon; title: string; note: string; disabled: boolean; onClick: () => void; kind: string }) {
  return (
    <button type="button" data-kind={kind} disabled={disabled} onClick={onClick} className="group flex items-start gap-3 rounded-md border border-line bg-surface p-3.5 text-left transition-[border-color,box-shadow] duration-fast hover:border-line-strong hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-55">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-ctl bg-canvas text-fg-muted ring-1 ring-inset ring-line [&_svg]:size-4"><Icon /></span>
      <span className="min-w-0">
        <b className="block text-sm font-semibold">{title}</b>
        <span className="block text-xs leading-snug text-fg-muted">{note}</span>
      </span>
    </button>
  );
}

/**
 * A LAB lesson with no lab yet asks what kind it is, in one compact row: Code keeps phase A's start (CozX or by hand),
 * Project opens the workspace on the stack picker, Máy Linux (Environment) on the image picker.
 */
export function LabKindStart({ lesson, locked, onCode }: { lesson: FlatLesson; locked: boolean; onCode: () => void }) {
  const { t } = useTranslation("studio");
  const meta = useLessonMeta(lesson);
  const param = useWorkspaceParam();
  // a preview frame (or a reload with the workspace open) goes straight to the picker
  const [picking, setPicking] = useState<"PROJECT" | "ENVIRONMENT" | null>(() => (param.wanted || previewProposal("open-lab") ? (previewProposal("lab-env-studio") ? "ENVIRONMENT" : "PROJECT") : null));
  const set = (v: "PROJECT" | "ENVIRONMENT" | null) => { setPicking(v); param.sync(Boolean(v)); };
  return (
    <div>
      <Section icon={SquareCode} tone={KIND_TINT.LAB} title={t("editor.lab.page.title")} note={<span className="max-sm:hidden">{t("editor.labProject.kind.note")}</span>} info={t("editor.labProject.kind.info")}>
        <TitleField value={meta.title} onChange={meta.setTitle} invalid={!meta.valid} />
        <fieldset className="m-0 grid min-w-0 gap-2.5 border-0 p-0">
          <legend className="mb-0.5 p-0 text-sm font-semibold">{t("editor.labProject.kind.title")}</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Choice kind="CODE" icon={Braces} title={t("editor.labProject.kind.code")} note={t("editor.labProject.kind.codeNote")} disabled={locked} onClick={onCode} />
            <Choice kind="PROJECT" icon={FolderTree} title={t("editor.labProject.kind.project")} note={t("editor.labProject.kind.projectNote")} disabled={locked} onClick={() => set("PROJECT")} />
            <Choice kind="ENVIRONMENT" icon={Server} title={t("editor.labEnv.kind.environment")} note={t("editor.labEnv.kind.environmentNote")} disabled={locked} onClick={() => set("ENVIRONMENT")} />
          </div>
        </fieldset>
        {/* phase E proposal: templates under the kind choice */}
        <TemplateGallery lessonId={lesson.id} disabled={locked} />
      </Section>
      {picking === "PROJECT" ? <ProjectStart lessonId={lesson.id} lessonTitle={meta.title} onClose={() => set(null)} /> : null}
      {picking === "ENVIRONMENT" ? <EnvStart lessonId={lesson.id} lessonTitle={meta.title} onClose={() => set(null)} /> : null}
      <PrerequisitesSection lesson={lesson} />
    </div>
  );
}
