import { useState } from "react";
import { Bookmark, BookmarkPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CommentTemplateKind } from "@/shared/types";
import { useToastStore } from "@/shared/stores/toast-store";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { chip } from "../../ui/classes";
import { useCommentTemplates, useSaveTemplate } from "../inbox-data";

interface TemplatesProps {
  kind: CommentTemplateKind;
  /** the text "Lưu làm mẫu" would save */
  current: string;
  onInsert: (content: string) => void;
}

function useSave(kind: CommentTemplateKind) {
  const { t } = useTranslation("studio");
  const addToast = useToastStore((s) => s.addToast);
  const save = useSaveTemplate(kind);
  return {
    pending: save.isPending,
    run: (content: string) =>
      save.mutate(content, {
        onSuccess: () => addToast(t("templates.saved"), "success"),
        onError: () => addToast(t("templates.saveFailed"), "error"),
      }),
  };
}

const preview = (text: string) => (text.length > 42 ? `${text.slice(0, 40)}…` : text);

/** The grading sheet's inline template chips plus "Lưu làm mẫu" (sg-studio .tpls). */
export function TemplateChips({ kind, current, onInsert }: TemplatesProps) {
  const { t } = useTranslation("studio");
  const templates = useCommentTemplates(kind);
  const save = useSave(kind);
  return (
    <div className="flex flex-wrap gap-1.5">
      {(templates.data ?? []).slice(0, 6).map((tpl) => (
        <button key={tpl.id} type="button" title={tpl.content} onClick={() => onInsert(tpl.content)} className={chip(false)}>
          {preview(tpl.content)}
        </button>
      ))}
      <button type="button" disabled={!current.trim() || save.pending} onClick={() => save.run(current)} className={chip(false, "border-dashed shadow-[inset_0_0_0_1px_var(--color-line-strong)] disabled:opacity-50")}>
        <BookmarkPlus aria-hidden />
        {t("templates.save")}
      </button>
    </div>
  );
}

/** "Nhận xét mẫu" as a popover (questions composer, review reply). */
export function TemplatePopover({ kind, current, onInsert }: TemplatesProps) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const templates = useCommentTemplates(kind);
  const save = useSave(kind);
  const list = templates.data ?? [];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={chip(open, "h-[30px] px-2.5")}>
        <Bookmark aria-hidden />
        {t("templates.title")}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-[340px] rounded-[14px] border-line p-2 font-learn shadow-[0_18px_50px_-12px_rgba(20,20,40,.28)]">
        <div className="mx-1.5 mb-1 mt-1 text-[11px] font-extrabold uppercase tracking-[.06em] text-fg-subtle">{t("templates.title")}</div>
        {list.length ? (
          <div className="max-h-64 overflow-y-auto">
            {list.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onInsert(tpl.content);
                  setOpen(false);
                }}
                className="block w-full rounded-lg px-2 py-2 text-left text-[13px] font-medium leading-snug text-fg hover:bg-soft"
              >
                <span className="line-clamp-2">{tpl.content}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="m-0 px-2 py-2 font-learn text-[12.5px] font-medium text-fg-subtle">{templates.isPending ? t("common.loading") : t("templates.empty")}</p>
        )}
        <button
          type="button"
          disabled={!current.trim() || save.pending}
          onClick={() => save.run(current)}
          className="mt-1 flex w-full items-center gap-1.5 rounded-lg border-t border-line px-2 pt-2.5 pb-1.5 text-left text-xs font-bold text-brand disabled:text-fg-subtle [&_svg]:size-3.5"
        >
          <BookmarkPlus aria-hidden />
          {t("templates.saveCurrent")}
        </button>
      </PopoverContent>
    </Popover>
  );
}
