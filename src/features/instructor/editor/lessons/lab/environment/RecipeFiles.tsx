import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { FileCode, FilePlus, FileText, Trash } from "lucide-react";
import { CodeEditor, type CodeLanguage } from "@/shared/ui/CodeEditor";
import { cn } from "@/shared/lib/utils";
import type { LabRecipe } from "@/shared/types/lab-environment";
import { btn } from "../../../../ui/classes";
import { inputClass } from "../../../ui/field-classes";
import { InlineSwitch } from "../../../ui/settings";
import { IconButton } from "../../../ui/Tip";
import { Card } from "../s3/SolutionCard";
import { keepInView } from "../s3/model";
import { byteLength, filePathProblem } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";
import { localeOf } from "@/shared/i18n";

type RecipeFile = LabRecipe["files"][number];

const LANGUAGE: Record<string, CodeLanguage> = { sh: "shell", bash: "shell", js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "jsx", ts: "typescript", tsx: "tsx", py: "python", java: "java", sql: "sql", c: "cpp", cpp: "cpp", h: "cpp" };
const languageOf = (path: string): CodeLanguage => LANGUAGE[path.split(".").pop()?.toLowerCase() ?? ""] ?? "plain";

/** A path no file has: "tep-moi.txt", then "tep-moi-2.txt". */
function freshPath(files: RecipeFile[], base: string, ext: string) {
  for (let n = 1; ; n++) {
    const path = `${base}${n > 1 ? `-${n}` : ""}.${ext}`;
    if (!files.some((f) => f.path === path)) return path;
  }
}

/**
 * The files the recipe writes into the work dir: a list on the left, the selected one on the right (path, "chạy được",
 * the text in a code frame). The runner writes them once, while the machine image is built.
 */
export function RecipeFiles({ s, r, update }: { s: LabEnvSession; r: LabRecipe; update: (fn: (r: LabRecipe) => LabRecipe) => void }) {
  const { t } = useTranslation("studio");
  const { limits } = s.recipeCatalog!;
  const [sel, setSel] = useState(0);
  // a code frame is uncontrolled: a new epoch (an add, a remove) mounts it again for the file now selected
  const [epoch, setEpoch] = useState(0);
  const pathInput = useRef<HTMLInputElement>(null);
  const at = Math.min(sel, r.files.length - 1);
  const file = r.files[at] as RecipeFile | undefined;
  const taken = new Set(r.files.slice(0, Math.max(0, at)).map((f) => f.path));
  const problem = file ? filePathProblem(file.path, taken) : null;
  const size = file ? byteLength(file.content) : 0;
  // from the latest recipe, not this render's: the code frame keeps calling the handler it was given
  const patch = (p: Partial<RecipeFile>) => update((cur) => ({ ...cur, files: cur.files.map((f, i) => (i === at ? { ...f, ...p } : f)) }));
  const add = () => {
    update((cur) => ({ ...cur, files: [...cur.files, { path: freshPath(cur.files, t("editor.labEnv.recipe.files.fresh"), "txt"), content: "", executable: false }] }));
    setSel(r.files.length);
    setEpoch((n) => n + 1);
    requestAnimationFrame(() => pathInput.current?.select());
  };
  const remove = () => {
    update((cur) => ({ ...cur, files: cur.files.filter((_, i) => i !== at) }));
    setSel(Math.max(0, at - 1));
    setEpoch((n) => n + 1);
  };
  const over = r.files.length > limits.maxFiles;
  return (
    <Card
      id="se-recipe-files"
      icon={FileText}
      title={t("editor.labEnv.recipe.files.title")}
      info={t("editor.labEnv.recipe.files.info", { dir: s.content!.workDir })}
      note={<span className={cn("tabular-nums", over && "font-semibold text-bad-strong")}>{r.files.length}/{limits.maxFiles} · {t("editor.labEnv.recipe.files.each", { kb: Math.round(limits.maxFileBytes / 1024) })}</span>}
      actions={s.locked ? null : <button type="button" onClick={add} disabled={r.files.length >= limits.maxFiles} className={btn("ghost", "sm")}><FilePlus aria-hidden />{t("editor.labEnv.recipe.files.add")}</button>}
    >
      {r.files.length === 0 ? (
        <p className="m-0 px-4 pb-4 text-sm text-fg-subtle">{t("editor.labEnv.recipe.files.none", { dir: s.content!.workDir })}</p>
      ) : (
        <div className="grid gap-3 px-4 pb-4">
          <ul role="listbox" aria-label={t("editor.labEnv.recipe.files.list")} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {r.files.map((f, i) => {
              const Icon = f.executable || languageOf(f.path) !== "plain" ? FileCode : FileText;
              return (
                <li key={i} role="option" aria-selected={i === at}>
                  <button type="button" onClick={() => { setSel(i); setEpoch((n) => n + 1); }} className={cn("flex h-8 max-w-56 items-center gap-1.5 rounded-sm px-2.5 text-left text-sm ring-1 ring-inset transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5 [&_svg]:shrink-0", i === at ? "bg-brand-subtle font-semibold text-fg ring-brand/50" : "text-fg-muted ring-line hover:bg-soft hover:text-fg")}>
                    <Icon aria-hidden className="text-fg-subtle" />
                    <span className="min-w-0 flex-1 truncate font-code text-xs">{f.path || t("editor.labEnv.recipe.files.noPath")}</span>
                    {f.executable ? <span className="shrink-0 rounded-xs bg-ink px-1 text-xs font-semibold text-white">+x</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {file ? (
            <div className="grid min-w-0 content-start gap-2.5">
              <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                <div className="grid min-w-48 flex-1 gap-1">
                  <input ref={pathInput} id="se-file-path" aria-label={t("editor.labEnv.recipe.files.path")} aria-invalid={Boolean(problem) || undefined} aria-describedby={problem ? "se-file-path-d" : undefined} value={file.path} readOnly={s.locked} onChange={(e) => patch({ path: e.target.value })} spellCheck={false} placeholder={t("editor.labEnv.recipe.files.pathPlaceholder")} className={inputClass(Boolean(problem), "w-full font-code text-xs")} />
                  {problem ? <p id="se-file-path-d" role="alert" className="m-0 text-xs font-medium text-bad-strong">{t(`editor.labEnv.recipe.files.problem.${problem}`)}</p> : null}
                </div>
                <InlineSwitch id="se-file-exec" label={t("editor.labEnv.recipe.files.exec")} info={t("editor.labEnv.recipe.files.execInfo")} checked={file.executable} onChange={(v) => patch({ executable: v })} disabled={s.locked} />
                {s.locked ? null : <IconButton label={t("editor.labEnv.recipe.files.remove", { path: file.path || t("editor.labEnv.recipe.files.noPath") })} icon={Trash} tone="bad" onClick={remove} className="mt-0.5" />}
              </div>
              {/* data-audit-skip: a long line makes the text area wider than its frame, and the focus check aims at its far-off centre */}
              <div data-audit-skip onFocus={(e) => keepInView(e.currentTarget)} className="se-code h-64 overflow-hidden rounded-md ring-1 ring-line">
                <CodeEditor key={`${at}-${epoch}`} defaultValue={file.content} language={languageOf(file.path)} readOnly={s.locked} onChange={(text) => patch({ content: text })} minHeight="0" label={t("editor.labEnv.recipe.files.content", { path: file.path })} />
              </div>
              <p className={cn("m-0 text-xs tabular-nums", size > limits.maxFileBytes ? "font-semibold text-bad-strong" : "text-fg-subtle")}>{t("editor.labEnv.recipe.files.size", { size: (size / 1024).toLocaleString(localeOf(), { maximumFractionDigits: 1 }), max: Math.round(limits.maxFileBytes / 1024) })}</p>
            </div>
          ) : null}
        </div>
      )}
    </Card>
  );
}
