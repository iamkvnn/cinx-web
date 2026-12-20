import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, ClipboardCheck, Minus, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssignmentApi } from "@/shared/api/endpoints/learning-api";
import type { AssignmentCriterion } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { score } from "../../lib/studio-format";
import { studioKeys } from "../../lib/studio-keys";
import { useEditor } from "../editor-context";
import { useAutosave } from "../lib/use-autosave";
import { inputClass } from "../ui/field-classes";
import { Section } from "./LessonBits";

interface Row {
  key: string;
  id?: string;
  title: string;
  description: string;
  points: number;
}

const criteriaDrafts = new Map<string, Row[]>();

const STEP = 0.5;
const TOTAL = 10;
let seq = 0;

/** Tiêu chí chấm (ew-editor ?asg): 0,5 steppers, a live total, saved only when the sheet adds up to 10 (or is empty). */
export function CriteriaSection({ lessonId }: { lessonId: string }) {
  const { t } = useTranslation("studio");
  const { courseId, row } = useEditor();
  const canGrade = row.myRole === "OWNER" || row.myRole === "MANAGER";
  const criteria = useQuery({
    queryKey: studioKeys.editorCriteria(courseId, lessonId),
    enabled: canGrade,
    queryFn: async () => {
      const data = (await AssignmentApi.getGrading(lessonId)).data;
      return { rows: data?.criteria ?? [], graded: data?.submissions.some((sub) => sub.score != null) ?? false };
    },
    staleTime: 60_000,
    retry: false,
  });

  if (!canGrade) {
    return <Section icon={ClipboardCheck} title={t("editor.assignment.criteria")}>{t("editor.assignment.criteriaRole")}</Section>;
  }
  if (criteria.isPending) {
    return <Section icon={ClipboardCheck} title={t("editor.assignment.criteria")}><span aria-busy className="skeleton block h-24 rounded-xl" /></Section>;
  }
  if (criteria.isError) {
    return (
      <Section icon={ClipboardCheck} title={t("editor.assignment.criteria")}>
        <div role="alert" className="flex items-center gap-2.5 text-[13px] text-fg-muted">
          {t("editor.lesson.loadFailed")}
          <button type="button" onClick={() => void criteria.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </div>
      </Section>
    );
  }
  return <CriteriaSheet key={`${lessonId}:${criteria.data.graded ? "graded" : "open"}`} lessonId={lessonId} initial={criteria.data.rows} graded={criteria.data.graded} />;
}

function CriteriaSheet({ lessonId, initial, graded }: { lessonId: string; initial: AssignmentCriterion[]; graded: boolean }) {
  const { t, i18n } = useTranslation("studio");
  const { locked: readOnly, tracker, courseId } = useEditor();
  const locked = readOnly || graded;
  const qc = useQueryClient();
  const draftKey = `${courseId}:${lessonId}`;
  const [rows, setRowsState] = useState<Row[]>(() => {
    const draft = graded ? undefined : criteriaDrafts.get(draftKey);
    return draft ?? initial.map((c) => ({ key: c.id, id: c.id, title: c.title, description: c.description ?? "", points: c.maxPoints }));
  });
  const setRows: typeof setRowsState = (next) => setRowsState((current) => {
    const value = typeof next === "function" ? next(current) : next;
    const total = value.reduce((sum, row) => sum + row.points, 0);
    const complete = value.every((row) => row.title.trim() !== "");
    const valid = (value.length === 0 || Math.abs(total - TOTAL) < 1e-9) && complete;
    if (graded || valid) criteriaDrafts.delete(draftKey);
    else criteriaDrafts.set(draftKey, value);
    return value;
  });
  useEffect(() => {
    if (!graded) return;
    criteriaDrafts.delete(draftKey);
  }, [draftKey, graded]);
  const total = rows.reduce((sum, r) => sum + r.points, 0);
  const complete = rows.every((r) => r.title.trim() !== "");
  const sumOk = rows.length === 0 || Math.abs(total - TOTAL) < 1e-9;

  useAutosave({
    id: `criteria-${lessonId}`,
    value: rows.map((r) => [r.title.trim(), r.description.trim(), r.points]),
    tracker,
    enabled: sumOk && complete && !locked,
    invalid: !locked && (!sumOk || !complete),
    save: async () => {
      const res = await AssignmentApi.saveCriteria(lessonId, { criteria: rows.map((r) => ({ id: r.id, title: r.title.trim(), description: r.description.trim() || undefined, maxPoints: r.points })) });
      const saved = res.data ?? [];
      qc.setQueryData(studioKeys.editorCriteria(courseId, lessonId), { rows: saved, graded });
      void qc.invalidateQueries({ queryKey: studioKeys.grading(lessonId) });
      // keep the server's ids so the next save updates the same criteria
      const ids = new Map(rows.map((row, index) => [row.key, saved[index]?.id]));
      setRows((cur) => cur.map((row) => ({ ...row, id: ids.get(row.key) ?? row.id })));
      criteriaDrafts.delete(draftKey);
    },
  });

  const patch = (key: string, change: Partial<Row>) => setRows((cur) => cur.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const bump = (r: Row, delta: number) => patch(r.key, { points: Math.min(TOTAL, Math.max(STEP, r.points + delta)) });

  return (
    <Section
      icon={ClipboardCheck}
      title={t("editor.assignment.criteria")}
      info={t("editor.assignment.criteriaNote")}
      actions={locked ? null : <button type="button" onClick={() => setRows((cur) => [...cur, { key: `n${++seq}`, title: "", description: "", points: 1 }])} className={btn("ghost", "sm")}><Plus aria-hidden />{t("editor.assignment.addCriterion")}</button>}
    >
      {graded ? <p className="text-sm text-fg-muted">{t("editor.assignment.criteriaLocked")}</p> : null}
      <ul className="m-0 list-none p-0">
        {rows.map((r, i) => (
          <li key={r.key} className={cn("grid min-h-[52px] grid-cols-[minmax(0,1fr)_150px_32px] items-center gap-3 border-t border-line py-1.5 max-sm:grid-cols-[minmax(0,1fr)_auto]", "@max-md:grid-cols-[minmax(0,1fr)_auto] @max-md:[&>span:first-child]:col-span-2")}>
            <span className="grid min-w-0 gap-1">
              <input value={r.title} maxLength={200} disabled={locked} onChange={(e) => patch(r.key, { title: e.target.value })} placeholder={t("editor.assignment.criterionTitle", { n: i + 1 })} aria-label={t("editor.assignment.criterionTitleLabel", { n: i + 1 })} className={inputClass(r.title.trim() === "" && rows.length > 0 && !complete, "min-h-9 py-1.5")} />
              <input value={r.description} maxLength={500} disabled={locked} onChange={(e) => patch(r.key, { description: e.target.value })} placeholder={t("editor.assignment.criterionDescription")} aria-label={t("editor.assignment.criterionDescriptionLabel", { n: i + 1 })} className="h-6 border-0 bg-transparent p-0 text-xs text-fg-subtle placeholder:text-fg-subtle focus:ring-0" />
            </span>
            <span className="inline-flex items-center justify-self-end overflow-hidden rounded-[9px] shadow-[inset_0_0_0_1px_var(--color-line-strong)]" role="group" aria-label={t("editor.assignment.criterionPoints", { n: i + 1 })}>
              <button type="button" disabled={locked || r.points <= STEP} onClick={() => bump(r, -STEP)} aria-label={t("editor.assignment.less", { n: i + 1 })} className="grid size-[30px] place-items-center text-fg-muted hover:bg-soft disabled:opacity-40 [&_svg]:size-3.5"><Minus aria-hidden /></button>
              <b className="min-w-12 border-x border-line text-center text-sm font-bold leading-[30px] tabular-nums" aria-live="polite">{score(r.points, i18n.language)}</b>
              <button type="button" disabled={locked || r.points >= TOTAL} onClick={() => bump(r, STEP)} aria-label={t("editor.assignment.more", { n: i + 1 })} className="grid size-[30px] place-items-center text-fg-muted hover:bg-soft disabled:opacity-40 [&_svg]:size-3.5"><Plus aria-hidden /></button>
            </span>
            {locked ? <span /> : <button type="button" onClick={() => setRows((cur) => cur.filter((x) => x.key !== r.key))} aria-label={t("editor.assignment.removeCriterion", { n: i + 1 })} className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-bad [&_svg]:size-4"><Trash2 aria-hidden /></button>}
          </li>
        ))}
      </ul>
      {rows.length ? (
        <div role="status" className={cn("flex items-center gap-2.5 border-t border-line pt-2.5 text-[13px] font-medium", !sumOk && "text-bad")}>
          {sumOk ? t("editor.assignment.total") : t("editor.assignment.totalWrong", { n: score(total, i18n.language) })}
          <span className="flex-1" />
          {sumOk ? <><b className="text-base font-bold tabular-nums">{score(total, i18n.language)}</b> / {TOTAL}<CircleCheck aria-hidden className="size-4 text-ok" /></> : null}
        </div>
      ) : null}
    </Section>
  );
}
