import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { dayMonth, parseDay } from "../../lib/studio-format";

export interface Metric {
  key: string;
  label: string;
  value: ReactNode;
  sub: ReactNode;
  /** "up"/"down" colours the sub line (the change against the previous period); "dim" greys the value */
  tone?: "up" | "down" | "dim";
  /** a tab that drives the chart; the others are plain tiles */
  chartable: boolean;
}

interface MetricTabsProps {
  metrics: Metric[];
  /** which chartable tab drives the chart */
  selected: string;
  /** null = loading, [] = none */
  series: { date: string; value: number }[] | null;
  onSelect: (key: string) => void;
  /** formats an axis or readout value of the selected series */
  format: (value: number) => string;
  /** the selected series counts things: whole-number ticks and one flat step per day */
  counts?: boolean;
  /** replaces the chart (the not-on-sale state) */
  empty?: ReactNode;
  /** under the tabs, above the chart (the partial-error strip) */
  notice?: ReactNode;
  footer?: ReactNode;
}

const H = 240;
const R = 34;
const B = 22;
const T = 10;

/** A round axis maximum with three steps (as RevenueChart); `whole` keeps each step a whole number for counts. */
function niceMax(value: number, whole = false) {
  if (value <= 0) return 3;
  const raw = value / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw)! * power;
  return (whole ? Math.max(1, Math.ceil(step)) : step) * 3;
}

/**
 * The metric box of Tổng quan (kz-course .mt + .ch, Udemy/YouTube Performance): the chartable tabs form a tablist
 * whose selection drives the one line chart; the tiles beside them are plain text.
 */
export function MetricTabs({ metrics, selected, series, onSelect, format, counts = false, empty, notice, footer }: MetricTabsProps) {
  const { t } = useTranslation("studio");
  const tabs = metrics.filter((m) => m.chartable);
  const current = metrics.find((m) => m.key === selected);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const at = tabs.findIndex((m) => m.key === selected);
    const next = tabs[(at + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    if (next) {
      onSelect(next.key);
      document.getElementById(`metric-tab-${next.key}`)?.focus();
    }
  }

  const cell = (m: Metric, i: number) => {
    const body = (
      <>
        <small className="self-end text-[12.5px] font-medium text-fg-muted">{m.label}</small>
        <b className={cn("text-2xl font-semibold leading-none tabular-nums", m.tone === "dim" && "text-fg-subtle")}>{m.value}</b>
        <span className={cn("text-xs font-normal leading-snug text-fg-subtle tabular-nums", m.tone === "up" && "text-ok-strong", m.tone === "down" && "text-bad-strong")}>{m.sub}</span>
      </>
    );
    // label, value and sub sit on rows shared by every tile, so a wrapped label never lowers one value
    const frame = cn("row-span-3 grid grid-rows-subgrid gap-y-2 px-[18px] py-4 text-center", i > 0 && "border-l border-line max-sm:border-l-0");
    if (!m.chartable) return <div key={m.key} className={frame}>{body}</div>;
    const on = m.key === selected;
    return (
      <button
        key={m.key}
        id={`metric-tab-${m.key}`}
        type="button"
        role="tab"
        aria-selected={on}
        tabIndex={on ? 0 : -1}
        onClick={() => onSelect(m.key)}
        onKeyDown={onKeyDown}
        className={cn(frame, "hover:bg-canvas/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand/30", on && "bg-canvas/70 shadow-[inset_0_-3px_0_var(--color-brand)]", i === 0 && "rounded-tl-xl")}
      >
        {body}
      </button>
    );
  };

  return (
    <section aria-label={t("course.overview.metrics")} className="rounded-xl shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div className="grid grid-cols-4 border-b border-line max-sm:grid-cols-2">
        <div role="tablist" aria-label={t("course.overview.metrics")} className="row-span-3 grid grid-rows-subgrid" style={{ gridColumn: `span ${Math.max(1, tabs.length)}`, gridTemplateColumns: `repeat(${Math.max(1, tabs.length)}, minmax(0, 1fr))` }}>
          {tabs.map((m, i) => cell(m, i))}
        </div>
        {metrics.filter((m) => !m.chartable).map((m, i) => cell(m, tabs.length + i))}
      </div>
      {notice}
      {empty ?? (
        <LineChart series={series} format={format} counts={counts} label={current?.label ?? ""} />
      )}
      {footer}
    </section>
  );
}

function LineChart({ series, format, counts, label }: { series: { date: string; value: number }[] | null; format: (v: number) => string; counts: boolean; label: string }) {
  const { t } = useTranslation("studio");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (series === null || !series.length) {
    return (
      <div ref={wrapRef} className="px-[18px] pb-2 pt-[18px]">
        {series === null ? (
          <Skeleton className="h-[240px] rounded-[10px]" />
        ) : (
          <div className="grid h-[240px] place-content-center"><ChartNoAxesColumn aria-hidden className="size-7 text-line-strong" /></div>
        )}
      </div>
    );
  }

  const max = niceMax(Math.max(0, ...series.map((p) => p.value)), counts);
  const n = series.length;
  const x = (i: number) => (n === 1 ? 0 : (i / (n - 1)) * (width - R));
  const y = (v: number) => H - B - (v / max) * (H - B - T);
  const half = n === 1 ? 0 : (width - R) / (n - 1) / 2;
  // a count holds flat across its own day instead of sloping into the next one
  const points = counts
    ? series.flatMap((p, i) => [Math.max(0, x(i) - half), Math.min(width - R, x(i) + half)].map((px) => `${px.toFixed(1)},${y(p.value).toFixed(1)}`)).join(" ")
    : series.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const ticks = [...new Set([0, Math.round((n - 1) / 4), Math.round((n - 1) / 2), Math.round(((n - 1) * 3) / 4), n - 1])];
  const from = series[0].date;
  const to = series[n - 1].date;
  const aria = t("course.overview.chartAria", { metric: label, from: dayMonth(parseDay(from)), to: dayMonth(parseDay(to)) });

  return (
    <div ref={wrapRef} className="px-[18px] pb-2 pt-[18px]">
      <svg role="img" aria-label={aria} viewBox={`0 0 ${width} ${H}`} style={{ width: "100%", height: H }} className="block overflow-visible font-learn">
        {[0, 1, 2, 3].map((g) => {
          const v = (max / 3) * g;
          return (
            <g key={g}>
              <line x1={0} x2={width - R} y1={y(v)} y2={y(v)} stroke="var(--color-line)" />
              <text x={width - R + 8} y={y(v) + 4} fontSize={11} fill="var(--color-fg-subtle)">{g ? format(v) : "0"}</text>
            </g>
          );
        })}
        <polygon points={`0,${H - B} ${points} ${x(n - 1).toFixed(1)},${H - B}`} fill="var(--color-brand)" opacity={0.07} />
        <polyline points={points} fill="none" stroke="var(--color-brand)" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
        {ticks.map((i) => (
          <text key={i} x={x(i)} y={H - 4} fontSize={11} fill="var(--color-fg-subtle)" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>
            {dayMonth(parseDay(series[i].date))}
          </text>
        ))}
      </svg>
      {/* a table ignores the 1px box of sr-only, so a wrapper clips it */}
      <div className="sr-only">
        <table>
          <caption>{aria}</caption>
          <thead>
            <tr><th scope="col">{t("course.overview.chartDay")}</th><th scope="col">{label}</th></tr>
          </thead>
          <tbody>
            {series.map((p) => (
              <tr key={p.date}><td>{dayMonth(parseDay(p.date))}</td><td>{format(p.value)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
