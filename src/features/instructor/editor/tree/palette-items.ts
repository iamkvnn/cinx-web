import { FileText, Layers, ListChecks, Plus, Send, Settings, Tag, type LucideIcon } from "lucide-react";
import type { TFunction } from "i18next";
import type { CourseCurriculumResponse } from "@/shared/types";
import { TYPE_ICON, type EditorPageKey, type FlatLesson } from "../editor-model";
import type { PaletteItem } from "./CommandPalette";

interface PaletteOptions {
  t: TFunction;
  curriculum: CourseCurriculumResponse;
  lessons: FlatLesson[];
  missing: Set<string>;
  /** the chapter of the open lesson, for "Thêm bài video vào …" */
  currentChapter: string | undefined;
  locked: boolean;
  /** how many things still block the submit; 0 when it can go */
  remaining: number;
  canSubmit: boolean;
  openLesson: (id: string) => void;
  openPage: (page: EditorPageKey) => void;
  addLesson: () => void;
  addChapter: () => void;
  startQueue: () => void;
  submit: () => void;
}

const PAGE_ICON: Record<EditorPageKey, LucideIcon> = { info: Settings, intro: FileText, price: Tag };

/** The ⌘K list: every lesson and chapter to jump to, then the actions the toolbar and keys offer. */
export function buildPaletteItems(o: PaletteOptions): PaletteItem[] {
  const { t } = o;
  const items: PaletteItem[] = [];

  for (const section of o.curriculum.sections ?? []) {
    const first = o.lessons.find((l) => l.sectionId === section.id);
    if (section.id && first) items.push({ id: `s-${section.id}`, group: "lesson", label: section.title ?? "", hint: t("editor.palette.chapter"), icon: Layers, run: () => o.openLesson(first.id) });
  }
  for (const lesson of o.lessons) {
    items.push({
      id: lesson.id,
      group: "lesson",
      label: lesson.title,
      hint: o.missing.has(lesson.id) ? `${lesson.sectionTitle} · ${t("editor.palette.missing")}` : lesson.sectionTitle,
      icon: TYPE_ICON[lesson.type],
      run: () => o.openLesson(lesson.id),
    });
  }

  if (!o.locked) {
    if (o.currentChapter || o.curriculum.sections?.length) items.push({ id: "a-lesson", group: "action", label: t("editor.palette.addVideo", { chapter: o.currentChapter ?? o.curriculum.sections?.[0]?.title ?? "" }), hint: "N", icon: Plus, run: o.addLesson });
    items.push({ id: "a-chapter", group: "action", label: t("editor.palette.addChapter"), icon: Plus, run: o.addChapter });
  }
  (["info", "intro", "price"] as const).forEach((page) => items.push({ id: `p-${page}`, group: "action", label: t(`editor.palette.page.${page}`), icon: PAGE_ICON[page], run: () => o.openPage(page) }));
  if (o.missing.size) items.push({ id: "a-queue", group: "action", label: t("editor.rail.queue"), hint: "G N", icon: ListChecks, run: o.startQueue });
  if (o.canSubmit && !o.locked) items.push({ id: "a-submit", group: "action", label: t("editor.rail.submit"), hint: o.remaining ? t("editor.palette.left", { count: o.remaining }) : undefined, icon: Send, run: o.submit });
  return items;
}
