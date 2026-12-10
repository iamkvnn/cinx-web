import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { ActivitySummary } from "@/shared/types/my-learning";
import { Heatmap, type HeatmapDay } from "@/shared/ui/Heatmap";

/** The summary as the API sends it, plus the older days a preview or a later API may add. */
export type ActivityWithHistory = ActivitySummary & { history?: HeatmapDay[] };

/**
 * Achievements: a study calendar. The API only returns this week, so older days come from an optional `history`
 * (preview fixtures, the demo build); the week always overrides it. The grid is a year on desktop and scrolls on a phone.
 */
export function StudyHeatmap({ summary }: { summary: ActivityWithHistory | null | undefined }) {
  const { t } = useTranslation("myLearning");
  const days = useMemo(() => {
    const merged = new Map((summary?.history ?? []).map((d) => [d.date, d.seconds]));
    for (const d of summary?.days ?? []) merged.set(d.date, d.seconds);
    return [...merged].map(([date, seconds]) => ({ date, seconds }));
  }, [summary]);
  const active = days.filter((d) => d.seconds > 0).length;
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-xl bg-surface p-5 shadow-sm">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="m-0 text-lg font-extrabold text-fg">{t("heatmap.title")}</h3>
        <span className="text-sm font-semibold text-fg-muted">{t("heatmap.summary", { count: active })}</span>
      </header>
      <Heatmap days={days} aria-label={t("heatmap.label")} />
    </section>
  );
}
