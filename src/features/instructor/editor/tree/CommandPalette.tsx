import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Search, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Kbd } from "../ui/Kbd";
import { fold } from "../editor-model";

export interface PaletteItem {
  id: string;
  group: "lesson" | "action";
  label: string;
  /** the chapter of a lesson, a key or a count of an action */
  hint?: string;
  icon: LucideIcon;
  run: () => void;
}

const LESSON_LIMIT = 8;

/** ⌘K combobox over lessons, chapters and actions. */
export function CommandPalette({ items, onClose }: { items: PaletteItem[]; onClose: () => void }) {
  const { t } = useTranslation("studio");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  const needle = fold(query.trim());
  const match = (item: PaletteItem) => !needle || fold(`${item.label} ${item.hint ?? ""}`).includes(needle);
  const lessons = items.filter((i) => i.group === "lesson" && match(i)).slice(0, needle ? 12 : LESSON_LIMIT);
  const actions = items.filter((i) => i.group === "action" && match(i));
  const shown = [...lessons, ...actions];
  const current = Math.min(active, Math.max(0, shown.length - 1));

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  function run(item: PaletteItem | undefined) {
    if (!item) return;
    onClose();
    item.run();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(shown.length ? (current + 1) % shown.length : 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(shown.length ? (current - 1 + shown.length) % shown.length : 0);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(shown[current]);
    } else if (e.key === "Tab") {
      e.preventDefault();
    }
  }

  const row = (item: PaletteItem, index: number) => {
    const Icon = item.icon;
    return (
      <div
        key={item.id}
        id={`${listId}-${index}`}
        role="option"
        tabIndex={-1}
        aria-selected={index === current}
        data-index={index}
        onMouseMove={() => setActive(index)}
        onClick={() => run(item)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          e.stopPropagation();
          run(item);
        }}
        className={cn("mx-2 flex h-[42px] cursor-pointer items-center gap-3 rounded-[9px] px-2.5 text-[13.5px] font-medium", index === current && "bg-canvas")}
      >
        <Icon aria-hidden className="size-4 shrink-0 text-fg-subtle" />
        <span className="min-w-0 truncate">{item.label}</span>
        {item.hint ? <small className="ml-auto shrink-0 pl-3 text-xs font-medium text-fg-subtle">{item.hint}</small> : null}
        {index === current ? <Kbd className="shrink-0">↵</Kbd> : null}
      </div>
    );
  };

  return createPortal(
    <div role="presentation" className="fixed inset-0 z-modal bg-[rgba(12,11,30,.38)] font-learn" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={t("editor.palette.label")} className="mx-auto mt-[14vh] w-[620px] max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl bg-surface text-fg shadow-[0_24px_70px_rgba(20,19,43,.35)]">
  <div role="presentation" onKeyDown={onKeyDown} className="contents">
        <div className="flex h-[54px] items-center gap-3 border-b border-line px-[18px]">
          <Search aria-hidden className="size-[18px] text-fg-subtle" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={shown.length ? `${listId}-${current}` : undefined}
            aria-autocomplete="list"
            placeholder={t("editor.palette.placeholder")}
            aria-label={t("editor.palette.placeholder")}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[15px] font-medium text-fg placeholder:text-fg-subtle focus:ring-0"
          />
        </div>
        <div ref={listRef} id={listId} role="listbox" aria-label={t("editor.palette.label")} className="max-h-[52vh] overflow-y-auto pb-2">
          {lessons.length ? <div className="px-[18px] pb-1 pt-2.5 text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{t("editor.palette.lessons")}</div> : null}
          {lessons.map((item, i) => row(item, i))}
          {actions.length ? <div className="px-[18px] pb-1 pt-2.5 text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle">{t("editor.palette.actions")}</div> : null}
          {actions.map((item, i) => row(item, lessons.length + i))}
          {shown.length === 0 ? <p className="m-0 px-[18px] py-6 text-center text-[13px] font-medium text-fg-subtle">{t("editor.palette.none")}</p> : null}
        </div>
        <div className="flex gap-3.5 border-t border-line bg-canvas px-[18px] py-2.5 text-xs font-medium text-fg-subtle">
          <span className="inline-flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd>{t("editor.palette.choose")}</span>
          <span className="inline-flex items-center gap-1"><Kbd>↵</Kbd>{t("editor.palette.open")}</span>
          <span className="inline-flex items-center gap-1"><Kbd>Esc</Kbd>{t("editor.palette.close")}</span>
  </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
