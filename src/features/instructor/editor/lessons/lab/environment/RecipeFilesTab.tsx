import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { FolderUp, Upload } from "lucide-react";
import { EditorBody } from "@/features/player/components/lab/environment/Files";
import { WorkTabs } from "@/features/player/components/lab/environment/ide/WorkTabs";
import { PathCrumb, SaveState } from "@/features/player/components/lab/project/Toolbar";
import { dirName } from "@/features/player/components/lab/project/model";
import { MachineTree } from "@/features/player/components/lab/environment/Tree";
import { useMachineFiles } from "@/features/player/components/lab/environment/use-machine-files";
import { MachineFsError, type ExecResult, type FsEntry, type MachineLink } from "@/shared/lib/machine-socket";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import type { LabRecipe } from "@/shared/types/lab-environment";
import { InlineSwitch } from "../../../ui/settings";
import { IconButton } from "../../../ui/Tip";
import { recipeOf } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

type RecipeFile = LabRecipe["files"][number];

/**
 * The recipe's files behind the same link the learner's machine speaks (list, read, write, mkdir, rename, remove), so
 * the Studio reuses the learner's file tree and editor as they are. Paths are absolute under the work dir; empty
 * folders live only in this session (the recipe keeps files).
 */
function useRecipeLink(s: LabEnvSession): MachineLink {
  const latest = useRef(s);
  useEffect(() => { latest.current = s; });
  const empty = useRef(new Set<string>());
  return useMemo<MachineLink>(() => {
    const root = () => latest.current.content!.workDir;
    const rel = (p: string) => (p === root() ? "" : p.startsWith(`${root()}/`) ? p.slice(root().length + 1) : p);
    const files = () => recipeOf(latest.current.content!).files;
    const put = (fn: (f: RecipeFile[]) => RecipeFile[]) => latest.current.edit((d) => ({ ...d, recipe: { ...recipeOf(d), files: fn(recipeOf(d).files) } }));
    const within = (p: string, base: string) => p === base || p.startsWith(`${base}/`);
    const none = () => undefined;
    return {
      input: none, resize: none, subscribe: () => none, retry: none, close: none,
      exec: (): Promise<ExecResult> => Promise.reject(new MachineFsError("FAILED")),
      list: (dir) => {
        const at = rel(dir);
        const prefix = at ? `${at}/` : "";
        const seen = new Map<string, FsEntry>();
        for (const d of empty.current) if (d.startsWith(prefix) && d !== at) { const name = d.slice(prefix.length).split("/")[0]; seen.set(name, { name, dir: true, size: 0, writable: true }); }
        for (const f of files()) {
          if (!f.path.startsWith(prefix)) continue;
          const [name, ...more] = f.path.slice(prefix.length).split("/");
          seen.set(name, more.length ? { name, dir: true, size: 0, writable: true } : { name, dir: false, size: f.content.length, writable: true });
        }
        return Promise.resolve([...seen.values()]);
      },
      read: (path) => {
        const f = files().find((x) => x.path === rel(path));
        if (!f) return Promise.reject(new MachineFsError("NOT_FOUND"));
        return Promise.resolve({ content: f.content, writable: true });
      },
      write: (path, content) => {
        const p = rel(path);
        put((cur) => (cur.some((f) => f.path === p) ? cur.map((f) => (f.path === p ? { ...f, content } : f)) : [...cur, { path: p, content, executable: p.endsWith(".sh") }]));
        return Promise.resolve();
      },
      mkdir: (path) => {
        const p = rel(path);
        if (!files().some((f) => within(f.path, p))) empty.current.add(p);
        return Promise.resolve();
      },
      rename: (path, to) => {
        const a = rel(path);
        const b = rel(to);
        const mv = (p: string) => (within(p, a) ? b + p.slice(a.length) : p);
        put((cur) => cur.map((f) => ({ ...f, path: mv(f.path) })));
        empty.current = new Set([...empty.current].map(mv));
        return Promise.resolve();
      },
      remove: (path) => {
        const p = rel(path);
        put((cur) => cur.filter((f) => !within(f.path, p)));
        empty.current = new Set([...empty.current].filter((d) => !within(d, p)));
        return Promise.resolve();
      },
    };
  }, []);
}

/** Text only: a NUL in the first 8 KB means a binary file, which a recipe cannot carry. */
const isText = (text: string) => !text.slice(0, 8192).includes("\u0000");

/**
 * Tab "Tệp": the learner's file tree and editor over the recipe's files (new file, new folder, rename with F2, delete,
 * copy path, right-click), plus uploading files or a whole folder from the computer (also by dropping them on the
 * tree) and "Chạy được" for the open file.
 */
export function RecipeFilesTab({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const add = useToastStore((x) => x.addToast);
  const link = useRecipeLink(s);
  const workDir = s.content!.workDir;
  const files = useMachineFiles(link, workDir);
  const { limits } = s.recipeCatalog!;
  const r = recipeOf(s.content!);
  const pickFiles = useRef<HTMLInputElement>(null);
  const pickFolder = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const active = r.files.find((f) => f.path === files.active);
  // the first file opens with the tab, as the learner's machine opens its own
  const first = r.files[0]?.path;
  const { open } = files;
  useEffect(() => { if (first) open(first); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (list: { path: string; file: File }[]) => {
    let added = 0;
    const skipped: string[] = [];
    for (const { path, file } of list) {
      if (r.files.length + added >= limits.maxFiles) { skipped.push(path); continue; }
      if (file.size > limits.maxFileBytes) { skipped.push(path); continue; }
      const text = await file.text();
      if (!isText(text)) { skipped.push(path); continue; }
      await link.write(`${workDir}/${path}`, text);
      added += 1;
    }
    files.refresh();
    add(skipped.length ? t("editor.labEnv.files.uploadedSome", { count: added, skipped: skipped.length }) : t("editor.labEnv.files.uploaded", { count: added }), skipped.length ? "info" : "success");
  };
  const fromInput = (list: FileList | null) => {
    if (!list) return;
    void upload([...list].map((file) => ({ path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name, file })));
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    fromInput(e.dataTransfer.files);
  };

  return (
    <div className="@container h-full min-h-0">
    <div className="grid h-full min-h-0 gap-1.5 max-@3xl:grid-rows-[16rem_minmax(20rem,1fr)] max-@3xl:overflow-y-auto @3xl:grid-cols-[16rem_minmax(0,1fr)]">
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop} className={cn("flex min-h-0 flex-col overflow-hidden rounded-md bg-surface shadow-xs ring-1 ring-line", over && "ring-2 ring-brand")}>
        <MachineTree files={files} workDir={workDir} note={false} className="min-h-0 flex-1" />
        <div className="flex shrink-0 items-center gap-1 border-t border-line px-2 py-1.5">
          <span className="min-w-0 flex-1 truncate text-xs tabular-nums text-fg-subtle">{t("editor.labEnv.steps.files.limits", { n: r.files.length, max: limits.maxFiles, kb: Math.round(limits.maxFileBytes / 1024) })}</span>
          <IconButton label={t("editor.labEnv.files.uploadFiles")} icon={Upload} disabled={s.locked} onClick={() => pickFiles.current?.click()} className="size-7" />
          <IconButton label={t("editor.labEnv.files.uploadFolder")} icon={FolderUp} disabled={s.locked} onClick={() => pickFolder.current?.click()} className="size-7" />
          <input ref={pickFiles} type="file" multiple hidden onChange={(e) => { fromInput(e.target.files); e.target.value = ""; }} />
          {/* webkitdirectory picks a whole folder; each file keeps its path inside it */}
          <input ref={pickFolder} type="file" multiple hidden {...{ webkitdirectory: "" }} onChange={(e) => { fromInput(e.target.files); e.target.value = ""; }} />
        </div>
        {over ? <p className="m-0 shrink-0 bg-brand-subtle px-3 py-2 text-center text-xs font-semibold text-brand">{t("editor.labEnv.files.drop")}</p> : null}
      </div>
      <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md bg-surface shadow-xs ring-1 ring-line [&_.cm-focused::after]:!hidden">
        <WorkTabs
          files={files}
          previews={[]}
          active={files.active ? { kind: "file", path: files.active } : null}
          onActivate={(tab) => { if (tab.kind === "file") files.setActive(tab.path); }}
          onClose={(tabs) => tabs.forEach((tab) => { if (tab.kind === "file") files.close(tab.path); })}
          onReveal={(path) => files.openDir(dirName(path))}
          previewUrlOf={() => null}
        />
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line pl-3 pr-2.5">
          <PathCrumb path={files.active} locked={false} className="min-w-0 max-w-[50%] shrink-0" />
          <SaveState state={files.save} hasSaved={false} onRetry={files.retrySave} />
          <span className="flex-1" />
          {active ? <InlineSwitch id="se-file-exec-tab" label={t("editor.labEnv.recipe.files.exec")} checked={active.executable} onChange={(v) => s.edit((d) => ({ ...d, recipe: { ...recipeOf(d), files: recipeOf(d).files.map((f) => (f.path === active.path ? { ...f, executable: v } : f)) } }))} disabled={s.locked} /> : null}
        </div>
        <EditorBody files={files} />
      </div>
    </div>
    </div>
  );
}
