import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

export interface PathStop {
  courseId: string;
  title: string;
  thumbnailUrl?: string | null;
}

interface PathTrackProps {
  stops: PathStop[];
  /** compact: K3 header (720×320, collapses above `maxVisible`). wide: path page (1400×330, never collapses). */
  size?: "compact" | "wide";
  /** Compact only. Above it: first 2 · "+N" · last 2, and "+N" opens a list of the middle stops. */
  maxVisible?: number;
  /** Stops the viewer owns: a check and "ĐÃ CÓ". */
  ownedIds?: Set<string>;
  /** Wide only: above this many stops, labels alternate above/below the ring. */
  alternateLabelsAfter?: number;
  /** Draw-in and the travelling dot; the caller passes false under reduced motion. */
  animate?: boolean;
  className?: string;
}

const GEOMETRY = {
  compact: { w: 720, h: 320, road: "M50 240 C 180 240, 210 60, 360 60 S 560 250, 680 90", start: 0.02, span: 0.95 },
  wide: { w: 1400, h: 330, road: "M40 250 C 200 250, 230 80, 420 80 S 640 260, 820 240 S 1060 70, 1360 110", start: 0.03, span: 0.92 },
} as const;

type Shown = { kind: "stop"; stop: PathStop; index: number } | { kind: "more"; stops: { stop: PathStop; index: number }[] };

/** The logo's curve with the path's courses as stops (K3 header and the path page). */
export function PathTrack({ stops, size = "compact", maxVisible = 5, ownedIds, alternateLabelsAfter = 8, animate = true, className }: PathTrackProps) {
  const { t } = useTranslation("catalog");
  const geo = GEOMETRY[size];
  const wide = size === "wide";
  const dense = wide && stops.length > alternateLabelsAfter;
  const boxRef = useRef<HTMLDivElement>(null);
  const roadRef = useRef<SVGPathElement>(null);
  const [points, setPoints] = useState<{ x: number; y: number }[]>([]);
  const [length, setLength] = useState(0);
  const [open, setOpen] = useState(false);

  const all = stops.map((stop, index) => ({ stop, index }));
  const shown: Shown[] =
    !wide && all.length > maxVisible
      ? [
          { kind: "stop", ...all[0] },
          { kind: "stop", ...all[1] },
          { kind: "more", stops: all.slice(2, -2) },
          { kind: "stop", ...all[all.length - 2] },
          { kind: "stop", ...all[all.length - 1] },
        ]
      : all.map((item) => ({ kind: "stop", ...item }));
  const fractions = shown.map((_, j) => (shown.length === 1 ? 0.5 : geo.start + (j / (shown.length - 1)) * geo.span));
  const fractionKey = fractions.join(",");

  // Stops sit on the curve at fixed fractions of its length; re-measured when the box resizes.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const road = roadRef.current;
    if (!box || !road) return;
    const total = road.getTotalLength();
    setLength(total);
    const place = () => {
      const { width, height } = box.getBoundingClientRect();
      setPoints(fractionKey.split(",").map((f) => {
        const pt = road.getPointAtLength(total * Number(f));
        return { x: (pt.x * width) / geo.w, y: (pt.y * height) / geo.h };
      }));
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => observer.disconnect();
  }, [fractionKey, geo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  const tag = (index: number) => (index === 0 ? t("hero.start") : index === stops.length - 1 ? t("hero.goal") : t("hero.step", { n: index + 1 }));
  const delay = (j: number) => (animate ? { animation: `cinx-stop-pop .5s cubic-bezier(.2,1.4,.3,1) ${(0.15 + fractions[j] * 1.6).toFixed(2)}s both` } : undefined);
  const labelClass = cn(
    "rounded-[10px] bg-surface px-2.5 py-1.5 text-center text-xs font-extrabold leading-tight text-fg shadow-[0_4px_14px_rgba(20,19,43,.12),0_0_0_1px_var(--color-line)]",
    dense ? "line-clamp-3 w-max max-w-[132px]" : wide ? "w-max max-w-[170px]" : "max-w-[160px] truncate whitespace-nowrap",
  );

  // The curve is drawn for a fixed canvas; in a narrow column its labels collide, so the stops become a plain list.
  const curveFrom = wide ? "hidden @3xl:block" : "hidden @2xl:block";
  const listUntil = wide ? "@3xl:hidden" : "@2xl:hidden";

  return (
    <div className={cn("@container", className)}>
    <ol className={cn("m-0 grid list-none grid-cols-1 gap-2.5 p-0", listUntil)}>
      {all.map(({ stop, index }) => {
        const owned = ownedIds?.has(stop.courseId) ?? false;
        const label = owned ? t("hero.owned") : tag(index);
        return (
          <li key={stop.courseId}>
            <Link to={`/courses/${stop.courseId}`} aria-label={`${label}: ${stop.title}`} className="flex min-w-0 items-center gap-3 rounded-2xl bg-surface p-2.5 shadow-[0_0_0_1px_var(--color-line)]">
              <span className={cn("relative block size-12 shrink-0 rounded-full p-[3px]", index === 0 ? "bg-pop" : "bg-brand")}>
                {stop.thumbnailUrl ? <img src={stop.thumbnailUrl} alt="" className={cn("size-full rounded-full object-cover", owned && "opacity-75 saturate-50")} /> : <span className="block size-full rounded-full bg-surface" />}
                {owned ? (
                  <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-ok text-white shadow-[0_0_0_2px_var(--color-surface)]">
                    <Check aria-hidden className="size-3 stroke-[3]" />
                  </span>
                ) : null}
              </span>
              <span aria-hidden className="min-w-0 text-sm font-extrabold leading-snug text-fg">
                <small className={cn("block text-[11px] tracking-[.03em]", owned ? "text-ok-strong" : "text-brand")}>{label}</small>
                <span className="line-clamp-2">{stop.title}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
    <div ref={boxRef} className={cn("relative", curveFrom, wide ? (dense ? "h-[360px]" : "h-[330px]") : "h-[320px]")}>
      <svg viewBox={`0 0 ${geo.w} ${geo.h}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
        <path ref={roadRef} d={geo.road} fill="none" stroke="var(--color-brand)" strokeOpacity=".10" strokeWidth={wide ? 34 : 30} strokeLinecap="round" />
        {length ? (
          <path
            d={geo.road}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="3"
            strokeLinecap="round"
            style={animate ? { strokeDasharray: length, strokeDashoffset: length, animation: `cinx-path-draw ${wide ? 2.2 : 1.8}s cubic-bezier(.4,0,.2,1) forwards` } : undefined}
          />
        ) : null}
        {animate && !wide ? (
          <circle r="6" fill="var(--color-pop)">
            <animateMotion dur="6s" begin="1.8s" repeatCount="indefinite" path={geo.road} />
          </circle>
        ) : null}
      </svg>

      <ol className="m-0 list-none p-0">
        {points.length === shown.length
          ? shown.map((item, j) => {
              const pt = points[j];
              // The first and last stop are anchored to the box edge (not centred on the curve end) so the ring and label never stick out.
              const edge = shown.length > 1 ? (j === 0 ? "start" : j === shown.length - 1 ? "end" : null) : null;
              const style = { ...(edge === "start" ? { left: 0 } : edge === "end" ? { right: 0 } : { left: pt.x }), top: pt.y, ...delay(j) };
              const liCls = cn("absolute -translate-y-1/2", !edge && "-translate-x-1/2");
              if (item.kind === "more") {
                const first = item.stops[0].index + 1;
                const last = item.stops[item.stops.length - 1].index + 1;
                return (
                  <li key="more" className={cn(liCls, "flex flex-col items-center gap-2")} style={style}>
                    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex flex-col items-center gap-2">
                      <span className="grid size-[62px] place-items-center rounded-full bg-surface text-lg font-extrabold text-brand shadow-[inset_0_0_0_2px_var(--color-brand),0_6px_0_var(--color-brand-subtle)]">
                        +{item.stops.length}
                      </span>
                      <span className={labelClass}>
                        <small className="block text-[10.5px] tracking-[.03em] text-brand">{t("hero.moreRange", { from: first, to: last })}</small>
                        {t("hero.more", { n: item.stops.length })}
                      </span>
                    </button>
                    {open ? (
                      <div className="absolute left-1/2 top-[calc(100%+8px)] z-10 w-[250px] -translate-x-1/2 rounded-2xl bg-surface p-2 shadow-[0_18px_40px_rgba(20,19,43,.18),0_0_0_1px_var(--color-line)]">
                        <b className="block px-2 pb-2 pt-1.5 text-xs font-extrabold tracking-[.03em] text-fg-subtle">{t("hero.between")}</b>
                        {item.stops.map(({ stop, index }) => (
                          <Link key={stop.courseId} to={`/courses/${stop.courseId}`} className="flex items-center gap-2.5 rounded-[10px] px-2 py-[7px] text-[13px] font-bold leading-tight text-fg hover:bg-soft">
                            {stop.thumbnailUrl ? <img src={stop.thumbnailUrl} alt="" className="aspect-[16/10] w-11 rounded-[7px] object-cover" /> : null}
                            <span><small className="mb-0.5 block text-[10.5px] font-bold text-brand">{t("hero.step", { n: index + 1 })}</small>{stop.title}</span>
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </li>
                );
              }
              const first = item.index === 0;
              const owned = ownedIds?.has(item.stop.courseId) ?? false;
              const label = owned ? t("hero.owned") : tag(item.index);
              const ring = wide
                ? dense ? (first ? "size-[74px]" : "size-[62px]") : first ? "size-[90px]" : "size-[78px]"
                : first ? "size-[84px]" : "size-[70px]";
              return (
                <li key={item.stop.courseId} className={liCls} style={style}>
                  <Link
                    to={`/courses/${item.stop.courseId}`}
                    aria-label={`${label}: ${item.stop.title}`}
                    className={cn("flex gap-2", edge === "start" ? "items-start" : edge === "end" ? "items-end" : "items-center", dense && item.index % 2 === 1 ? "flex-col-reverse" : "flex-col")}
                  >
                    <span
                      className={cn(
                        "relative block rounded-full p-1",
                        ring,
                        first
                          ? "bg-pop shadow-[0_6px_0_var(--color-pop-depth),0_0_0_7px_var(--color-pop-subtle)]"
                          : "bg-brand shadow-[0_6px_0_var(--color-brand-depth),0_0_0_6px_var(--color-brand-subtle)]",
                      )}
                    >
                      {item.stop.thumbnailUrl ? (
                        <img src={item.stop.thumbnailUrl} alt="" className={cn("size-full rounded-full object-cover", owned && "opacity-75 saturate-50")} />
                      ) : (
                        <span className="block size-full rounded-full bg-surface" />
                      )}
                      {owned ? (
                        <span className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full bg-ok text-white shadow-[0_0_0_3px_var(--color-surface)]">
                          <Check aria-hidden className="size-4 stroke-[3]" />
                        </span>
                      ) : null}
                    </span>
                    <span aria-hidden className={labelClass}>
                      <small className={cn("block text-[10.5px] tracking-[.03em]", owned ? "text-ok-strong" : "text-brand")}>{label}</small>
                      {item.stop.title}
                    </span>
                  </Link>
                </li>
              );
            })
          : null}
      </ol>
    </div>
    </div>
  );
}
