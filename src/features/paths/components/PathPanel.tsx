import { useState, type ReactNode } from "react";
import { BookOpen, ChevronsLeft, ChevronsRight, CircleX, Layers, Pencil, Plus, Sparkles, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import type { AgentSessionSummary, LearningPathResponse } from "@/shared/types";
import { coverCourseIds, parseServerDate, relativeWhen, shortDate, type Selection } from "../lib/paths-data";
import { PathCover } from "./PathCover";

export type CreateWay = "ai" | "template" | "manual";

interface PathPanelProps {
  paths: LearningPathResponse[];
  drafts: AgentSessionSummary[];
  covers: Map<string, { title: string; cover: string | null }>;
  selected: Selection;
  folded: boolean;
  loading: boolean;
  /** "Tuần 3/4 · về đích 28/10" for the current path, when the week plan knows it */
  currentMeta: string | null;
  onSelect: (selection: Exclude<Selection, null>) => void;
  onFold: () => void;
  onCreate: (way: CreateWay) => void;
}

type Filter = "all" | "active" | "drafts" | "history";

/** The flush list of every path (Đang học · Bản nháp · Đã học); folds to a strip of covers. */
export function PathPanel({ paths, drafts, covers, selected, folded, loading, currentMeta, onSelect, onFold, onCreate }: PathPanelProps) {
  const { t, i18n } = useTranslation("paths");
  const [filter, setFilter] = useState<Filter>("all");
  const current = paths.filter((p) => p.status === "ACTIVE" || p.status === "PENDING_PAYMENT");
  const history = paths.filter((p) => p.status === "COMPLETED" || p.status === "DROPPED");
  const coversOf = (ids: string[]) => ids.map((id) => covers.get(id)?.cover ?? null);
  const isSelected = (kind: "path" | "draft", id?: string) => selected?.kind === kind && selected.id === id;
  const show = (group: Filter) => filter === "all" || filter === group;
  const nothing = !loading && !paths.length && !drafts.length;

  const row = (key: string, active: boolean, title: string, cover: ReactNode, meta: ReactNode, extra: ReactNode, onClick: () => void) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      title={title}
      aria-current={active || undefined}
      className={cn(
        "group grid w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-soft",
        folded ? "grid-cols-[64px] justify-center p-1.5" : "grid-cols-[64px_minmax(0,1fr)]",
        active && "bg-brand-subtle shadow-[inset_3px_0_0_var(--color-brand)] hover:bg-brand-subtle",
      )}
    >
      {cover}
      {folded ? null : (
        <span className="min-w-0">
          <b className="block truncate text-[13.5px] font-extrabold leading-snug">{title}</b>
          <small className="mt-0.5 flex items-center gap-1.5 truncate whitespace-nowrap text-[11.5px] font-semibold text-fg-subtle [&_svg]:size-3 [&_svg]:shrink-0">{meta}</small>
          {extra}
        </span>
      )}
    </button>
  );

  const group = (label: string) =>
    folded ? <span key={label} className="mx-auto my-3 block h-px w-10 bg-line" /> : <span key={label} className="mx-2 mb-1.5 mt-3.5 block whitespace-nowrap text-[10.5px] font-extrabold tracking-[.08em] text-fg-subtle">{label}</span>;

  return (
    <aside aria-label={t("panel.title")} className="relative z-[2] flex min-h-0 w-full min-w-0 flex-col overflow-hidden bg-surface shadow-[1px_0_0_var(--color-line)]">
      <div className={cn("flex shrink-0 items-center gap-2 px-4 pb-2.5 pt-4", folded && "flex-col px-0")}>
        {folded ? null : <b className="min-w-0 flex-1 truncate whitespace-nowrap text-[17px] font-extrabold">{t("panel.title")}</b>}
        <button type="button" onClick={onFold} aria-label={t("panel.fold")} aria-expanded={!folded} className="grid size-[34px] min-w-6 shrink-0 place-items-center rounded-[11px] text-fg-muted hover:bg-soft [&_svg]:size-[17px]">
          {folded ? <ChevronsRight /> : <ChevronsLeft />}
        </button>
        <button type="button" onClick={() => onCreate("ai")} aria-label={t("panel.new")} className="tactile grid size-[34px] min-w-6 shrink-0 place-items-center rounded-[11px] bg-brand text-on-brand [&_svg]:size-[17px]">
          <Plus />
        </button>
      </div>
      {folded ? null : (
        <div role="tablist" className="mx-4 mb-1.5 flex shrink-0 gap-[3px] rounded-xl bg-soft p-[3px]">
          {(["all", "active", "drafts", "history"] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cn("h-[30px] min-w-6 flex-1 truncate whitespace-nowrap rounded-[9px] px-2.5 text-[11.5px] font-extrabold text-fg-muted", filter === f && "bg-surface text-fg shadow-[0_1px_3px_rgba(20,19,43,.1)]")}
            >
              {t(`panel.filters.${f}`)}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto px-2.5 pb-2.5 pt-1">
        {loading ? (
          <div aria-busy="true" aria-label={t("panel.loading")}>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-3 p-2">
                <Skeleton className="h-[46px] w-16 rounded-xl" />
                {folded ? null : <span><Skeleton className="h-3" style={{ width: 150 - i * 14 }} /><Skeleton className="mt-2 h-2.5 w-[90px]" /></span>}
              </div>
            ))}
          </div>
        ) : nothing ? (
          folded ? null : (
            <div className="mx-2 my-[18px] flex min-w-0 flex-col gap-2 rounded-[18px] bg-canvas p-[18px]">
              <PathCover covers={[]} variant="empty" />
              <b className="w-full text-sm font-extrabold">{t("panel.emptyTitle")}</b>
              <span className="w-full break-words text-[12.5px] font-semibold leading-relaxed text-fg-muted">{t("panel.emptyText")}</span>
            </div>
          )
        ) : (
          <>
            {show("active") && current.length ? group(t("panel.groups.active")) : null}
            {show("active")
              ? current.map((p) =>
                  row(
                    `p-${p.id}`,
                    isSelected("path", p.id),
                    p.title ?? "",
                    <PathCover covers={coversOf(coverCourseIds(p.items))} />,
                    p.status === "PENDING_PAYMENT" ? (
                      <span className="text-warn-strong">{t("panel.row.pending", { count: new Set((p.items ?? []).map((i) => i.courseId)).size })}</span>
                    ) : (
                      currentMeta ?? t("panel.row.activeNoDate", { done: p.completedItems ?? 0, total: p.totalItems ?? 0 })
                    ),
                    p.status === "ACTIVE" ? (
                      <span className="mt-1.5 flex items-center gap-2">
                        <i className="h-[5px] flex-1 overflow-hidden rounded-full bg-brand/15"><i className="block h-full rounded-full bg-brand" style={{ width: `${Math.round(p.currentProgress ?? 0)}%` }} /></i>
                        <em className="text-[11px] font-extrabold not-italic text-brand">{Math.round(p.currentProgress ?? 0)}%</em>
                      </span>
                    ) : null,
                    () => onSelect({ kind: "path", id: p.id! }),
                  ),
                )
              : null}
            {show("drafts") && drafts.length ? group(t("panel.groups.drafts", { count: drafts.length })) : null}
            {show("drafts")
              ? drafts.map((d) =>
                  row(
                    `d-${d.id}`,
                    isSelected("draft", d.id),
                    d.title ?? t("ws.untitled"),
                    <PathCover covers={coversOf(d.proposal.courseIds)} variant="draft" />,
                    <>
                      {d.source === "AI" ? <Sparkles /> : <Pencil />}
                      {t(d.source === "AI" ? "panel.row.draftAi" : "panel.row.draftManual", { count: d.proposal.items, when: relativeWhen(d.updatedAt, t, i18n.language) })}
                    </>,
                    null,
                    () => onSelect({ kind: "draft", id: d.id }),
                  ),
                )
              : null}
            {show("history") && history.length ? group(t("panel.groups.history", { count: history.length })) : null}
            {show("history")
              ? history.map((p) => {
                  const completed = p.status === "COMPLETED";
                  const date = shortDate(parseServerDate(completed ? p.completedAt : p.droppedAt), i18n.language);
                  const percent = Math.round(p.currentProgress ?? 0);
                  return row(
                    `h-${p.id}`,
                    isSelected("path", p.id),
                    p.title ?? "",
                    <PathCover covers={coversOf(coverCourseIds(p.items))} variant={completed ? "completed" : "dropped"} />,
                    <>
                      {completed ? <Trophy /> : <CircleX />}
                      {completed
                        ? date ? t("panel.row.completed", { date }) : t("panel.row.completedNoDate")
                        : date ? t("panel.row.droppedOn", { percent, date }) : t("panel.row.dropped", { percent })}
                    </>,
                    null,
                    () => onSelect({ kind: "path", id: p.id! }),
                  );
                })
              : null}
            {!folded && filter !== "all" && ((filter === "active" && !current.length) || (filter === "drafts" && !drafts.length) || (filter === "history" && !history.length)) ? (
              <p className="mx-2 mt-4 text-[12.5px] font-semibold text-fg-muted">{t("panel.noMatch")}</p>
            ) : null}
          </>
        )}
      </div>

      <div className={cn("flex shrink-0 flex-col gap-1.5 px-3.5 pb-3.5 pt-3 shadow-[inset_0_1px_0_var(--color-line)]", folded && "items-center px-0")}>
        {folded ? null : <small className="block shrink-0 whitespace-nowrap px-1 pb-0.5 text-[10.5px] leading-4 font-extrabold tracking-[.08em] text-fg-subtle">{t("panel.groups.create")}</small>}
        {([
          ["ai", Sparkles],
          ["template", Layers],
          ["manual", BookOpen],
        ] as const).map(([way, Icon]) => (
          <button
            key={way}
            type="button"
            title={t(`ways.${way}.title`)}
            onClick={() => onCreate(way)}
            className={cn(
              "flex min-w-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-[13px] font-bold [&_svg]:size-[15px] [&_svg]:shrink-0 [&_svg]:text-brand",
              way === "ai" ? "bg-brand-subtle text-brand" : "shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-soft",
              way === "ai" && nothing && "shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand)_25%,transparent)]",
              folded && "size-11 justify-center p-0",
            )}
          >
            <Icon />
            {folded ? null : <span className="min-w-0 truncate">{t(`ways.${way}.title`)}</span>}
          </button>
        ))}
      </div>
    </aside>
  );
}
