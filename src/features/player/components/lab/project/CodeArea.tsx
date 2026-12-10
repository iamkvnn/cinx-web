import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";
import { CodeEditor } from "@/shared/ui/CodeEditor";
import type { ProjectSession } from "./use-lab-project";
import { languageOfPath } from "./model";

/** The editor of the active file: editable files take typing, the others show a line saying why they do not. */
export function CodeArea({ session }: { session: ProjectSession }) {
  const { t } = useTranslation("player");
  const { active, roleOf, contents, editor, onEdit } = session;
  const entry = roleOf(active);
  const editable = entry?.role === "EDITABLE";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {entry && !editable ? (
        <p className="lpx-rise m-0 flex shrink-0 items-center gap-2 bg-soft/70 px-4 py-2 text-xs text-fg-muted">
          <Lock aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
          {t(`lab.project.editor.notice.${entry.role}`)}
        </p>
      ) : null}
      <div className="min-h-0 flex-1">
        <CodeEditor
          key={active}
          ref={editor}
          defaultValue={contents.current[active] ?? ""}
          onChange={editable ? (text) => onEdit(active, text) : undefined}
          readOnly={!editable}
          language={languageOfPath(active)}
          label={editable ? t("lab.project.editor.label", { file: active }) : t("lab.project.editor.labelReadOnly", { file: active })}
          minHeight="0"
        />
      </div>
    </div>
  );
}
