import { Braces, FileCode, FileJson, FileText, FlaskConical, Lock, Package, Settings2 } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { baseName, type ProjectFile } from "./model";

const tone = (file: ProjectFile) => (file.role === "VISIBLE_TEST" ? "text-ai" : file.role === "EDITABLE" ? "text-brand" : "text-fg-subtle");

function Glyph({ file }: { file: ProjectFile }) {
  const cls = cn("size-4", tone(file));
  const name = baseName(file.path);
  if (file.role === "VISIBLE_TEST") return <FlaskConical className={cls} />;
  if (name === "package.json") return <Package className={cls} />;
  if (file.role === "STACK") return <Settings2 className={cls} />;
  if (name.endsWith(".json")) return <FileJson className={cls} />;
  if (/\.(md|txt)$/.test(name)) return <FileText className={cls} />;
  if (/\.(css|html)$/.test(name)) return <Braces className={cls} />;
  return <FileCode className={cls} />;
}

/** A file's icon by its kind, a small lock over the corner when learners cannot edit it. */
export function FileIcon({ file, className, lock = true }: { file: ProjectFile; className?: string; lock?: boolean }) {
  const locked = lock && file.role !== "EDITABLE";
  return (
    <span aria-hidden className={cn("relative grid size-4 shrink-0 place-items-center", className)}>
      <Glyph file={file} />
      {locked ? <Lock strokeWidth={3} className="absolute -bottom-1 -right-1 size-2.5 rounded-full bg-surface text-fg-muted" /> : null}
    </span>
  );
}
