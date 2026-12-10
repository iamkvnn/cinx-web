import { useState } from "react";
import { Check, Link2, Lock, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LessonApi } from "@/shared/api/endpoints/course-api";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";
import { useEditor } from "../editor-context";
import type { FlatLesson } from "../editor-model";
import { Section } from "./LessonBits";

/** Lessons that (directly or through others) require `lessonId`: choosing one of them would close a loop. */
function dependentsOf(lessons: FlatLesson[], lessonId: string) {
  const out = new Set<string>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const l of lessons) {
      if (!out.has(l.id) && l.prerequisiteIds.some((p) => p === lessonId || out.has(p))) {
        out.add(l.id);
        grew = true;
      }
    }
  }
  return out;
}

/** Điều kiện mở bài (ew-editor ?pre): chips of the lessons to finish first, and the picker. Only earlier lessons, no loops. */
export function PrerequisitesSection({ lesson }: { lesson: FlatLesson }) {
  const { t } = useTranslation("studio");
  const { courseId, lessons, locked, toasts, tracker, refreshCurriculum } = useEditor();
  const [open, setOpen] = useState(false);
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const chips = lesson.prerequisiteIds.flatMap((id) => (byId.get(id) ? [byId.get(id)!] : []));

  async function save(ids: string[]) {
    try {
      await tracker.track(`prereq-${lesson.id}`, () => LessonApi.updateLesson(courseId, lesson.sectionId, lesson.id, { title: lesson.title, prerequisiteIds: ids }));
      await refreshCurriculum();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error", action: { label: t("common.retry"), onClick: () => void save(ids) } });
    }
  }

  return (
    <Section
      icon={Lock}
      title={t("editor.pre.title")}
      info={<>{t("editor.pre.note")}. {t("editor.pre.rule")}</>}
      actions={locked ? null : <button type="button" onClick={() => setOpen(true)} className={btn("ghost", "sm")}><Plus aria-hidden />{t("editor.pre.add")}</button>}
    >
      {chips.length ? (
        <ul className="m-0 mb-2 flex list-none flex-wrap gap-1.5 p-0">
          {chips.map((chip) => (
            <li key={chip.id} className={cn("inline-flex h-[30px] items-center gap-1.5 rounded-lg bg-soft pl-2.5 pr-1.5 text-[12.5px] font-medium", "rounded-sm bg-surface pr-1 ring-1 ring-line")}>
              <Link2 aria-hidden className="size-[13px] text-fg-subtle" />
              {chip.title}
              {locked ? null : (
                <button type="button" onClick={() => void save(lesson.prerequisiteIds.filter((id) => id !== chip.id))} aria-label={t("editor.pre.remove", { title: chip.title })} className={cn("grid size-5 place-items-center rounded text-fg-subtle hover:bg-line [&_svg]:size-[13px]", "size-6 shrink-0 rounded-sm hover:bg-soft")}><X aria-hidden /></button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {chips.length ? null : <p className="m-0 text-sm text-fg-subtle">{t("editor.pre.none")}</p>}
      {open ? <PrerequisitesDialog lesson={lesson} onSave={save} onClose={() => setOpen(false)} /> : null}
    </Section>
  );
}

function PrerequisitesDialog({ lesson, onSave, onClose }: { lesson: FlatLesson; onSave: (ids: string[]) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation("studio");
  const { lessons } = useEditor();
  const [picked, setPicked] = useState(new Set(lesson.prerequisiteIds));
  const [saving, setSaving] = useState(false);
  const own = lessons.findIndex((l) => l.id === lesson.id);
  const blocked = dependentsOf(lessons, lesson.id);
  const groups = lessons.reduce<{ title: string; items: { lesson: FlatLesson; index: number }[] }[]>((acc, l, index) => {
    const last = acc[acc.length - 1];
    if (last && last.title === l.sectionTitle && last.items[0].lesson.sectionId === l.sectionId) last.items.push({ lesson: l, index });
    else acc.push({ title: l.sectionTitle, items: [{ lesson: l, index }] });
    return acc;
  }, []);

  async function done() {
    setSaving(true);
    await onSave(lessons.filter((l) => picked.has(l.id)).map((l) => l.id));
    onClose();
  }

  return (
    <StudioDialog
      title={t("editor.pre.dialogTitle", { title: lesson.title })}
      closeLabel={t("common.close")}
      onClose={onClose}
      className="w-[540px]"
      footer={
        <>
          <button type="button" onClick={onClose} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void done()} disabled={saving} className={btn("primary")}>{t("editor.pre.done")}</button>
        </>
      }
    >
      <div className="grid gap-3.5 px-5 py-4">
        <p className="m-0 text-[13.5px] font-medium text-fg-muted">{t("editor.pre.dialogText")}</p>
        <div role="group" aria-label={t("editor.pre.title")} className="max-h-[260px] overflow-y-auto rounded-[10px] shadow-[inset_0_0_0_1px_var(--color-line)]">
          {groups.map((group) => (
            <div key={`${group.title}-${group.items[0].lesson.id}`}>
              <div className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{group.title}</div>
              {group.items.map(({ lesson: l, index }) => {
                const self = l.id === lesson.id;
                const disabled = self || index > own || blocked.has(l.id);
                const on = picked.has(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={disabled}
                    onClick={() => setPicked((set) => { const next = new Set(set); if (next.has(l.id)) next.delete(l.id); else next.add(l.id); return next; })}
                    className={cn("flex min-h-[42px] w-full items-center gap-2.5 border-t border-line px-3 text-left text-[13px] first:border-t-0", disabled ? "text-fg-subtle" : "hover:bg-canvas")}
                  >
                    <span aria-hidden className={cn("grid size-[18px] shrink-0 place-items-center rounded-[5px]", on ? "bg-ok text-white" : "shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]")}>{on ? <Check className="size-[11px]" strokeWidth={3} /> : null}</span>
                    {l.title}
                    {self ? <small className="ml-auto text-xs">{t("editor.pre.self")}</small> : blocked.has(l.id) ? <small className="ml-auto text-xs">{t("editor.pre.requiresThis")}</small> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </StudioDialog>
  );
}
