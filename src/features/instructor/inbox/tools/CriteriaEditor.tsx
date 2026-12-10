import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { AssignmentApi } from "@/shared/api/endpoints/learning-api";
import type { AssignmentCriterion } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { parseDecimal, score } from "../../lib/studio-format";
import { btn, field } from "../../ui/classes";

interface Row {
  key: string;
  id?: string;
  title: string;
  description: string;
  points: string;
}

interface CriteriaEditorProps {
  lessonId: string;
  criteria: AssignmentCriterion[];
  onSaved: (criteria: AssignmentCriterion[]) => void;
  onCancel: () => void;
}

let seq = 0;
const newKey = () => `new-${++seq}`;

/**
 * "Thêm tiêu chí cho đề": an inline list editor. PUT …/criteria replaces the list; a non-empty list must total 10
 * (400 CRITERIA_TOTAL_NOT_10, shown inline). Submissions already graded keep their stored scores.
 */
export function CriteriaEditor({ lessonId, criteria, onSaved, onCancel }: CriteriaEditorProps) {
  const { t, i18n } = useTranslation("studio");
  const [rows, setRows] = useState<Row[]>(() =>
    criteria.length
      ? criteria.map((c) => ({ key: c.id, id: c.id, title: c.title, description: c.description ?? "", points: String(c.maxPoints) }))
      : [{ key: newKey(), title: "", description: "", points: "" }],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kept = rows.filter((r) => r.title.trim() || r.points.trim());
  const total = kept.reduce((sum, r) => sum + (parseDecimal(r.points) ?? 0), 0);
  const invalid = kept.some((r) => {
    const p = parseDecimal(r.points);
    return !r.title.trim() || p === null || p <= 0 || p > 10 || Math.round(p * 2) !== p * 2;
  });
  const totalOk = kept.length === 0 || Math.abs(total - 10) < 1e-9;

  const update = (key: string, patch: Partial<Row>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function save() {
    if (invalid) return setError(t("grade.criteria.invalid"));
    if (!totalOk) return setError(t("grade.criteria.total10"));
    setSaving(true);
    setError(null);
    try {
      const res = await AssignmentApi.saveCriteria(lessonId, {
        criteria: kept.map((r) => ({ id: r.id, title: r.title.trim(), description: r.description.trim() || undefined, maxPoints: parseDecimal(r.points)! })),
      });
      onSaved(res.data ?? []);
    } catch (e) {
      setError(toApiError(e)?.code === "CRITERIA_TOTAL_NOT_10" ? t("grade.criteria.total10") : t("grade.criteria.failed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-2 rounded-xl bg-canvas p-3 shadow-[inset_0_0_0_1px_var(--color-line)]">
      <b className="text-[13px] font-extrabold">{t("grade.addCriteria")}</b>
      {rows.map((r, i) => (
        <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_64px_28px] items-start gap-1.5">
          <div className="grid gap-1">
            <input
              value={r.title}
              maxLength={200}
              onChange={(e) => update(r.key, { title: e.target.value })}
              placeholder={t("grade.criteria.titlePlaceholder", { n: i + 1 })}
              aria-label={t("grade.criteria.titleLabel", { n: i + 1 })}
              className={cn(field, "h-8 py-1")}
            />
            <input
              value={r.description}
              maxLength={500}
              onChange={(e) => update(r.key, { description: e.target.value })}
              placeholder={t("grade.criteria.descPlaceholder")}
              aria-label={t("grade.criteria.descLabel", { n: i + 1 })}
              className={cn(field, "h-7 py-1 text-xs")}
            />
          </div>
          <input
            value={r.points}
            inputMode="decimal"
            onChange={(e) => update(r.key, { points: e.target.value })}
            placeholder="0"
            aria-label={t("grade.criteria.pointsLabel", { n: i + 1 })}
            className={cn(field, "h-8 py-1 text-center font-bold tabular-nums")}
          />
          <button type="button" onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))} aria-label={t("grade.criteria.remove", { n: i + 1 })} className="grid size-8 place-items-center rounded-lg text-fg-subtle hover:bg-soft [&_svg]:size-3.5">
            <X />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => setRows((list) => [...list, { key: newKey(), title: "", description: "", points: "" }])} className="inline-flex min-h-6 items-center gap-1.5 justify-self-start text-xs font-bold text-brand [&_svg]:size-3.5">
        <Plus aria-hidden />
        {t("grade.criteria.addRow")}
      </button>
      <div className="flex items-center justify-between text-xs font-bold">
        <span className={cn(totalOk ? "text-ok-strong" : "text-warn-strong")} aria-live="polite">
          {t("grade.criteria.sum", { v: score(total, i18n.language) })}
        </span>
        <span className="flex gap-1.5">
          <button type="button" onClick={onCancel} className={btn("ghost", "sm")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void save()} disabled={saving} aria-busy={saving} className={btn("primary", "sm")}>{t("grade.criteria.save")}</button>
        </span>
      </div>
      {error ? <p role="alert" className="m-0 text-xs font-bold text-bad">{error}</p> : null}
    </div>
  );
}
