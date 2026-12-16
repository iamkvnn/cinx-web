import { useEffect, useRef, useState } from "react";
import { ChartColumn, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatVnd, localeOf } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { compactVnd, dayMonth, integer, monthYear, weekdayDay } from "../lib/studio-format";
import type { ChartPoint } from "./overview-data";

export type RevenueMode = "gross" | "net";

interface RevenueChartProps {
  points: ChartPoint[];
  mode: RevenueMode;
  onModeChange: (mode: RevenueMode) => void;
  revenue: "ok" | "loading" | "error";
  onRetryRevenue: () => void;
  byMonth: boolean;
  /** No revenue and no new learner in the whole period (?ovzero). */
  empty: boolean;
  days: number;
  /** "90N" / "12T" shortcuts of the empty state. */
  onPickLonger: (period: "90d" | "12m") => void;
}

const H = 280;
const L = 44;
const R = 36;
const B = 28;
const T = 12;
const GROSS = "#c7c4f3";
const NET = "#a5a1ec";
const GROSS_ON = "#4338ca";
const NET_ON = "#3730a3";
const LINE = "var(--color-pop-depth)";

/** A round axis maximum with three steps; `whole` keeps each step a whole number for counts. */
function niceMax(value: number, whole = false) {
  if (value <= 0) return 3;
  const raw = value / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw)! * power;
  return (whole ? Math.max(1, Math.ceil(step)) : step) * 3;
}

/** Gross bars with the net inside, the new-learner line, gridlines, axis labels and a hover readout (sd-studio). */
export function RevenueChart({ points, mode, onModeChange, revenue, onRetryRevenue, byMonth, empty, days, onPickLonger }: RevenueChartProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(320, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, [empty]);

  const showMoney = revenue === "ok";
  const n = Math.max(points.length, 1);
  const bw = (width - L - R) / n;
  const moneyMax = niceMax(Math.max(0, ...points.map((p) => (mode === "gross" ? p.gross : p.net))));
  const learnerMax = niceMax(Math.max(0, ...points.map((p) => p.learners)), true);
  const y = (v: number) => H - B - (v / moneyMax) * (H - B - T);
  const y2 = (v: number) => H - B - (v / learnerMax) * (H - B - T);
  const pad = Math.min(3, bw * 0.18);
  const labelEvery = Math.max(1, Math.ceil(n / 6));
  // each bucket's count holds flat across its own bar instead of sloping into the next one
  const line = points.flatMap((p, i) => [L + i * bw, L + (i + 1) * bw].map((px) => `${px.toFixed(1)},${y2(p.learners).toFixed(1)}`)).join(" ");
  const hovered = hover !== null ? points[hover] : undefined;
  const fmtLabel = (p: ChartPoint) => (byMonth ? monthYear(p.date) : dayMonth(p.date));
  const fmtReadout = (p: ChartPoint) =>
    byMonth ? new Intl.DateTimeFormat(localeOf(lang), { month: "long", year: "numeric" }).format(p.date) : weekdayDay(p.date, lang);

  const legend = (color: string, text: string, bar = false) => (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg-muted">
      <i aria-hidden className={cn("block w-2.5 rounded-[3px]", bar ? "h-[3px]" : "h-2.5")} style={{ background: color }} />
      {text}
    </span>
  );

  return (
    <section className="min-w-0 rounded-xl bg-surface shadow-[0_0_0_1px_var(--color-line)]">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-3.5">
        <h2 className="m-0 text-sm font-extrabold">{t("overview.chart.title")}</h2>
        <small className="text-xs font-medium text-fg-subtle">{byMonth ? t("overview.chart.byMonth") : t("overview.chart.byDay")}</small>
        <span className="flex-1" />
        {legend(NET, t("overview.chart.net"))}
        {mode === "gross" ? legend(GROSS, t("overview.chart.gross")) : null}
        {legend(LINE, t("overview.chart.learners"), true)}
        <span role="radiogroup" aria-label={t("overview.chart.toggle")} className="inline-flex overflow-hidden rounded-lg shadow-[inset_0_0_0_1px_var(--color-line)]">
          {(["net", "gross"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => onModeChange(m)}
              className={cn("h-7 px-2.5 text-xs font-bold", mode === m ? "bg-brand-subtle text-brand" : "text-fg-muted hover:text-fg")}
            >
              {t(m === "gross" ? "overview.chart.gross" : "overview.chart.net")}
            </button>
          ))}
        </span>
      </div>

      {empty ? (
        <div className="grid h-[280px] place-content-center justify-items-center gap-2 px-4 text-center">
          <ChartColumn aria-hidden className="size-[30px] text-line-strong" />
          <b className="text-[14.5px] font-extrabold">{t("overview.chart.emptyTitle", { days })}</b>
          <p className="m-0 mb-1 text-[12.5px] font-medium text-fg-subtle">{t("overview.chart.emptyText")}</p>
          <span className="inline-flex overflow-hidden rounded-[10px] bg-surface shadow-[inset_0_0_0_1px_var(--color-line)]">
            <button type="button" onClick={() => onPickLonger("90d")} className="h-[34px] px-3 text-[12.5px] font-bold text-fg-muted hover:text-fg">{t("overview.periods.90d")}</button>
            <button type="button" onClick={() => onPickLonger("12m")} className="h-[34px] border-l border-line px-3 text-[12.5px] font-bold text-fg-muted hover:text-fg">{t("overview.periods.12m")}</button>
          </span>
        </div>
      ) : (
        <div ref={wrapRef} className="relative px-4 pb-3.5 pt-2.5">
          {revenue === "error" ? (
            <div className="absolute left-14 top-3.5 z-[1] inline-flex max-w-[calc(100%-4.5rem)] flex-wrap items-center gap-1.5 rounded-lg bg-warn-subtle px-2.5 py-1.5 text-xs font-bold text-warn-strong [&_svg]:size-3.5">
              <TriangleAlert aria-hidden />
              {t("overview.chart.revenueError")} ·
              <button type="button" onClick={onRetryRevenue} className="inline-flex min-h-6 min-w-6 items-center justify-center px-2 font-bold text-brand hover:underline">{t("common.retry")}</button>
            </div>
          ) : null}
          {revenue === "loading" ? <Skeleton className="absolute bottom-10 left-16 right-12 top-6 opacity-60" /> : null}
          <svg
            role="img"
            aria-label={t("overview.chart.aria")}
            viewBox={`0 0 ${width} ${H}`}
            style={{ width: "100%", height: H }}
            className="block overflow-visible font-learn"
            onMouseLeave={() => setHover(null)}
          >
            {[0, 1, 2, 3].map((g) => {
              const v = (moneyMax / 3) * g;
              return (
                <g key={g}>
                  <line x1={L} x2={width - R} y1={y(v)} y2={y(v)} stroke="#ececf3" />
                  {showMoney ? (
                    <text x={L - 8} y={y(v) + 4} fontSize={11} fill="#8a89a6" textAnchor="end">{g ? compactVnd(v, t, lang) : "0"}</text>
                  ) : null}
                  <text x={width - R + 8} y={y2((learnerMax / 3) * g) + 4} fontSize={11} fill="#8a89a6">{integer((learnerMax / 3) * g, lang)}</text>
                </g>
              );
            })}
            {showMoney
              ? points.map((p, i) => {
                  const x = L + i * bw + pad;
                  const w = Math.max(1, bw - pad * 2);
                  const on = hover === i;
                  return (
                    <g key={p.key}>
                      {mode === "gross" ? <rect x={x} y={y(p.gross)} width={w} height={H - B - y(p.gross)} rx={Math.min(3, w / 3)} fill={on ? GROSS_ON : GROSS} /> : null}
                      <rect x={x} y={y(p.net)} width={w} height={H - B - y(p.net)} rx={Math.min(3, w / 3)} fill={on ? NET_ON : NET} />
                    </g>
                  );
                })
              : null}
            <polyline fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={line} />
            {hovered && hover !== null ? (
              <>
                <line x1={L + hover * bw + bw / 2} x2={L + hover * bw + bw / 2} y1={T} y2={H - B} stroke="#16143a" strokeDasharray="3 3" opacity={0.35} />
                <circle cx={L + hover * bw + bw / 2} cy={y2(hovered.learners)} r={4} fill="#fff" stroke={LINE} strokeWidth={2} />
              </>
            ) : null}
            {points.map((p, i) =>
              i % labelEvery === 0 || i === n - 1 ? (
                <text key={p.key} x={L + i * bw + bw / 2} y={H - 8} fontSize={11} fill="#8a89a6" textAnchor="middle">{fmtLabel(p)}</text>
              ) : null,
            )}
            {points.map((p, i) => (
              <rect key={`hit-${p.key}`} x={L + i * bw} y={T} width={bw} height={H - B - T} fill="transparent" onMouseEnter={() => setHover(i)} />
            ))}
          </svg>
          {hovered && hover !== null ? (
            <div
              role="status"
              className="pointer-events-none absolute top-8 min-w-44 rounded-[10px] bg-ink px-3 py-2.5 text-xs font-medium leading-normal text-white shadow-[0_10px_24px_rgba(8,7,24,.25)]"
              style={
                L + hover * bw + bw / 2 > width / 2
                  ? { right: width - (L + hover * bw) + 8 }
                  : { left: L + (hover + 1) * bw + 24 }
              }
            >
              <b className="mb-1 block text-[12.5px] font-extrabold first-letter:uppercase">{fmtReadout(hovered)}</b>
              {showMoney ? (
                <>
                  <span className="flex justify-between gap-3.5"><em className="not-italic"><i className="mr-1.5 inline-block size-2 rounded-sm" style={{ background: GROSS }} />{t("overview.chart.gross")}</em>{formatVnd(hovered.gross)}</span>
                  <span className="flex justify-between gap-3.5"><em className="not-italic"><i className="mr-1.5 inline-block size-2 rounded-sm" style={{ background: NET }} />{t("overview.chart.net")}</em>{formatVnd(hovered.net)}</span>
                </>
              ) : null}
              <span className="flex justify-between gap-3.5"><em className="not-italic"><i className="mr-1.5 inline-block size-2 rounded-sm" style={{ background: LINE }} />{t("overview.chart.learners")}</em>{integer(hovered.learners, lang)}</span>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
