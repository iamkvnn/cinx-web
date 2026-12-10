import { withMarkers } from "@/shared/lib/lab-markers";
import type { LabDraftFile, LabFileRole } from "@/shared/types/lab-project";
import { copyPath, newFile, starterOf, withRole } from "./model";
import type { LabProjectSession } from "./use-lab-project-studio";

/** Every change the author makes to the files, as one place the panes share. */
export function useFileOps(s: LabProjectSession) {
  const set = (path: string, fn: (f: LabDraftFile) => LabDraftFile) => s.edit((d) => ({ ...d, files: d.files.map((f) => (f.path === path ? fn(f) : f)) }));
  const files = () => s.content?.files ?? [];
  return {
    solution: (path: string, text: string) => set(path, (f) => ({ ...f, solution: text })),
    starter: (path: string, text: string) => set(path, (f) => ({ ...f, starter: text, starterEdited: true })),
    /** "Sửa tay": the starter the learner sees is now the author's own text, beginning with what was derived. */
    takeOver: (path: string) => set(path, (f) => ({ ...f, starter: starterOf(f), starterEdited: true })),
    regenerate: (path: string) => set(path, (f) => ({ ...f, starterEdited: false })),
    role: (path: string, role: LabFileRole) => set(path, (f) => withRole(f, role)),
    markers: (path: string) => set(path, (f) => ({ ...f, solution: withMarkers(f.solution, f.path) })),
    add: (path: string, role?: LabFileRole) => s.edit((d) => ({ ...d, files: [...d.files, newFile(path, role)] })),
    rename: (from: string, to: string) => set(from, (f) => ({ ...f, path: to })),
    /** A folder renamed: every file under it moves with it. */
    renameDir: (from: string, to: string) => s.edit((d) => ({ ...d, files: d.files.map((f) => (f.path.startsWith(`${from}/`) ? { ...f, path: `${to}/${f.path.slice(from.length + 1)}` } : f)) })),
    /** A copy beside the original; returns its path. */
    duplicate: (path: string): string | null => {
      const src = files().find((f) => f.path === path);
      if (!src) return null;
      const to = copyPath(path, files());
      s.edit((d) => ({ ...d, files: [...d.files, { ...src, path: to }] }));
      return to;
    },
    /** Removes the files and hands them back, so the toast can put them where they were. */
    remove: (paths: string[]): LabDraftFile[] => {
      const gone = files().filter((f) => paths.includes(f.path));
      s.edit((d) => ({ ...d, files: d.files.filter((f) => !paths.includes(f.path)) }));
      return gone;
    },
    restore: (gone: LabDraftFile[]) => s.edit((d) => ({ ...d, files: [...d.files, ...gone.filter((g) => !d.files.some((f) => f.path === g.path))] })),
  };
}
export type FileOps = ReturnType<typeof useFileOps>;
