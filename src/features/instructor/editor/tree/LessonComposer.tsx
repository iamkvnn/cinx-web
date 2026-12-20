import { focusOnMount } from "../lib/focus-on-mount";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { EditorLessonType } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { LESSON_KINDS } from "@/shared/lib/lesson-kinds";
import { TYPE_ICON } from "../editor-model";

interface LessonComposerProps {
  sectionId: string;
  /** Enter: the row appears at once and the lesson opens when the server has made it */
  onCreate: (title: string, type: EditorLessonType) => Promise<void>;
  /** "Dán danh sách bài" */
  onPasteList: () => void;
  onClose: () => void;
}

/** The inline "Thêm bài" box in the tree (replaces a chooser dialog): a name, the four types, Enter. */
export function LessonComposer({ sectionId, onCreate, onPasteList, onClose }: LessonComposerProps) {
  const { t } = useTranslation("studio");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<EditorLessonType>("VIDEO");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const name = title.trim();
    if (!name || busy) return;
    setBusy(true);
    await onCreate(name, type);
    onClose();
  }

  return (
    <div
      role="group"
      aria-label={t("editor.composer.label")}
      data-section={sectionId}
      className="my-1 ml-[22px] mr-1 grid gap-2 rounded-xl bg-surface p-2.5 shadow-[0_0_0_1.5px_var(--color-brand),0_6px_18px_rgba(67,56,202,.12)]"
    >
      <input
        ref={focusOnMount}
        value={title}
        maxLength={255}
        placeholder={t("editor.composer.placeholder")}
        aria-label={t("editor.lesson.title")}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            void submit();
          }
          if (e.key === "Escape") onClose();
        }}
        className="h-9 rounded-lg border-0 bg-surface px-2.5 text-[13.5px] font-medium shadow-[inset_0_0_0_1px_var(--color-line-strong)] placeholder:text-fg-subtle focus:shadow-[inset_0_0_0_1.5px_var(--color-brand)] focus:ring-0"
      />
      <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={t("editor.composer.type")}>
        {LESSON_KINDS.map((kind) => {
          const Icon = TYPE_ICON[kind];
          const on = kind === type;
          return (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setType(kind)}
              className={cn(
                "grid h-[52px] place-content-center justify-items-center gap-1 rounded-[9px] text-xs font-semibold shadow-[inset_0_0_0_1px_var(--color-line)] [&_svg]:size-4",
                on ? "bg-canvas text-brand shadow-[inset_0_0_0_1.5px_var(--color-brand)]" : "text-fg-muted hover:bg-canvas",
              )}
            >
              <Icon aria-hidden />
              {t(`editor.type.${kind}`)}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={!title.trim() || busy} onClick={() => void submit()} className={btn("primary", "sm")}>
          {busy ? t("editor.composer.adding") : t("editor.composer.add")}
        </button>
        <button type="button" onClick={onClose} className={btn("ghost", "sm")}>{t("editor.composer.close")}</button>
        <button type="button" onClick={onPasteList} className="ml-auto rounded text-xs font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30">
          {t("editor.composer.paste")}
        </button>
      </div>
    </div>
  );
}
