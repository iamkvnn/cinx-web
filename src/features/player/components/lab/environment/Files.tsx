import { useTranslation } from "react-i18next";
import { Loader, Lock } from "lucide-react";
import { CodeEditor } from "@/shared/ui/CodeEditor";
import { cn } from "@/shared/lib/utils";
import { FileTabs } from "../project/FileTabs";
import { PathCrumb, SaveState } from "../project/Toolbar";
import { languageOfPath } from "../project/model";
import { askAbout } from "./ask-excerpt";
import { FsProblem } from "./FsProblem";
import type { MachineFiles } from "./use-machine-files";

/** Tabs of the open files and the line under them: the path, the save state, and whatever the screen puts at its right. */
export function EditorHead({ files, extra }: { files: MachineFiles; extra?: React.ReactNode }) {
  const { active, entryOf } = files;
  const editable = entryOf(active)?.role === "EDITABLE";
  return (
    <>
      <FileTabs tabs={files.tabs} active={active} entryOf={entryOf} changed={files.changed} blamed={[]} onSelect={files.setActive} onClose={files.close} />
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line pl-3 pr-2.5">
        <PathCrumb path={active} locked={!editable} className="min-w-0 max-w-[40%] shrink-0" />
        <SaveState state={files.save} hasSaved={false} onRetry={files.retrySave} />
        <span className="flex-1" />
        {extra}
      </div>
    </>
  );
}

/** The text of the active file; a root-owned file says how to change it, a file that could not be read says why. */
export function EditorBody({ files, tutor = false, className }: { files: MachineFiles; tutor?: boolean; className?: string }) {
  const { t } = useTranslation("player");
  const { active, entryOf, contents, editor, onEdit } = files;
  const entry = entryOf(active);
  const editable = entry?.role === "EDITABLE";
  const link = files.linkOf(active);
  const state = active ? files.fileState(active) : undefined;
  return (
    <div
      className={cn("flex min-h-0 flex-1 flex-col", className)}
      onKeyDown={tutor ? (e) => {
        // ⌘I sends the selected lines to CozX, as the terminal's selection does
        if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "i" || !active) return;
        const text = files.editor.current?.getSelection() ?? "";
        if (!text.trim()) return;
        e.preventDefault();
        askAbout(text, "file", active, active);
      } : undefined}
    >
      {entry && !editable ? (
        <p className="env-rise m-0 flex shrink-0 items-start gap-2 bg-soft/70 px-4 py-2 text-xs text-fg-muted">
          <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-subtle" />
          <span>{link ? t(files.sudo ? "lab.env.editor.readOnlyLink" : "lab.env.editor.readOnlyLinkNoSudo", { target: link }) : t(files.sudo ? "lab.env.editor.readOnly" : "lab.env.editor.readOnlyNoSudo")}</span>
        </p>
      ) : null}
      <div className="min-h-0 flex-1">
        {!active ? (
          <p className="m-0 grid size-full place-items-center p-6 text-center text-sm text-fg-muted">{t("lab.env.editor.pick")}</p>
        ) : state?.state === "error" ? (
          <FsProblem code={state.code} className="m-3 rounded-md" />
        ) : state?.state === "ready" ? (
          <CodeEditor
            key={active}
            ref={editor}
            defaultValue={contents.current[active] ?? ""}
            onChange={editable ? (text) => onEdit(active, text) : undefined}
            readOnly={!editable}
            language={languageOfPath(active)}
            label={editable ? t("lab.env.editor.label", { file: active }) : t("lab.env.editor.labelReadOnly", { file: active })}
            minHeight="0"
          />
        ) : (
          <p role="status" className="m-0 grid size-full place-items-center text-fg-subtle"><Loader aria-hidden className="size-5 animate-spin motion-reduce:animate-none" /><span className="sr-only">{t("lab.env.editor.loading")}</span></p>
        )}
      </div>
    </div>
  );
}

/** Head and body stacked: the editor as the Tệp tab shows it. */
export function MachineEditor({ files, extra, className }: { files: MachineFiles; extra?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <EditorHead files={files} extra={extra} />
      <EditorBody files={files} />
    </div>
  );
}
