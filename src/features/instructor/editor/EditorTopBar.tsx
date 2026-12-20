import type { ReactNode } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Keyboard, LayoutDashboard, ListChecks, ListTree, Maximize2, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Kbd } from "./ui/Kbd";
import { AutosaveIndicator } from "./lib/AutosaveIndicator";
import type { SaveTracker } from "./lib/save-tracker";

interface EditorTopBarProps {
  title: string;
  /** "Video · Entity & quan hệ" */
  subtitle?: string;
  tracker: SaveTracker;
  onFocus: () => void;
  onKeys: () => void;
  /** only while a lesson is open and the course is editable */
  onDelete?: () => void;
  /** below 900px the tree is a drawer */
  onTree: () => void;
  /** a lesson open: back to the workbench, or on a phone to the curriculum */
  onMap?: () => void;
  backIcon?: "arrow" | "bench";
  /** phone shape D: the course pages sheet's trigger */
  pages?: ReactNode;
  /** phone shape D: the peek bar and the list replace the drawer button */
  hideTreeButton?: boolean;
  /** CozX holds the right column, so the readiness checklist and the send button open from here */
  check?: { done: number; total: number; onOpen: () => void };
}

const iconButton = "grid size-8 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 [&_svg]:size-4";

interface FocusBarProps {
  title: string;
  subtitle?: string;
  tracker: SaveTracker;
  onExit: () => void;
  onPrev?: () => void;
  onNext?: () => void;
}

/** Focus mode (ew-editor ?focus): only the lesson and a slim bar with Thoát, the save status and the previous/next lesson. */
export function FocusBar({ title, subtitle, tracker, onExit, onPrev, onNext }: FocusBarProps) {
  const { t } = useTranslation("studio");
  return (
    <div className="sticky top-0 z-10 flex h-[52px] shrink-0 items-center gap-3 border-b border-line bg-surface px-6 text-[13px] text-fg-muted max-sm:gap-2 max-sm:px-4">
      <button type="button" onClick={onExit} className="inline-flex h-[30px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 font-semibold hover:bg-soft [&_svg]:size-4">
        <ArrowLeft aria-hidden />
        {t("editor.focus.exit")}
        <Kbd className="max-sm:hidden">Esc</Kbd>
      </button>
      <b className="min-w-0 truncate font-semibold text-fg">{title}</b>
      {subtitle ? <span className="hidden truncate text-fg-subtle sm:block">{subtitle}</span> : null}
      <span className="min-w-0 flex-1" />
      <AutosaveIndicator tracker={tracker} />
      <span className="inline-flex gap-0.5">
        <button type="button" disabled={!onPrev} onClick={onPrev} aria-label={t("editor.focus.prev")} className={iconButton}><ChevronLeft aria-hidden /></button>
        <button type="button" disabled={!onNext} onClick={onNext} aria-label={t("editor.focus.next")} className={iconButton}><ChevronRight aria-hidden /></button>
      </span>
    </div>
  );
}

/** The strip above the centre: what is open, the save status, and focus mode, shortcuts and delete. */
export function EditorTopBar({ title, subtitle, tracker, onFocus, onKeys, onDelete, onTree, onMap, backIcon = "bench", pages, hideTreeButton, check }: EditorTopBarProps) {
  const { t } = useTranslation("studio");
  // 44px targets on a phone, and the way back says where it goes
  const icon = `${iconButton} max-ed:size-11`;
  const backLabel = backIcon === "bench" ? t("editor.map.workbench") : t("editor.tree.groupCurriculum");
  const BackIcon = backIcon === "bench" ? LayoutDashboard : ArrowLeft;
  return (
    <div data-ed-top className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-6 max-sm:h-auto max-sm:flex-wrap max-sm:gap-x-2 max-sm:gap-y-1 max-sm:px-4 max-sm:py-2">
      {pages}
      <button type="button" onClick={onTree} title={t("editor.tree.groupCurriculum")} hidden={hideTreeButton} className="hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[13px] font-semibold text-fg-muted hover:bg-soft max-[899px]:inline-flex [&_svg]:size-4">
        <ListTree aria-hidden />
        <span className="max-sm:sr-only">{t("editor.tree.groupCurriculum")}</span>
      </button>
      {onMap ? (
        // a breadcrumb: the way back is the parent of the lesson's name
        <span className="inline-flex shrink-0 items-center gap-1 text-fg-subtle">
          <button type="button" onClick={onMap} className="inline-flex h-8 items-center gap-1.5 rounded-sm px-1.5 text-sm font-medium text-fg-muted transition-colors duration-fast hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 max-ed:h-11 [&_svg]:size-4">
            <BackIcon aria-hidden />
            <span className="whitespace-nowrap">{backLabel}</span>
          </button>
          <ChevronRight aria-hidden className="size-4 max-sm:hidden" />
        </span>
      ) : null}
      {/* on a phone the title takes its own line under the controls */}
      <h1 className="m-0 min-w-0 truncate font-learn text-base font-semibold leading-snug tracking-normal text-fg max-sm:order-last max-sm:basis-full">{title}</h1>
      {subtitle ? <span className="hidden min-w-0 shrink truncate text-[12.5px] text-fg-subtle sm:block">{subtitle}</span> : null}
      <span className="flex-1" />
      <AutosaveIndicator tracker={tracker} />
      {check ? (
        <button type="button" onClick={check.onOpen} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-soft px-2.5 text-[13px] font-semibold text-fg hover:bg-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 max-ed:h-11 [&_svg]:size-4">
          <ListChecks aria-hidden />{t("editor.top.check")}<span className="tabular-nums text-fg-subtle">{check.done}/{check.total}</span>
        </button>
      ) : null}
      <button type="button" onClick={onFocus} aria-label={t("editor.top.focus")} title={t("editor.top.focus")} className={`${icon} max-ed:hidden`}><Maximize2 aria-hidden /></button>
      <button type="button" onClick={onKeys} aria-label={t("editor.top.keys")} title={t("editor.top.keys")} className={`${icon} max-sm:hidden`}><Keyboard aria-hidden /></button>
      {onDelete ? <button type="button" onClick={onDelete} aria-label={t("editor.top.delete")} title={t("editor.top.delete")} className={icon}><Trash2 aria-hidden /></button> : null}
    </div>
  );
}
