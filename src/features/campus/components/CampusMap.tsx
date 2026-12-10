import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Armchair, BookOpen, Clock, Coffee, DoorOpen, Droplets, Fish, Lock, Megaphone, PartyPopper, Presentation, Signpost, Trophy, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { CampusSnapshot } from "../scene/engine";
import { ARENA, LANDMARKS, LECTURE, STREETS, STUDY, ZONE_LOTS, ZX } from "../scene/world";
import { mapFrame, walkable, type MapPlace, type PlaceKind } from "../lib/places";

export const PLACE_ICON: Record<PlaceKind, LucideIcon> = {
  gate: DoorOpen, fountain: Droplets, library: BookOpen, clock: Clock, cafe: Coffee, pond: Fish, balloons: PartyPopper,
  notice: Megaphone, directory: Signpost, arena: Trophy, lecture: Presentation, study: Armchair,
};

const deg = (rad: number) => (rad * 180) / Math.PI;

interface Props {
  snap: CampusSnapshot;
  places: MapPlace[];
  counts: Map<string, number>;
  /** "mini" is the round corner map: no labels, bigger marks; "full" is the map dialog's. */
  variant: "mini" | "full";
  /**
   * The big map: a place or a spot of ground was picked; `at` is where on the map (CSS px from its top left), so the
   * caller can show the walk-or-hop choice right there.
   */
  onPick?: (target: { label?: string; x: number; z: number; at: { x: number; y: number } }) => void;
  /** The corner map: any click opens the big map. */
  onOpen?: () => void;
  className?: string;
}

/**
 * The campus from above, turned so that "up" is where the camera looks: the same way round as the world on screen.
 * People are dots, the viewer an arrow; a click walks there, a click on a place walks to its door.
 */
export function CampusMap({ snap, places, counts, variant, onPick, onOpen, className }: Props) {
  const turn = useRef<SVGGElement>(null);
  const box = useRef<SVGSVGElement>(null);
  const { cx, cz, r } = mapFrame(snap.area);
  // the map is drawn in screen pixels: the world is scaled into it, marks and names stay at their real size
  const [size, setSize] = useState(r * 10);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(Math.max(60, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { t } = useTranslation("campus");
  const unit = size / (r * 2);
  const spin = snap.camYaw;
  const full = variant === "full";
  const mark = full ? 12 : 8;
  // names stay out of the way: only the place under the pointer or keyboard focus shows its name
  const [hot, setHot] = useState<string | null>(null);
  const world = `translate(${size / 2} ${size / 2}) scale(${unit}) rotate(${deg(spin)}) translate(${-cx} ${-cz})`;
  const toScreen = (x: number, z: number) => {
    const dx = x - cx, dz = z - cz, c = Math.cos(spin), s = Math.sin(spin);
    return { x: size / 2 + (dx * c - dz * s) * unit, y: size / 2 + (dx * s + dz * c) * unit };
  };

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    if (!full) return onOpen?.();
    const g = turn.current?.getScreenCTM();
    const r = box.current?.getBoundingClientRect();
    if (!g || !r) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(g.inverse());
    const w = walkable(snap.area, p.x, p.y);
    onPick?.({ x: w.x, z: w.z, at: { x: e.clientX - r.left, y: e.clientY - r.top } });
  };
  const me = snap.dots.find((d) => d.me);

  return (
    <svg ref={box} role="img" aria-label={t("lobby.map")} viewBox={`0 0 ${size} ${size}`} className={cn("campus-map block size-full touch-none select-none", full ? "cursor-crosshair" : "cursor-zoom-in", className)} onPointerDown={pick}>
      <rect width={size} height={size} className="campus-map-sea" />
      <g ref={turn} transform={world}>
        {snap.area === "plaza" ? <PlazaGround /> : <ZoneGround />}
        {snap.target && me && (
          <g className="campus-map-route">
            <line x1={me.x} y1={me.z} x2={snap.target.x} y2={snap.target.z} />
            <circle cx={snap.target.x} cy={snap.target.z} r={full ? 1.1 : 1.6} />
          </g>
        )}
      </g>

      {places.map((p) => {
        const Icon = p.locked ? Lock : PLACE_ICON[p.kind];
        const n = counts.get(p.id) ?? 0;
        const at = toScreen(p.x, p.z);
        const pick = () => (full ? onPick?.({ label: p.label, x: p.go.x, z: p.go.z, at }) : onOpen?.());
        return (
          <g
            key={p.id}
            role={full ? "button" : undefined}
            // the corner map only opens the big map; places are picked there
            tabIndex={full ? 0 : -1}
            aria-label={p.label}
            transform={`translate(${at.x} ${at.y})`}
            className={cn("campus-map-place", `campus-map-place-${p.kind}`, p.locked && "campus-map-locked")}
            onPointerDown={(e) => { if (!full) return; e.stopPropagation(); pick(); }}
            onPointerEnter={() => setHot(p.id)}
            onPointerLeave={() => setHot((h) => (h === p.id ? null : h))}
            onFocus={() => setHot(p.id)}
            onBlur={() => setHot((h) => (h === p.id ? null : h))}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}
          >
            <circle r={mark} />
            <Icon x={-mark * 0.6} y={-mark * 0.6} width={mark * 1.2} height={mark * 1.2} strokeWidth={2.2} />
            {n > 0 && !full && <circle cx={mark * 0.8} cy={-mark * 0.8} r={3.5} className="campus-map-crowd-dot" />}
            {n > 0 && full && (
              <g transform={`translate(${mark * 0.95} ${-mark * 0.95})`} className="campus-map-crowd">
                <rect x={-8} y={-8} width={n > 9 ? 22 : 16} height={16} rx={8} />
                <text x={n > 9 ? 3 : 0} y={0.5} fontSize={11}>{n}</text>
              </g>
            )}
          </g>
        );
      })}
      {(() => {
        const p = places.find((q) => q.id === hot);
        if (!p) return null;
        const at = toScreen(p.x, p.z);
        const text = p.label.length > 28 ? `${p.label.slice(0, 27)}…` : p.label;
        const w = Math.min(size - 8, text.length * 6.6 + 18);
        // keep the name inside the map, above its mark (below it near the top edge)
        const x = Math.max(4, Math.min(size - w - 4, at.x - w / 2));
        const y = at.y - mark - 26 < 4 ? at.y + mark + 6 : at.y - mark - 26;
        return (
          <g className="campus-map-tip" pointerEvents="none">
            <rect x={x} y={y} width={w} height={22} rx={11} />
            <text x={x + w / 2} y={y + 11.5} fontSize={12}>{text}</text>
          </g>
        );
      })()}

      <g transform={world}>
        {snap.dots.filter((d) => !d.me).map((d, i) => (
          <circle key={i} cx={d.x} cy={d.z} r={(full ? 5 : 3) / unit} fill={d.color} strokeWidth={1.5 / unit} className="campus-map-dot" />
        ))}
        {me && (
          <g transform={`translate(${me.x} ${me.z}) scale(${1 / unit})`}>
            <circle r={full ? 16 : 12} className="campus-map-pulse" />
            <g transform={`rotate(${-deg(snap.facing)})`}>
              <path d="M0 10 L7 -6 L0 -2.5 L-7 -6 Z" className="campus-map-me" />
            </g>
          </g>
        )}
      </g>
    </svg>
  );
}

/** The Plaza: the island lawn, the paved square and its ring, the fountain, the paths, the buildings. */
function PlazaGround() {
  const L = LANDMARKS;
  return (
    <>
      <circle cx={0} cy={0} r={44} className="campus-map-lawn" />
      {[...STREETS, ...ZONE_LOTS.map((l) => ({ x0: l.x, z0: l.z, x1: l.x, z1: l.street }))].map((w, i) => (
        <rect key={i} x={Math.min(w.x0, w.x1) - 1.7} y={Math.min(w.z0, w.z1) - 1.7} width={Math.abs(w.x1 - w.x0) + 3.4} height={Math.abs(w.z1 - w.z0) + 3.4} className="campus-map-path" />
      ))}
      <circle cx={0} cy={0} r={16} className="campus-map-stone" />
      <circle cx={0} cy={0} r={7} className="campus-map-ring" />
      <circle cx={0} cy={0} r={3.4} className="campus-map-water" />
      <rect x={-5.2} y={-3.8} width={10.4} height={7.6} rx={0.8} transform={`translate(${L.library.x} ${L.library.z})`} className="campus-map-roof" />
      <rect x={-2} y={-2} width={4} height={4} rx={0.6} transform={`translate(${L.clock.x} ${L.clock.z})`} className="campus-map-roof" />
      <rect x={-3.7} y={-2.7} width={7.4} height={5.4} rx={0.8} transform={`translate(${L.cafe.x} ${L.cafe.z})`} className="campus-map-roof" />
      <circle cx={L.pond.x} cy={L.pond.z} r={5.6} className="campus-map-water" />
    </>
  );
}

/** A zone: its deck inside the hedge, the walk from the gate, the arena's four pads, the lecture hall, the study corner. */
function ZoneGround() {
  const pad = (i: number) => {
    const a0 = i * (Math.PI / 2) + 0.05, a1 = (i + 1) * (Math.PI / 2) - 0.05, R = 8.6;
    // the pad's angle runs from +z toward +x, as in the world
    const p = (a: number) => `${ARENA.x + Math.sin(a) * R} ${ARENA.z + Math.cos(a) * R}`;
    return `M${ARENA.x} ${ARENA.z} L${p(a0)} A${R} ${R} 0 0 0 ${p(a1)} Z`;
  };
  return (
    <>
      <circle cx={ZX} cy={0} r={44} className="campus-map-lawn" />
      <rect x={ZX - 30.6} y={-24.6} width={61.2} height={49.2} rx={1} className="campus-map-hedge" />
      <rect x={ZX - 30} y={-24} width={60} height={48} className="campus-map-deck" />
      <rect x={ZX - 1.7} y={5} width={3.4} height={19} className="campus-map-path" />
      <circle cx={ZX} cy={2.5} r={3.6} className="campus-map-stone" />
      <circle cx={ARENA.x} cy={ARENA.z} r={ARENA.r} className="campus-map-stone" />
      {[0, 1, 2, 3].map((i) => <path key={i} d={pad(i)} className={`campus-map-pad-${i}`} />)}
      <rect x={LECTURE.x - 7} y={LECTURE.z - 11.8} width={14} height={15} rx={0.8} className="campus-map-hall" />
      <rect x={LECTURE.x - 5} y={LECTURE.z - 11.8} width={10} height={1} className="campus-map-screen" />
      <circle cx={STUDY.x} cy={STUDY.z} r={9.5} className="campus-map-rug" />
    </>
  );
}
