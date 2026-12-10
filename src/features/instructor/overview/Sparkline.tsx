/** A tiny trend line (KPI cells). Decorative: the number next to it carries the meaning. */
export function Sparkline({ values, color, width = 96, height = 36, fill = true }: { values: number[]; color: string; width?: number; height?: number; fill?: boolean }) {
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values.map((v, i) => [(i / (values.length - 1)) * width, height - 3 - ((v - min) / (max - min || 1)) * (height - 8)]);
  const line = points.map((p) => p.map((x) => x.toFixed(1)).join(",")).join(" ");
  return (
    <svg aria-hidden viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ width, height }} className="shrink-0">
      {fill ? <polygon points={`0,${height} ${line} ${width},${height}`} fill={color} opacity={0.1} /> : null}
      <polyline points={line} fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
