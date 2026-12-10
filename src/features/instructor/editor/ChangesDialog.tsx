import type { ReactNode } from "react";
import { RefreshCw, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { DraftChanges, LessonChangeKind } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../ui/classes";
import { StudioDialog } from "../ui/StudioDialog";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { useDraftChanges } from "./editor-data";
import { localeOf } from "@/shared/i18n";

interface ChangesDialogProps {
  courseId: string;
  /** hidden for an EDITOR, who cannot submit */
  canSubmit: boolean;
  onSubmit: () => void;
  onClose: () => void;
}

const TAG = {
  new: "bg-ok-subtle text-ok-strong",
  mod: "bg-warn-subtle text-warn-strong",
  del: "bg-bad-subtle text-bad",
} as const;

function Row({ tag, children, sub }: { tag: keyof typeof TAG; children: ReactNode; sub?: ReactNode }) {
  const { t } = useTranslation("studio");
  return (
    <div className="grid min-h-11 grid-cols-[54px_minmax(0,1fr)] items-center gap-3 border-t border-line text-[13px] leading-snug">
      <span className={cn("inline-flex h-[22px] items-center justify-center rounded-md text-xs font-bold", TAG[tag])}>{t(`editor.diff.tag.${tag}`)}</span>
      <span className="min-w-0 py-1.5">
        {children}
        {sub ? <small className="block text-xs text-fg-subtle">{sub}</small> : null}
      </span>
    </div>
  );
}

const CHANGE_KEY: Record<LessonChangeKind, string> = { TITLE: "title", DURATION: "duration", PREVIEW: "preview", PREREQUISITES: "prerequisites", MOVED: "moved", REORDERED: "reordered" };
const text = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : Array.isArray(v) ? v.join(", ") : typeof v === "number" ? v.toLocaleString(localeOf()) : String(v));

/** "Thay đổi so với bản đang bán" (ew-editor ?diff): price, then the curriculum by lesson; content goes live at once, so it is not here. */
export function ChangesDialog({ courseId, canSubmit, onSubmit, onClose }: ChangesDialogProps) {
  const { t } = useTranslation("studio");
  const changes = useDraftChanges(courseId, true);
  const d: DraftChanges | null | undefined = changes.data;
  const price = d?.course.filter((c) => c.field === "price" || c.field === "discountedPrice") ?? [];
  const other = d?.course.filter((c) => c.field !== "price" && c.field !== "discountedPrice") ?? [];
  const added = (d?.sections.added.length ?? 0) + (d?.lessons.added.length ?? 0);
  const changed = (d?.lessons.changed.length ?? 0) + (d?.sections.renamed.length ?? 0) + (d?.sections.moved.length ?? 0);
  const removed = (d?.sections.removed.length ?? 0) + (d?.lessons.removed.length ?? 0);
  const empty = d && !price.length && !other.length && !added && !changed && !removed;

  const groupTitle = "m-0 mb-1 text-xs font-semibold uppercase tracking-[.06em] text-fg-subtle";
  const field = (c: { field: string; before: unknown; after: unknown }) => (
    <Row key={c.field} tag="mod">{t(`editor.diff.field.${c.field}`, { defaultValue: c.field })}: <s className="text-fg-subtle">{text(c.before)}</s> → <b className="font-semibold">{text(c.after)}</b></Row>
  );

  return (
    <StudioDialog
      title={t("editor.diff.title")}
      closeLabel={t("common.close")}
      onClose={onClose}
      className="w-[560px]"
      footer={
        <>
          <button type="button" onClick={onClose} className={btn("ghost")}>{t("common.close")}</button>
          {canSubmit ? <button type="button" onClick={onSubmit} className={btn("primary")}><Send aria-hidden />{t("editor.submit.update")}</button> : null}
        </>
      }
    >
      <div className="grid gap-[18px] px-5 py-4">
        {changes.isPending ? (
          <div aria-busy className="grid gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11" />)}</div>
        ) : changes.isError ? (
          <div role="alert" className="flex items-center gap-2.5 text-[13.5px] text-fg-muted">
            {t("editor.diff.failed")}
            <button type="button" onClick={() => void changes.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
          </div>
        ) : !d || !d.hasLiveVersion || empty ? (
          <p className="m-0 text-[13.5px] font-medium text-fg-muted">{t("editor.diff.none")}</p>
        ) : (
          <>
            {price.length ? <section><h4 className={groupTitle}>{t("editor.diff.price")}</h4>{price.map(field)}</section> : null}
            {other.length ? <section><h4 className={groupTitle}>{t("editor.tree.groupCourse")}</h4>{other.map(field)}</section> : null}
            {added || changed || removed ? (
              <section>
                <h4 className={groupTitle}>{t("editor.diff.curriculum", { a: added, c: changed, r: removed })}</h4>
                {d.sections.added.map((s) => <Row key={`sa-${s.sectionId ?? s.id ?? s.title}`} tag="new" sub={t("editor.diff.chapter")}>{s.title}</Row>)}
                {d.lessons.added.map((l) => <Row key={`la-${l.lessonId}`} tag="new" sub={`${l.sectionTitle} · ${t(`editor.type.${l.type}`)}`}>{l.title}</Row>)}
                {d.sections.renamed.map((s) => <Row key={`sr-${s.sectionId ?? s.id ?? s.title}`} tag="mod" sub={t("editor.diff.renamed")}>{s.title}</Row>)}
                {d.sections.moved.map((s) => <Row key={`sm-${s.sectionId ?? s.id ?? s.title}`} tag="mod" sub={t("editor.diff.chapterMoved")}>{s.title}</Row>)}
                {d.lessons.changed.map((l) => <Row key={`lc-${l.lessonId}`} tag="mod" sub={l.changes.map((c) => t(`editor.diff.change.${CHANGE_KEY[c]}`)).join(" · ")}>{l.title}</Row>)}
                {d.sections.removed.map((s) => <Row key={`sd-${s.sectionId ?? s.id ?? s.title}`} tag="del" sub={t("editor.diff.chapter")}><s className="text-fg-subtle">{s.title}</s></Row>)}
                {d.lessons.removed.map((l) => <Row key={`ld-${l.lessonId}`} tag="del" sub={`${l.sectionTitle} · ${t(`editor.type.${l.type}`)}`}><s className="text-fg-subtle">{l.title}</s></Row>)}
              </section>
            ) : null}
            <p className="m-0 text-[12.5px] font-medium leading-relaxed text-fg-subtle">{t("editor.diff.liveNote")}</p>
          </>
        )}
      </div>
    </StudioDialog>
  );
}
