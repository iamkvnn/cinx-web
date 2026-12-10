import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EditorLessonType } from "@/shared/types";
import { btn, field } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";
import { cn } from "@/shared/lib/utils";
import { Select, SelectItem } from "@/shared/ui/Field";
import { LESSON_KINDS } from "@/shared/lib/lesson-kinds";

interface BulkAddDialogProps {
  chapterTitle: string;
  /** creates one lesson; null when it failed (the caller has already said so) */
  onCreate: (title: string, type: EditorLessonType) => Promise<string | null>;
  onClose: () => void;
}

/** "Dán danh sách bài": one lesson per line, types chosen in the review, created in order one call each. */
export function BulkAddDialog({ chapterTitle, onCreate, onClose }: BulkAddDialogProps) {
  const { t } = useTranslation("studio");
  const [text, setText] = useState("");
  const [types, setTypes] = useState<Record<number, EditorLessonType>>({});
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);

  const titles = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const rows = titles.slice(done);

  async function submit() {
    if (!rows.length || running) return;
    setRunning(true);
    let created = done;
    for (const title of titles.slice(done)) {
      const id = await onCreate(title, types[created] ?? "VIDEO");
      if (!id) break;
      created += 1;
      setDone(created);
    }
    setRunning(false);
    if (created >= titles.length) onClose();
  }

  return (
    <StudioDialog
      title={t("editor.bulk.title", { chapter: chapterTitle })}
      closeLabel={t("common.close")}
      onClose={() => (running ? undefined : onClose())}
      className="w-[560px]"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={running} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void submit()} disabled={!rows.length || running} aria-busy={running} className={btn("primary")}>
            {running ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}
            {running ? t("editor.bulk.progress", { done, total: titles.length }) : t("editor.bulk.submit", { count: rows.length })}
          </button>
        </>
      }
    >
      <div className="grid gap-3.5 px-5 py-4">
        <p className="m-0 text-[13.5px] font-medium leading-relaxed text-fg-muted">{t("editor.bulk.hint")}</p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={running}
          rows={6}
          aria-label={t("editor.bulk.title", { chapter: chapterTitle })}
          className={cn(field, "min-h-[150px] resize-y leading-[1.9]")}
        />
        {titles.length ? (
          <div>
            <div className="mb-2 text-xs font-bold uppercase text-fg-subtle">{t("editor.bulk.review", { count: rows.length })}</div>
            <ol className="m-0 list-none p-0">
              {titles.map((title, index) =>
                index < done ? null : (
                  <li key={`${index}-${title}`} className="grid min-h-[38px] grid-cols-[22px_minmax(0,1fr)_120px] items-center gap-2.5 border-t border-line text-[13px]">
                    <span className="text-xs text-fg-subtle">{index + 1}</span>
                    <span className="truncate">{title}</span>
                    <Select
                      size="sm"
                      value={types[index] ?? "VIDEO"}
                      disabled={running}
                      onValueChange={(v) => setTypes((prev) => ({ ...prev, [index]: v as EditorLessonType }))}
                      aria-label={t("editor.composer.type")}
                      className="h-7 rounded-sm px-2 text-xs font-semibold text-fg-muted shadow-none ring-1 ring-inset ring-line"
                    >
                      {LESSON_KINDS.map((kind) => (
                        <SelectItem key={kind} value={kind}>{t(`editor.type.${kind}`)}</SelectItem>
                      ))}
                    </Select>
                  </li>
                ),
              )}
            </ol>
          </div>
        ) : null}
      </div>
    </StudioDialog>
  );
}
