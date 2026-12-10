import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Flag, Lock, Check, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { SceneMode } from "../lib/paths-data";
import { buildScene, points } from "./pathSceneGeometry";
import "./path-scene.css";

export interface SceneStage {
  name: string;
  cover: string | null;
  total: number;
  done: number;
  locked?: boolean;
  /** shown on a locked billboard */
  price?: string | null;
}

interface PathSceneProps {
  stages: SceneStage[];
  doneLessons: number;
  mode: SceneMode;
  finishLabel: string;
  /** the path title, for the section label */
  label: string;
  reservedLeft?: number;
  /** the learner's photo on the "Bạn ở đây" pin */
  avatarUrl?: string | null;
  onStageClick?: (index: number) => void;
  children?: ReactNode;
}

const PIN_LABEL: Partial<Record<SceneMode, string>> = { active: "scene.here", pending: "scene.start", created: "scene.start", completed: "scene.arrived" };

/** The selected path as a road in perspective to a glowing horizon, with its stages as roadside billboards. */
export function PathScene({ stages, doneLessons, mode, finishLabel, label, reservedLeft = 390, avatarUrl, onStageClick, children }: PathSceneProps) {
  const { t } = useTranslation("paths");
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  // the entrance plays once per path; a resize (the panel folding) rebuilds without replaying it
  const [still, setStill] = useState(false);
  const firstSize = useRef(true);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      setSize((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
      if (!firstSize.current) setStill(true);
      firstSize.current = false;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const blueprint = mode === "draft";
  const withPin = mode !== "draft" && mode !== "empty" && mode !== "loading";
  const narrow = (size?.w ?? 1200) < 760;
  // billboards need the room of a wide hero; narrower, the gates carry the names
  const mid = (size?.w ?? 1200) < 1000;
  // the current stop, from the lessons done
  let hereIndex = -1;
  for (let i = 0, before = 0; i < stages.length; before += stages[i].total, i++) {
    if (doneLessons < before + stages[i].total) { hereIndex = i; break; }
  }
  // a long path shows its key stops only: the first, the middle, where you are and the last
  const keyStops = useMemo(() => {
    const n = stages.length;
    if (n <= 3) return stages.map((_, i) => i);
    return [...new Set([0, Math.floor((n - 1) / 2), hereIndex, n - 1].filter((i) => i >= 0))].sort((a, b) => a - b);
  }, [stages, hereIndex]);
  const geometry = useMemo(() => {
    if (!size || mode === "loading") return null;
    return buildScene({
      width: size.w,
      height: size.h,
      reservedLeft: narrow ? 0 : reservedLeft,
      stages: stages.map((s) => ({ total: s.total, done: s.done, locked: s.locked })),
      doneLessons: withPin ? (mode === "completed" ? stages.reduce((n, s) => n + s.total, 0) : doneLessons) : null,
      placeholderLessons: stages.length ? undefined : 8,
      maxLamps: 10,
      boards: keyStops,
    });
  }, [size, mode, narrow, reservedLeft, stages, withPin, doneLessons, keyStops]);

  const lean = (event: PointerEvent<HTMLElement>) => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty("--px", (((event.clientX - rect.left) / rect.width) * 2 - 1).toFixed(3));
    node.style.setProperty("--py", (((event.clientY - rect.top) / rect.height) * 2 - 1).toFixed(3));
  };

  const lime = blueprint ? "#93c5fd" : "#84cc16";
  const neon = blueprint ? "#93c5fd" : "#c4b5fd";
  const pinLabel = PIN_LABEL[mode];
  const gateLabel = (i: number) => {
    const name = stages[i]?.name ?? "";
    return `${i + 1} · ${name.length > 18 ? `${name.slice(0, 17)}…` : name}`;
  };
  // the pin says where "here" is: the phase and the lessons done in it
  let hereAt: string | null = null;
  if (mode === "active" && hereIndex >= 0) {
    const before = stages.slice(0, hereIndex).reduce((n, st) => n + st.total, 0);
    const name = stages[hereIndex].name;
    hereAt = t("scene.hereAtPhase", { phase: name.length > 22 ? `${name.slice(0, 21)}…` : name, done: doneLessons - before, total: stages[hereIndex].total });
  }
  const namedGates = new Set<number>();
  if (geometry) {
    for (const arch of geometry.arches) {
      if (arch.index === hereIndex || !keyStops.includes(arch.index) || namedGates.size >= 3) continue;
      const clash = [...namedGates].some((k) => Math.abs((geometry.arches[k]?.y ?? 0) - arch.y) < (narrow ? 56 : 48));
      if (!clash) namedGates.add(arch.index);
    }
  }

  return (
    <section
      ref={ref}
      aria-label={label}
      aria-busy={mode === "loading" || undefined}
      onPointerMove={lean}
      className={cn("pscene", `pscene--${mode}`, still && "pscene--still")}
    >
      <div className="pscene__lay pscene__sky" aria-hidden>
        <span className="pscene__stars" />
        <span className="pscene__stars pscene__stars--b" />
        <span className="pscene__shoot" />
      </div>
      <div className="pscene__lay pscene__far" aria-hidden>
        {geometry ? (
          <>
            <span className="pscene__glow" style={{ left: geometry.vanishX, top: geometry.horizonY }} />
            <span className="pscene__sun" style={{ left: geometry.vanishX, top: geometry.horizonY }} />
          </>
        ) : null}
        <span className="pscene__cloud pscene__cloud--1" />
        <span className="pscene__cloud pscene__cloud--2" />
        <span className="pscene__cloud pscene__cloud--3" />
        {geometry && size ? (
          <svg className="pscene__hills" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none">
            <path d={geometry.hills[0]} className="pscene__hill" />
            <path d={geometry.hills[1]} className="pscene__hill pscene__hill--near" />
          </svg>
        ) : null}
      </div>
      <div className="pscene__floor" aria-hidden><div className="pscene__plane" /></div>

      {geometry && size ? (
        <div className="pscene__lay pscene__near">
          <svg className="pscene__road" viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden>
            <defs>
              <linearGradient id="pscene-road" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0" stopColor={blueprint ? "#1d4ed8" : "#6d28d9"} stopOpacity=".55" />
                <stop offset="1" stopColor={blueprint ? "#1d4ed8" : "#6d28d9"} stopOpacity=".12" />
              </linearGradient>
              <linearGradient id="pscene-lit" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0" stopColor="#84cc16" stopOpacity=".55" />
                <stop offset="1" stopColor="#bef264" stopOpacity=".2" />
              </linearGradient>
              <radialGradient id="pscene-pool">
                <stop offset="0" stopColor="#f5f3ff" stopOpacity=".35" />
                <stop offset="1" stopColor="#f5f3ff" stopOpacity="0" />
              </radialGradient>
            </defs>
            <polygon points={points(geometry.road)} fill={blueprint ? "#061433" : "#0a0826"} fillOpacity=".85" />
            <polygon points={points(geometry.road)} fill="url(#pscene-road)" />
            {geometry.litLeft.length ? (
              <polygon className="pscene__lit" points={points(geometry.litLeft.concat([...geometry.litRight].reverse()))} fill="url(#pscene-lit)" />
            ) : null}
            {geometry.lamps.map((lamp, i) => (
              <g key={i}>
                <ellipse cx={lamp.poolX} cy={lamp.baseY} rx={lamp.poolRx} ry={lamp.poolRy} fill="url(#pscene-pool)" opacity={lamp.lit ? 0.9 : 0.5} />
                <line x1={lamp.baseX} y1={lamp.baseY} x2={lamp.baseX} y2={lamp.headY - 2} stroke={blueprint ? "#1e3a8a" : "#3b2f9e"} strokeWidth={lamp.width} strokeLinecap="round" />
                <line x1={lamp.baseX} y1={lamp.headY - 2} x2={lamp.headX} y2={lamp.headY - 2} stroke={blueprint ? "#1e3a8a" : "#3b2f9e"} strokeWidth={lamp.width * 0.8} strokeLinecap="round" />
                <circle className="pscene__lamp" cx={lamp.headX} cy={lamp.headY} r={lamp.r} fill={lamp.lit ? "#ecfccb" : "#e9d5ff"} />
              </g>
            ))}
            <polyline points={points(geometry.leftEdge)} className="pscene__edge" stroke={neon} />
            <polyline points={points(geometry.rightEdge)} className="pscene__edge" stroke={neon} />
            <polyline points={points(geometry.leftEdge)} className="pscene__pulse" />
            <polyline points={points(geometry.rightEdge)} className="pscene__pulse" />
            {geometry.litLeft.length ? (
              <>
                <polyline points={points(geometry.litLeft)} className="pscene__litedge" stroke={lime} />
                <polyline points={points(geometry.litRight)} className="pscene__litedge" stroke={lime} />
              </>
            ) : null}
            <polyline points={points(geometry.center)} className="pscene__flow" />
            {geometry.litCenter.length ? (
              <polyline
                points={points(geometry.litCenter)}
                className="pscene__draw"
                style={{ "--len": geometry.litLength.toFixed(0) } as CSSProperties}
                strokeDasharray={geometry.litLength.toFixed(0)}
              />
            ) : null}
            {geometry.dots.map((dot) => (
              <circle
                key={dot.index}
                className="pscene__dot"
                style={{ "--i": dot.index } as CSSProperties}
                cx={dot.x}
                cy={dot.y}
                r={dot.r}
                fill={dot.done ? lime : "rgba(255,255,255,.14)"}
                stroke={dot.done ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.75)"}
                strokeWidth={dot.stageStart ? 2.5 : 1.5}
              />
            ))}
            {/* far gates first, so a nearer gate and its name are never crossed by a farther one */}
            {[...geometry.arches].reverse().map((arch) => {
              const stage = stages[arch.index];
              const named = mid && namedGates.has(arch.index);
              const done = stage && stage.total > 0 && stage.done >= stage.total;
              const current = withPin && !done && !stage?.locked && doneLessons >= stages.slice(0, arch.index).reduce((n, s) => n + s.total, 0);
              const color = stage?.locked ? "#94a3b8" : done ? lime : current ? "#fde68a" : neon;
              const fs = Math.max(12, 13 * arch.depth);
              const top = arch.y - arch.height;
              return (
                <g key={arch.index} className="pscene__arch" style={{ "--i": arch.index, filter: `drop-shadow(0 0 ${(4 + 8 * arch.depth).toFixed(0)}px ${color})` } as CSSProperties}>
                  <path
                    d={`M${arch.x - arch.halfWidth} ${arch.y} V${top} Q${arch.x} ${top - arch.halfWidth * 0.32} ${arch.x + arch.halfWidth} ${top} V${arch.y}`}
                    fill="none"
                    stroke={color}
                    strokeWidth={1.5 + 3.5 * arch.depth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={stage?.locked ? `${(6 * arch.depth + 3).toFixed(0)} ${(6 * arch.depth + 4).toFixed(0)}` : undefined}
                  />
                  {named ? (
                    <>
                      <rect x={arch.x - gateLabel(arch.index).length * fs * 0.31 - fs * 0.6} y={top - arch.halfWidth * 0.16 - fs * 0.95} width={gateLabel(arch.index).length * fs * 0.62 + fs * 1.2} height={fs * 1.7} rx={fs * 0.85} fill={color} />
                      <text x={arch.x} y={top - arch.halfWidth * 0.16 + fs * 0.35} textAnchor="middle" fontWeight={800} fontSize={fs} fill="#14132b">{gateLabel(arch.index)}</text>
                    </>
                  ) : null}
                </g>
              );
            })}
          </svg>

          <div className="pscene__finish" style={{ left: geometry.finish[0], top: geometry.finish[1] }} aria-hidden>
            <span className="pscene__rays" />
            <span className="pscene__flag">{blueprint || mode === "empty" ? <Flag /> : <Trophy />}</span>
            <small>{finishLabel}</small>
          </div>

          {geometry.trees.map((tree, i) => (
            <span key={i} className="pscene__tree" aria-hidden style={{ left: tree.x, top: tree.y, width: tree.w, height: tree.h, zIndex: Math.round(tree.y), "--d": `${tree.delay.toFixed(2)}s` } as CSSProperties}>
              <svg viewBox="0 0 40 64">
                <path d="M20 2 L33 24 H27 L37 42 H29 L39 56 H1 L11 42 H3 L13 24 H7Z" />
                <rect x="18" y="55" width="4" height="9" rx="1" />
              </svg>
            </span>
          ))}

          {geometry.billboards.filter((board) => board.free && !mid).map((board) => {
            const stage = stages[board.index];
            const done = stage.total > 0 && stage.done >= stage.total;
            return (
              <button
                key={board.index}
                type="button"
                className={cn("pscene__board", !stage.done && "is-todo", stage.locked && "is-locked")}
                style={{ left: board.x, top: board.y, zIndex: Math.round(board.y), "--k": board.k.toFixed(3), "--i": board.index, "--ry": `${board.side < 0 ? 16 : -16}deg`, transform: `translate(-50%, -${Math.round(BOARD_W * board.k * 0.625 + 6)}px)` } as CSSProperties}
                aria-label={stage.locked ? t("scene.stageLocked", { n: board.index + 1, name: stage.name }) : t("scene.stageLabel", { n: board.index + 1, name: stage.name, done: stage.done, total: stage.total })}
                onClick={() => onStageClick?.(board.index)}
              >
                <span className="pscene__cover">
                  {stage.cover ? <img src={stage.cover} alt="" /> : <span className="pscene__cover-blank" />}
                  <span className="pscene__caption">
                    <b>{stage.name}</b>
                    <small>
                      {blueprint
                        ? t("scene.lessonsDraft", { count: stage.total })
                        : stage.locked
                          ? t("scene.pending", { price: stage.price ?? "" })
                          : <>{t("scene.lessons", { done: stage.done, total: stage.total })}<i style={{ "--p": `${(stage.done / Math.max(1, stage.total)) * 100}%` } as CSSProperties} /></>}
                    </small>
                  </span>
                  <span className="pscene__badge">{t("scene.stage", { n: board.index + 1 })}</span>
                  {done ? <span className="pscene__ok"><Check /></span> : stage.locked ? <span className="pscene__ok pscene__ok--lock"><Lock /></span> : null}
                </span>
                <span className="pscene__post" />
                <span className="pscene__shadow" />
              </button>
            );
          })}

          {geometry.pin && pinLabel ? (
            <div className="pscene__pin" aria-hidden style={{ left: geometry.pin[0], top: geometry.pin[1], zIndex: Math.round(geometry.pin[1]) + 2 }}>
              <span className="pscene__drop">
                <span className="pscene__bob">
                  <span className="pscene__tag">{hereAt ?? t(pinLabel)}</span>
                  <span className="pscene__pinhead">{avatarUrl ? <img src={avatarUrl} alt="" /> : null}</span>
                </span>
                <span className="pscene__ring" />
              </span>
            </div>
          ) : null}

          {geometry.fireflies.map((fly, i) => (
            <span key={i} className="pscene__fly" aria-hidden style={{ left: fly.x, top: fly.y, "--t": `${fly.t.toFixed(1)}s`, "--d": `${fly.delay.toFixed(1)}s`, "--dx": `${fly.dx.toFixed(0)}px` } as CSSProperties} />
          ))}
          {mode === "created" && !still
            ? Array.from({ length: 46 }, (_, i) => (
                <span
                  key={`c${i}`}
                  className="pscene__confetti"
                  aria-hidden
                  style={{ left: `${(i * 37) % 100}%`, "--c": ["#84cc16", "#fde68a", "#f472b6", "#a78bfa", "#38bdf8"][i % 5], "--d": `${((i * 13) % 90) / 100}s`, "--t": `${2.2 + ((i * 7) % 16) / 10}s`, "--x": `${((i * 29) % 180) - 90}px`, "--r": `${(i * 97) % 720}deg` } as CSSProperties}
                />
              ))
            : null}
        </div>
      ) : null}

      <div className="pscene__ui">{children}</div>
    </section>
  );
}

const BOARD_W = 180;
