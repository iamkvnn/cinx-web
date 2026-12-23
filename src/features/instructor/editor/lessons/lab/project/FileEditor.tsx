import { useRef, type RefObject } from "react";
import { Check, Code, Eye, Lock, PencilLine, RotateCcw, TriangleAlert, Wand } from "lucide-react";
import { useTranslation } from "react-i18next";
import { insertMarkers, markedLines, markerClasses, markerOf } from "@/shared/lib/lab-markers";
import { CodeEditor, type CodeEditorHandle } from "@/shared/ui/CodeEditor";
import type { LabDraftFile } from "@/shared/types/lab-project";
import { btn } from "../../../../ui/classes";
import { Tip } from "../../../ui/Tip";
import { Segmented } from "../s3/SolutionCard";
import { keepInView, textKey } from "../s3/model";
import { cn } from "@/shared/lib/utils";
import type { FileOps } from "./use-file-ops";
import { kb, languageOf, lineCount, starterOf, type FileView } from "./model";
import type { LabProjectSession } from "./use-lab-project-studio";

export type { FileOps } from "./use-file-ops";

/** One code frame: the solution or what the learner sees; the marker lines of an editable file are tinted. */
export function CodePane({ s, file, view, ops, fill, className, label, editorRef }: { s: LabProjectSession; file: LabDraftFile; view: FileView; ops: FileOps; editorRef?: RefObject<CodeEditorHandle | null>; /** fill the parent's height and scroll inside */ fill?: boolean; className?: string; label?: string }) {
  const { t } = useTranslation("studio");
  const own = useRef<CodeEditorHandle>(null);
  const editor = editorRef ?? own;
  const shown = view === "starter" && file.role === "EDITABLE";
  const code = shown ? starterOf(file) : file.solution;
  const readOnly = s.locked || file.role === "STACK" || (shown && !file.starterEdited);
  return (
    // data-audit-skip: a long line makes the text area wider than its frame, and the focus check aims at its far-off centre
    <div data-audit-skip onFocus={(e) => keepInView(e.currentTarget)} className={cn("project-code overflow-hidden rounded-md ring-1 ring-line transition-shadow duration-fast", readOnly && "bg-canvas", fill && "project-fill h-full", className)}>
      <CodeEditor
        key={`${file.path}-${view}-${readOnly ? textKey(code) : "w"}`}
        ref={editor}
        defaultValue={code}
        language={languageOf(file.path)}
        readOnly={readOnly}
        lineClasses={!shown && file.role === "EDITABLE" ? (lines) => markerClasses(lines, file.path) : undefined}
        onChange={(text) => (shown ? ops.starter(file.path, text) : ops.solution(file.path, text))}
        minHeight={fill ? "0" : "20rem"}
        label={label ?? t(shown ? "editor.labProject.file.editorStarter" : "editor.labProject.file.editorSolution", { path: file.path })}
      />
    </div>
  );
}

/** Under the solution of an editable file: how much of it becomes a TODO, or the way to mark it. */
export function MarkerNote({ file, editor, locked }: { file: LabDraftFile; editor: RefObject<CodeEditorHandle | null>; locked: boolean }) {
  const { t } = useTranslation("studio");
  const marked = markedLines(file.solution, file.path);
  // written through the editor, which shows the lines at once and reports the new text back
  const add = () => {
    const e = editor.current;
    if (e) e.setValue(insertMarkers(e.getValue(), markerOf(file.path), e.lineRange()));
  };
  if (marked === 0) return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warn-strong"><TriangleAlert aria-hidden className="size-3.5 text-warn" />{t("editor.labProject.file.markedNone")}</span>;
  if (marked !== null) return <span className="inline-flex items-center gap-1.5 text-xs text-fg-subtle"><Check aria-hidden className="size-3.5 text-ok" />{t("editor.labProject.file.marked", { count: marked })}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      <span className="inline-flex items-center gap-1.5 font-medium text-warn-strong"><TriangleAlert aria-hidden className="size-3.5 text-warn" />{t("editor.labProject.file.noMarkers")}</span>
      {locked ? null : (
        <Tip label={t("editor.labProject.file.markersTip", { begin: markerOf(file.path).begin })}>
          <button type="button" onClick={add} className={btn("ghost", "sm")}><Code aria-hidden />{t("editor.labProject.file.addMarkers")}</button>
        </Tip>
      )}
    </span>
  );
}

/** The starter's state: derived from the markers, or written by hand with a way back. */
export function StarterState({ file, ops, locked, compact }: { file: LabDraftFile; ops: FileOps; locked: boolean; compact?: boolean }) {
  const { t } = useTranslation("studio");
  if (file.role !== "EDITABLE") return null;
  if (!file.starterEdited) {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle">
        <span className="inline-flex items-center gap-1.5"><Wand aria-hidden className="size-3.5" />{t("editor.labProject.file.auto")}</span>
        {locked ? null : <Tip label={t("editor.labProject.file.editTip")}><button type="button" onClick={() => ops.takeOver(file.path)} className={btn("ghost", "sm")}><PencilLine aria-hidden />{t("editor.lab.common.manual")}</button></Tip>}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      <span className="inline-flex h-5 items-center gap-1 rounded-sm bg-warn-subtle px-1.5 font-semibold text-warn-strong"><Lock aria-hidden className="size-3" />{t("editor.labProject.file.handMade")}</span>
      {locked ? null : <Tip label={t("editor.labProject.file.regenerateTip")}><button type="button" onClick={() => ops.regenerate(file.path)} className={btn("ghost", "sm")}><RotateCcw aria-hidden />{compact ? t("editor.labProject.file.regenerateShort") : t("editor.labProject.file.regenerate")}</button></Tip>}
    </span>
  );
}

export function ViewSwitch({ view, onView }: { view: FileView; onView: (v: FileView) => void }) {
  const { t } = useTranslation("studio");
  return <Segmented label={t("editor.labProject.file.viewLabel")} value={view} onChange={onView} options={[{ value: "solution", label: t("editor.labProject.file.viewSolution"), icon: Code }, { value: "starter", label: t("editor.labProject.file.viewStarter"), icon: Eye }]} />;
}

/** The facts under a code frame: path, lines, size against the 256 KB a file may have. */
export function FileFacts({ file, code }: { file: LabDraftFile; code: string }) {
  const { t } = useTranslation("studio");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-fg-subtle">
      <span className="font-code">{file.path}</span>
      <span>{t("editor.lab.count.lines", { count: lineCount(code) })}</span>
      <span>{kb(code)} / 256 KB</span>
      {file.role === "HIDDEN_TEST" ? <span className="font-sans font-medium text-warn-strong">{t("editor.labProject.file.hiddenNote")}</span> : null}
      {file.role === "STACK" ? <span className="inline-flex items-center gap-1 font-sans"><Lock aria-hidden className="size-3" />{t("editor.labProject.file.stackNote")}</span> : null}
    </div>
  );
}
