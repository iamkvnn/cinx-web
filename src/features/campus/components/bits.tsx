import { cn } from "@/shared/lib/utils";

/** A countdown ring around the seconds left. */
export function CountdownRing({ left, total, size = 44, urgent, className }: { left: number; total: number; size?: number; urgent?: boolean; className?: string }) {
  const r = size / 2 - 4, c = 2 * Math.PI * r;
  const secs = Math.ceil(left);
  return (
    <span className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={4} className="stroke-line" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={4} strokeLinecap="round"
          className={cn("campus-ring", urgent ? "stroke-bad" : "stroke-brand")}
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, left / total)))}
        />
      </svg>
      <b className={cn("absolute text-sm tabular-nums", urgent ? "text-bad-strong" : "text-fg")}>{secs}</b>
    </span>
  );
}

/** A stack of up to four people as initials on their avatar colours, then "+n". */
export function FaceStack({ people, extra, className }: { people: { name: string; color: string }[]; extra?: number; className?: string }) {
  return (
    <span className={cn("flex items-center", className)}>
      {people.slice(0, 4).map((p, i) => (
        <span key={`${p.name}${i}`} title={p.name} className="-ml-1.5 grid size-6 place-items-center rounded-full text-xs font-bold text-ink ring-2 ring-surface first:ml-0" style={{ background: `color-mix(in srgb, ${p.color} 38%, white)` }}>
          {p.name.split(/\s+/).pop()?.[0]}
        </span>
      ))}
      {extra ? <span className="-ml-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-soft px-1.5 text-xs font-bold text-fg-muted ring-2 ring-surface">+{extra}</span> : null}
    </span>
  );
}

