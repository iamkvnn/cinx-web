import { useEffect, useEffectEvent, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import type { Scene } from "./model";
import { alpha, looks } from "./style/looks";
import { DEFAULT_STYLE, FONT_FAMILY, layoutOf, type LayoutSet, type LessonStyle, type TemplateText } from "./style/spec";
import { codeSteps, lineAt, sentenceTime, type SceneClock } from "./style/timing";
import { FrameContext, rise, useActive, useFrame, useTween, type Frame, type ScenePage } from "./frame-context";
import { BrandMark, CodeBlock } from "./frame-parts";
import { chromeDark } from "./composed/chrome";
import { fromHeight } from "./composed/geometry";
import { frameOf, PART_NUMBERS, type Corner } from "./style/components";
import { ComposedScene } from "./composed/ComposedScene";
import { pageFill, pageGround } from "./composed/ground";
import { resolveVariant } from "./composed/resolve";

export type { SceneClock } from "./style/timing";
export type { ScenePage } from "./frame-context";
export { BrandMark } from "./frame-parts";

/**
 * One scene drawn at 16:9 in a lesson's style. Every size is in container units, so the same scene serves the video,
 * the PDF pages and a thumbnail. Without a clock everything is shown at once (thumbnails, slides, the reading PDF); with
 * one, lines come in on the sentence that speaks them (BR-AIS-15).
 */
export function SceneView({ scene, style, lessonSet, clock, page, assets, className, still, onOverflowChange }: {
  scene: Scene;
  style?: LessonStyle | null;
  /** the lesson's own layout set, from its draft: it draws instead of the course's (BR-AIS-29); a scene's own page wins over both */
  lessonSet?: LayoutSet | null;
  clock?: SceneClock;
  page?: ScenePage;
  assets?: Record<string, string>;
  className?: string;
  /** no entrance animation (a thumbnail, a printed page) */
  still?: boolean;
  /** told whenever the scene's text starts or stops overflowing at its smallest size ("chữ tràn", BR-AIS-32) */
  onOverflowChange?: (overflowing: boolean) => void;
}) {
  const look = looks(style ?? DEFAULT_STYLE);
  const [overflowing, setOverflowing] = useState(false);
  // template layout first, else the scene's page, the lesson's set, the course's set, else family A
  const variant = resolveVariant({ scene, style: look.style, lessonSet });
  const changed = useEffectEvent((over: boolean) => onOverflowChange?.(over));
  useEffect(() => changed(overflowing), [overflowing]);
  const frame: Frame = { look, scene, clock, page, assets, onOverflow: setOverflowing, chromeDark: variant ? chromeDark(variant) : undefined };
  return (
    // a scaled video frame, like an image: the layout audit does not measure the text inside it
    <div data-audit-skip data-overflow={overflowing ? "true" : undefined} className={cn("@container relative aspect-video w-full overflow-hidden", className)} style={{ background: look.C.bg, color: look.C.ink, fontFamily: look.sans }}>
      <FrameContext.Provider value={frame}>
        {look.style.template ? <TemplateScene /> : variant ? (
          <>
            <div aria-hidden className="absolute inset-0" style={{ background: pageFill(look, variant.background) }} />
            {!variant.background || variant.background === "bg" ? <Backdrop /> : null}
            <ComposedScene key={scene.id} variant={variant} ground={pageGround(look, variant.background)} still={still} />
            {page ? <PageChrome /> : null}
          </>
        ) : (
          <>
            <Backdrop />
            <div key={scene.id} className={cn("absolute", !still && !clock && "animate-fade-in")} style={{ inset: page ? "8.1cqw 5cqw 5.5cqw" : "5cqw" }}>
              <Body />
            </div>
            {page ? <PageChrome /> : null}
          </>
        )}
      </FrameContext.Provider>
    </div>
  );
}

function Backdrop() {
  const { look } = useFrame();
  const { C, style } = look;
  if (style.backdrop === "none") return null;
  if (style.backdrop === "paper") return <PaperBackdrop />;
  const pattern: CSSProperties | null = style.backdrop === "dots"
    ? { backgroundImage: `radial-gradient(${C.line} 0.1cqw, transparent 0.1cqw)`, backgroundSize: "2.2cqw 2.2cqw" }
    : style.backdrop === "grid"
      ? { backgroundImage: `linear-gradient(${C.line} 1px, transparent 1px), linear-gradient(90deg, ${C.line} 1px, transparent 1px)`, backgroundSize: "4.4cqw 4.4cqw" }
      : null;
  const glow = style.backdrop === "glow" ? 1.8 : 1;
  return (
    <div aria-hidden className="absolute inset-0">
      <div className="absolute rounded-full" style={{ right: "-15cqw", top: "-20cqw", width: "56cqw", height: "56cqw", background: `radial-gradient(circle, ${alpha(C.brand, 0.15 * glow)} 0%, ${alpha(C.brand, 0)} 66%)` }} />
      <div className="absolute rounded-full" style={{ left: "-12cqw", bottom: "-22cqw", width: "44cqw", height: "44cqw", background: `radial-gradient(circle, ${alpha(C.accent, 0.1 * glow)} 0%, ${alpha(C.accent, 0)} 66%)` }} />
      {pattern ? <div className="absolute inset-0" style={{ opacity: 0.6, ...pattern }} /> : null}
    </div>
  );
}

// a fine fractal grain, the same tile render uses for its PPTX background
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/></filter><rect width="240" height="240" filter="url(#g)"/></svg>')}")`;

/** Warm paper: a fine grain over the page and a faint ruled margin down the left (`components.json` › background › paper). */
function PaperBackdrop() {
  const { look } = useFrame();
  const n = PART_NUMBERS.background;
  return (
    <div aria-hidden className="absolute inset-0">
      <div className="absolute inset-0" style={{ backgroundImage: GRAIN, backgroundSize: "18cqw 18cqw", opacity: n.grain }} />
      <div className="absolute top-0 bottom-0" style={{ left: `${fromHeight(n.margin)}cqw`, width: "0.12cqw", background: alpha(look.C.accent, 0.55) }} />
    </div>
  );
}

const two = (n: number) => String(n).padStart(2, "0");

/**
 * The page frame drawn by the course's frame style (BR-AIS-17, 40): brand mark, lesson title, progress and the page
 * number in the corners and bands the style names; white where a layout puts something dark behind a spot.
 */
function PageChrome() {
  const { look, page, chromeDark: dark } = useFrame();
  const { C, style } = look;
  if (!page) return null;
  const spec = frameOf(style);
  const n = PART_NUMBERS.frame;
  const onDark = (spot: keyof NonNullable<typeof dark>) => Boolean(dark?.[spot]);
  const ink = (spot: Corner) => (spot !== "none" && onDark(spot) ? "#FFFFFF" : C.ink);
  const muted = (spot: Corner) => (spot !== "none" && onDark(spot) ? alpha("#FFFFFF", 0.8) : C.muted);
  const hasLogo = Boolean(style.logo?.light || style.logo?.dark);
  // without a logo the frame style says what the brand spot shows; showing the lesson there takes the lesson's own spot
  const brandShows = hasLogo ? "logo" : spec.noLogo;
  const lessonAt: Corner = brandShows === "lesson" ? "none" : spec.lesson;
  const mark = fromHeight(n.mark);

  const brand = (spot: Corner) => {
    if (brandShows === "none") return null;
    if (brandShows === "lesson") return <span key="brand" className="truncate" style={{ maxWidth: "40cqw", fontSize: "1.17cqw", fontWeight: 700, color: ink(spot) }}>{page.lessonTitle}</span>;
    const inTab = spec.mark === "tab";
    return (
      <span key="brand" className="flex items-center" style={{ gap: "0.95cqw" }}>
        <BrandMark size={mark} inverse={inTab || onDark(spot as "tl")} />
        {hasLogo ? null : <span style={{ fontSize: "1.33cqw", fontWeight: 800, color: inTab ? "#FFFFFF" : ink(spot) }}>{style.name}</span>}
      </span>
    );
  };
  const lesson = (spot: Corner) => <span key="lesson" className="truncate" style={{ maxWidth: "40cqw", fontSize: "1.17cqw", fontWeight: 600, color: muted(spot) }}>{page.lessonTitle}</span>;
  const number = (spot: Corner) => {
    const at = two(page.index + 1);
    switch (spec.pageNumber) {
      case "large": return <span key="page" style={{ fontFamily: look.mono, fontSize: `${fromHeight(n.large)}cqw`, fontWeight: 300, lineHeight: 1, color: ink(spot) }}>{at}</span>;
      case "pill": return <span key="page" style={{ fontFamily: look.mono, fontSize: "1.17cqw", fontWeight: 700, padding: "0.35cqw 1cqw", borderRadius: look.pill, background: C.brand, color: "#FFFFFF" }}>{at} / {two(page.total)}</span>;
      case "number": return <span key="page" style={{ fontFamily: look.mono, fontSize: "1.17cqw", fontWeight: 600, color: muted(spot) }}>{at}</span>;
      default: return <span key="page" style={{ fontFamily: look.mono, fontSize: "1.25cqw", fontWeight: 500, color: muted(spot) }}><span style={{ fontSize: "1.72cqw", fontWeight: 700, color: ink(spot) }}>{at}</span> / {two(page.total)}</span>;
    }
  };
  const at = (spot: Corner) => [
    spec.logo === spot ? brand(spot) : null,
    lessonAt === spot ? lesson(spot) : null,
    spec.pageAt === spot ? number(spot) : null,
  ].filter(Boolean);
  const band = (where: "top" | "bottom") => {
    const [left, right]: [Corner, Corner] = where === "top" ? ["tl", "tr"] : ["bl", "br"];
    const progress = spec.progress !== "none" && spec.progressAt === where ? <Progress kind={spec.progress} onDark={onDark(where === "top" ? "tm" : "bm")} /> : null;
    const l = at(left);
    const r = at(right);
    if (!l.length && !r.length && !progress) return null;
    // the tab hangs from the top edge on the side that holds the brand mark
    const tabSide = spec.mark === "tab" && where === "top" ? (spec.logo === left ? "l" : spec.logo === right ? "r" : null) : null;
    const tab = (items: typeof l) => <div className="flex items-center" style={{ gap: "1.2cqw", minHeight: `${fromHeight(n.tab.height)}cqw`, padding: "0 1.6cqw", background: C.brand, borderRadius: `0 0 ${look.r(1)} ${look.r(1)}` }}>{items}</div>;
    const side = (items: typeof l, s: "l" | "r") => (!items.length ? null : tabSide === s ? tab(items) : <div className="flex items-center" style={{ gap: "1.2cqw" }}>{items}</div>);
    return (
      <div className="absolute flex items-center" style={{ left: "5cqw", right: "5cqw", gap: "1.7cqw", ...(where === "top" ? { top: tabSide ? 0 : "2.4cqw" } : { bottom: "1.7cqw" }) }}>
        {side(l, "l")}
        <div className="flex flex-1 items-center">{progress}</div>
        {side(r, "r")}
      </div>
    );
  };
  return (
    <div aria-hidden className="absolute inset-0" style={{ fontFamily: look.sans }}>
      {band("top")}
      {band("bottom")}
    </div>
  );
}

/** The lesson's progress in the frame style's form: a segment per scene, one thin line, or a dot per scene. */
function Progress({ kind, onDark }: { kind: "segments" | "line" | "dots"; onDark: boolean }) {
  const { look, page } = useFrame();
  const { C } = look;
  const parts = page?.progress;
  if (!page || !parts?.length) return null;
  const track = onDark ? alpha("#FFFFFF", 0.3) : C.line;
  const done = onDark ? "#FFFFFF" : C.brand;
  if (kind === "line") {
    const total = parts.reduce((sum, part) => sum + part.weight, 0) || 1;
    const played = parts.reduce((sum, part) => sum + part.weight * part.done, 0);
    return (
      <div className="w-full overflow-hidden" style={{ height: `${fromHeight(PART_NUMBERS.frame.line)}cqw`, background: track }}>
        <div style={{ width: `${(played / total) * 100}%`, height: "100%", background: C.accent }} />
      </div>
    );
  }
  if (kind === "dots") {
    const size = `${fromHeight(PART_NUMBERS.frame.dot)}cqw`;
    return (
      <div className="flex items-center" style={{ gap: "0.7cqw" }}>
        {parts.map((part, at) => <span key={at} style={{ width: size, height: size, borderRadius: "50%", background: at === page.index ? C.accent : part.done >= 1 ? done : track }} />)}
      </div>
    );
  }
  return (
    <div className="flex w-full" style={{ gap: "0.47cqw" }}>
      {parts.map((part, at) => (
        <div key={at} className="overflow-hidden" style={{ flex: part.weight, height: "0.31cqw", borderRadius: "0.31cqw", background: track }}>
          <div style={{ width: `${part.done * 100}%`, height: "100%", background: at === page.index ? C.accent : done }} />
        </div>
      ))}
    </div>
  );
}

function Body() {
  const { look, scene } = useFrame();
  const layout = layoutOf(scene.kind, scene.layout, look.style);
  switch (layout) {
    case "split": return <TitleSplit />;
    case "centred": return <TitleCentred />;
    case "spotlight": return <BulletSpotlight />;
    case "wide": return <CodeWide />;
    case "beside": return <CodeBeside />;
    case "columns": return <CompareColumns />;
    case "table": return <CompareTable />;
    case "card": return <TakeawayCard />;
    case "tiles": return <TakeawayTiles />;
    default: return <BulletList />;
  }
}


function Heading({ children, size = 3.1, color, delay = 0.1 }: { children: ReactNode; size?: number; color?: string; delay?: number }) {
  const tween = useTween();
  return <h3 className="m-0" style={{ fontSize: `${size}cqw`, lineHeight: 1.18, fontWeight: 800, letterSpacing: "-0.04em", color, ...rise(tween(delay)) }}>{children}</h3>;
}

// ---- title ------------------------------------------------------------------------------------------------------------

function TitleSplit() {
  const { look, scene, page } = useFrame();
  const { C } = look;
  const tween = useTween();
  const agenda = page?.agenda ?? [];
  return (
    <div className="flex h-full items-center" style={{ gap: "4.4cqw" }}>
      <div style={{ flex: 1.15 }}>
        {scene.lines[0] ? <div style={{ fontSize: "1.17cqw", fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: C.brand, ...rise(tween(0.9)) }}>{scene.lines[0]}</div> : null}
        <h3 className="m-0" style={{ marginTop: "1.4cqw", fontSize: "4.5cqw", lineHeight: 1.12, fontWeight: 800, letterSpacing: "-0.03em", ...rise(tween(0.2, 0.6), 2) }}>{scene.heading}</h3>
        <div style={{ marginTop: "2.2cqw", width: `${8 * tween(0.5, 0.6)}cqw`, height: "0.55cqw", borderRadius: look.r(0.55), background: C.accent }} />
      </div>
      {agenda.length ? (
        <div style={{ flex: 1, borderRadius: look.r(1.9), padding: "2.3cqw 2.5cqw", ...look.card, ...rise(tween(1.2, 0.6), 2) }}>
          {agenda.map((item, at) => (
            <div key={at} className="flex items-center" style={{ gap: "1.1cqw", marginTop: at ? "1.1cqw" : 0, ...rise(tween(1.6 + at * 0.5), 1) }}>
              <span className="grid shrink-0 place-items-center" style={{ width: "2.65cqw", height: "2.65cqw", borderRadius: look.r(0.8), background: C.soft, color: look.onSoft, fontFamily: look.mono, fontSize: "1.17cqw", fontWeight: 700 }}>{at + 2}</span>
              <span style={{ fontSize: "1.56cqw", fontWeight: 600, lineHeight: 1.3 }}>{item}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TitleCentred() {
  const { look, scene } = useFrame();
  const { C } = look;
  const tween = useTween();
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      {scene.lines[0] ? <div style={{ padding: "0.6cqw 1.4cqw", borderRadius: look.pill, background: C.soft, color: look.onSoft, fontSize: "1.25cqw", fontWeight: 700, ...rise(tween(0.9)) }}>{scene.lines[0]}</div> : null}
      <h3 className="m-0" style={{ marginTop: "2cqw", maxWidth: "70cqw", fontSize: "5.2cqw", lineHeight: 1.1, fontWeight: 800, letterSpacing: "-0.035em", ...rise(tween(0.2, 0.6), 2) }}>{scene.heading}</h3>
      <div style={{ marginTop: "2.4cqw", width: `${10 * tween(0.5, 0.6)}cqw`, height: "0.55cqw", borderRadius: look.r(0.55), background: C.accent }} />
    </div>
  );
}

// ---- bullets ----------------------------------------------------------------------------------------------------------

function BulletList() {
  const { look, scene, clock } = useFrame();
  const { C } = look;
  const tween = useTween();
  const active = useActive(scene.lines.length);
  return (
    <div className="flex h-full flex-col justify-center">
      <Heading color={C.brand}>{scene.heading}</Heading>
      <div className="flex flex-col" style={{ marginTop: "2.3cqw", gap: "0.94cqw", maxWidth: "62cqw" }}>
        {scene.lines.map((line, at) => {
          const from = clock ? lineAt(scene, at, scene.lines.length, clock) : 0;
          const on = tween(from);
          const lit = clock ? (at === active ? 1 : 0) : 0;
          return (
            <div key={at} className="flex items-center" style={{ gap: "1.4cqw", padding: "1.25cqw 1.56cqw", borderRadius: look.r(1.25), background: lit ? C.surface : alpha(C.surface, clock ? 0 : 0.7), border: `1px solid ${lit || !clock ? C.line : "transparent"}`, boxShadow: lit ? look.shadow(0.45) : "none", opacity: on, transform: `translateX(${((1 - on) * -1.7).toFixed(3)}cqw)` }}>
              <span className="grid shrink-0 place-items-center" style={{ width: "2.97cqw", height: "2.97cqw", borderRadius: look.r(0.94), background: clock && at < active ? C.soft : C.brand, color: clock && at < active ? look.onSoft : "#FFFFFF", fontFamily: look.mono, fontSize: "1.25cqw", fontWeight: 700 }}>{clock && at < active ? "✓" : at + 1}</span>
              <span style={{ fontSize: lit ? "2.1cqw" : "1.85cqw", fontWeight: lit ? 700 : 600, color: lit || !clock ? C.ink : C.muted }}>{line}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BulletSpotlight() {
  const { look, scene, clock } = useFrame();
  const { C } = look;
  const tween = useTween();
  const count = scene.lines.length;
  const active = Math.max(0, Math.min(useActive(count), count - 1));
  return (
    <div className="flex h-full flex-col justify-center">
      <Heading size={2.8} color={C.brand}>{scene.heading}</Heading>
      <div className="flex" style={{ marginTop: "2.2cqw", gap: "2.8cqw" }}>
        <div className="relative overflow-hidden" style={{ flex: 1.7, height: "23cqw", borderRadius: look.r(2), ...look.card, ...rise(tween(0.3, 0.6), 1.9) }}>
          <div className="absolute inset-y-0 left-0" style={{ width: "0.62cqw", background: C.accent }} />
          {(clock ? scene.lines : scene.lines.slice(0, 1)).map((line, at) => {
            const start = clock ? lineAt(scene, at, count, clock) : 0;
            const next = clock && at + 1 < count ? lineAt(scene, at + 1, count, clock) : Infinity;
            const show = Math.min(tween(start, 0.5), clock ? 1 - Math.min(1, Math.max(0, (clock.t - next + 0.1) / 0.3)) : 1);
            if (show <= 0) return null;
            return (
              <div key={at} className="absolute flex flex-col justify-center" style={{ inset: "0 3.1cqw 0 3.75cqw", opacity: show }}>
                <span style={{ fontFamily: look.mono, fontSize: "1.4cqw", fontWeight: 700, color: C.brand }}>{at + 1} / {count}</span>
                <span style={{ marginTop: "1.1cqw", fontSize: "3.6cqw", lineHeight: 1.14, fontWeight: 800, letterSpacing: "-0.025em" }}>{line}</span>
              </div>
            );
          })}
        </div>
        <div className="flex flex-col justify-center" style={{ flex: 1, gap: "1.1cqw" }}>
          {scene.lines.map((line, at) => {
            const state = !clock ? "done" : at < active ? "done" : at === active ? "now" : "next";
            return (
              <div key={at} className="flex items-center" style={{ gap: "1.1cqw", opacity: state === "next" ? 0.38 : 1 }}>
                <span className="grid shrink-0 place-items-center" style={{ width: "2.35cqw", height: "2.35cqw", borderRadius: look.r(0.7), background: state === "now" ? C.brand : C.soft, color: state === "now" ? "#FFFFFF" : look.onSoft, fontFamily: look.mono, fontSize: "1.1cqw", fontWeight: 700 }}>{clock && state === "done" ? "✓" : at + 1}</span>
                <span style={{ fontSize: "1.45cqw", lineHeight: 1.3, fontWeight: state === "now" ? 700 : 500, color: state === "now" || !clock ? C.ink : C.muted }}>{line}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---- code -------------------------------------------------------------------------------------------------------------


function Caption({ line }: { line?: string }) {
  const { look, clock, scene } = useFrame();
  const tween = useTween();
  if (!line) return null;
  const from = clock ? lineAt(scene, 0, 1, clock) : 0;
  return <p className="m-0" style={{ fontFamily: "inherit", paddingLeft: "1.25cqw", borderLeft: `0.31cqw solid ${look.C.accent}`, fontSize: "1.45cqw", lineHeight: 1.45, fontWeight: 500, color: look.C.muted, ...rise(tween(from, 0.5), 0.8) }}>{line}</p>;
}

function CodeWide() {
  const { scene } = useFrame();
  return (
    <div className="flex h-full flex-col justify-center" style={{ gap: "2cqw" }}>
      <Heading size={2.8}>{scene.heading}</Heading>
      <CodeBlock size={2.05} />
      <Caption line={scene.lines[0]} />
    </div>
  );
}

function CodeBeside() {
  const { look, scene, clock } = useFrame();
  const { C } = look;
  const lines = (scene.code ?? "").split("\n");
  const notes = codeSteps(scene, lines.length).notes(clock);
  return (
    <div className="flex h-full items-center" style={{ gap: "3cqw" }}>
      <div style={{ flex: 1.45, display: "flex", flexDirection: "column", gap: "1.9cqw" }}>
        <Heading size={2.65}>{scene.heading}</Heading>
        <CodeBlock size={1.72} />
      </div>
      <div className="flex flex-col" style={{ flex: 1, gap: "1.25cqw" }}>
        <Caption line={scene.lines[0]} />
        {notes.map((note, at) => (
          <div key={at} className="flex items-start" style={{ gap: "0.94cqw", padding: "1cqw 1.25cqw", borderRadius: look.r(1), background: note.now ? C.surface : "transparent", border: `1px solid ${note.now ? C.line : "transparent"}`, ...rise(note.p, 0.8) }}>
            <span className="grid shrink-0 place-items-center" style={{ width: "2.2cqw", height: "2.2cqw", borderRadius: look.r(0.7), background: note.now ? C.accent : C.soft, color: note.now ? C.accentInk : look.onSoft, fontFamily: look.mono, fontSize: "1cqw", fontWeight: 700 }}>{at + 1}</span>
            <span style={{ fontSize: "1.4cqw", lineHeight: 1.35, fontWeight: note.now ? 700 : 500, color: note.now ? C.ink : C.muted }}>
              <span style={{ fontFamily: look.mono, color: C.brand }}>{note.text}</span>{note.label ? ` · ${note.label}` : ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- compare ----------------------------------------------------------------------------------------------------------

function useColumns() {
  const { scene } = useFrame();
  return (scene.columns ?? []).slice(0, 2);
}

function CompareColumns() {
  const { look, scene, clock } = useFrame();
  const { C } = look;
  const tween = useTween();
  const columns = useColumns();
  return (
    <div className="flex h-full flex-col justify-center">
      <Heading color={C.brand}>{scene.heading}</Heading>
      <div className="grid grid-cols-2" style={{ marginTop: "2.3cqw", gap: "2.2cqw" }}>
        {columns.map((column, index) => (
          <div key={index} style={{ borderRadius: look.r(1.6), padding: "2cqw 2.2cqw", ...look.card, borderTop: `0.47cqw solid ${index === 0 ? C.brand : C.accent}`, ...rise(tween(clock ? sentenceTime(clock, index) : 0, 0.5), 1.4) }}>
            <p className="m-0" style={{ fontFamily: "inherit", fontSize: "1.9cqw", fontWeight: 800, color: index === 0 ? C.brand : C.ink }}>{column.title}</p>
            <ul className="m-0 flex list-none flex-col p-0" style={{ gap: "0.8cqw", marginTop: "1.4cqw", fontSize: "1.6cqw", color: C.muted }}>
              {column.items.map((item, at) => <li key={at} className="flex" style={{ gap: "0.8cqw" }}><span style={{ color: index === 0 ? C.brand : C.accent }}>•</span>{item}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function CompareTable() {
  const { look, scene } = useFrame();
  const { C } = look;
  const tween = useTween();
  const columns = useColumns();
  const rows = Math.max(0, ...columns.map((column) => column.items.length));
  return (
    <div className="flex h-full flex-col justify-center">
      <Heading color={C.brand}>{scene.heading}</Heading>
      <div className="overflow-hidden" style={{ marginTop: "2.3cqw", borderRadius: look.r(1.4), ...look.card, ...rise(tween(0.4, 0.6), 1.4) }}>
        <div className="grid grid-cols-2" style={{ background: C.soft, color: look.onSoft, fontSize: "1.7cqw", fontWeight: 800 }}>
          {columns.map((column, index) => <div key={index} style={{ padding: "1.2cqw 2cqw" }}>{column.title}</div>)}
        </div>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="grid grid-cols-2" style={{ borderTop: `1px solid ${C.line}`, fontSize: "1.55cqw", ...rise(tween(0.8 + row * 0.35), 0.6) }}>
            {columns.map((column, index) => <div key={index} style={{ padding: "1cqw 2cqw", color: index === 0 ? C.ink : C.muted }}>{column.items[row] ?? ""}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- takeaway ---------------------------------------------------------------------------------------------------------

function TakeawayCard() {
  const { look, scene, clock } = useFrame();
  const { C } = look;
  const tween = useTween();
  const active = useActive(scene.lines.length);
  return (
    <div className="relative h-full overflow-hidden" style={{ borderRadius: look.r(2.2), background: `linear-gradient(135deg, ${C.deep} 0%, ${C.brand} 150%)`, color: "#FFFFFF", padding: "3.4cqw 4.4cqw" }}>
      <div aria-hidden className="absolute rounded-full" style={{ right: "-9cqw", top: "-12cqw", width: "36cqw", height: "36cqw", background: `radial-gradient(circle, ${alpha(C.accent, 0.3)} 0%, ${alpha(C.accent, 0)} 68%)` }} />
      <Heading size={3.4}>{scene.heading}</Heading>
      <div className="relative flex flex-col" style={{ marginTop: "2.6cqw", gap: "1.6cqw" }}>
        {scene.lines.map((line, at) => {
          const on = tween(clock ? lineAt(scene, at, scene.lines.length, clock) : 0, 0.5);
          return (
            <div key={at} className="flex items-center" style={{ gap: "1.7cqw", opacity: on * (!clock || at === active ? 1 : 0.65), transform: `translateX(${((1 - on) * -2.2).toFixed(3)}cqw)` }}>
              <span className="grid shrink-0 place-items-center" style={{ width: "4.4cqw", height: "4.4cqw", borderRadius: look.r(1.4), background: C.accent, color: C.accentInk, fontFamily: look.mono, fontSize: "2cqw", fontWeight: 700 }}>{at + 1}</span>
              <span style={{ fontSize: "2.65cqw", fontWeight: 700, letterSpacing: "-0.01em" }}>{line}</span>
            </div>
          );
        })}
      </div>
      <div className="absolute flex items-center" style={{ right: "3.75cqw", bottom: "3.1cqw", gap: "0.94cqw", ...rise(tween(clock ? clock.length - 2.5 : 0, 0.6), 0.9) }}>
        <BrandMark size={3.1} inverse />
        <span style={{ fontSize: "1.56cqw", fontWeight: 800 }}>{look.style.name}</span>
      </div>
    </div>
  );
}

function TakeawayTiles() {
  const { look, scene, clock } = useFrame();
  const { C } = look;
  const tween = useTween();
  const tiles = [
    { bg: C.surface, fg: C.ink, num: C.brand },
    { bg: C.brand, fg: "#FFFFFF", num: "#FFFFFF" },
    { bg: C.deep, fg: "#FFFFFF", num: C.accent },
  ];
  return (
    <div className="flex h-full flex-col justify-center">
      <Heading size={3.6}>{scene.heading}</Heading>
      <div className="flex" style={{ marginTop: "2.6cqw", gap: "2cqw" }}>
        {scene.lines.map((line, at) => {
          const tile = tiles[at % tiles.length];
          const on = tween(clock ? lineAt(scene, at, scene.lines.length, clock) : 0, 0.55);
          return (
            <div key={at} style={{ flex: 1, minHeight: "20cqw", padding: "1.9cqw 2.1cqw", borderRadius: look.r(2), background: tile.bg, color: tile.fg, border: `1px solid ${C.line}`, boxShadow: look.shadow(0.4), ...rise(on, 3) }}>
              <div style={{ fontSize: "7cqw", lineHeight: 1, fontWeight: 800, letterSpacing: "-0.04em", color: tile.num }}>{at + 1}</div>
              <div style={{ marginTop: "1.25cqw", fontSize: "2.3cqw", lineHeight: 1.2, fontWeight: 800 }}>{line}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---- a course on the instructor's PowerPoint template ------------------------------------------------------------------

/**
 * The scene drawn on its kind's layout from the template (BR-AIS-12): the template's background, shapes and text boxes,
 * filled with the scene. The frame keeps the template's own aspect, letterboxed in the 16:9 view.
 */
function TemplateScene() {
  const { look, scene, page, assets } = useFrame();
  const template = look.style.template!;
  const layout = template.layouts.find((item) => item.index === template.mapping[scene.kind]) ?? template.layouts[0];
  const at = (box: { x: number; y: number; w: number; h: number }): CSSProperties => ({ position: "absolute", left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` });
  const bodies = layout.texts.filter((text) => text.role === "body");
  const hasNumber = layout.texts.some((text) => text.role === "slideNumber");
  return (
    <div className="absolute inset-0 grid place-items-center" style={{ background: "#000000" }}>
      <div className="@container relative overflow-hidden" style={{ aspectRatio: String(template.aspect), width: template.aspect >= 16 / 9 ? "100%" : "auto", height: template.aspect >= 16 / 9 ? "auto" : "100%", background: layout.background?.color ?? "#FFFFFF" }}>
        {layout.background?.imageKey ? <img alt="" src={assets?.[layout.background.imageKey] ?? layout.background.imageKey} className="absolute inset-0 size-full object-cover" /> : null}
        {layout.shapes.map((shape, index) => shape.type === "image" && shape.imageKey
          ? <img key={index} alt="" src={assets?.[shape.imageKey] ?? shape.imageKey} style={{ ...at(shape.box), objectFit: "contain" }} />
          : shape.type === "line"
            ? <div key={index} style={{ ...at(shape.box), height: 0, borderTop: `0.15cqw solid ${shape.stroke ?? shape.fill ?? look.C.line}` }} />
            : <div key={index} style={{ ...at(shape.box), background: shape.fill, border: shape.stroke ? `0.12cqw solid ${shape.stroke}` : undefined, borderRadius: shape.type === "ellipse" ? "50%" : shape.type === "roundRect" ? "1.2cqw" : 0 }} />)}
        {layout.texts.map((text, index) => (
          <div key={index} className="flex flex-col overflow-hidden" style={{ ...at(text.box), justifyContent: text.role === "title" ? "flex-end" : "flex-start", textAlign: text.align ?? "left", fontFamily: text.font ? FONT_FAMILY[text.font] : look.sans, color: text.color ?? look.C.ink, fontSize: `${((text.size ?? (text.role === "title" ? 0.07 : 0.04)) * 100) / template.aspect}cqw`, fontWeight: text.bold || text.role === "title" ? 700 : 500, lineHeight: 1.2 }}>
            <TemplateText text={text} bodyIndex={bodies.indexOf(text)} bodies={bodies.length} />
          </div>
        ))}
        {page && !hasNumber ? <div className="absolute" style={{ right: "2.5cqw", bottom: "1.6cqw", fontFamily: look.mono, fontSize: "1.2cqw", color: look.C.muted }}>{page.index + 1} / {page.total}</div> : null}
      </div>
    </div>
  );
}

function TemplateText({ text, bodyIndex, bodies }: { text: TemplateText; bodyIndex: number; bodies: number }) {
  const { look, scene, page, clock } = useFrame();
  const tween = useTween();
  if (text.role === "title") return <>{scene.heading}</>;
  if (text.role === "subtitle") return scene.kind === "title" ? <>{scene.lines[0] ?? ""}</> : null;
  if (text.role === "footer") return <>{look.style.name}</>;
  if (text.role === "slideNumber") return page ? <>{page.index + 1}</> : null;
  if (scene.kind === "title") return bodyIndex === 0 ? <>{scene.lines[0] ?? ""}</> : null;
  if (scene.kind === "code") return bodyIndex === 0 ? <><CodeBlock size={1.6} />{scene.lines[0] ? <p className="m-0" style={{ fontFamily: "inherit", marginTop: "1.2cqw", fontSize: "0.8em" }}>{scene.lines[0]}</p> : null}</> : null;
  const columns = scene.columns ?? [];
  if (scene.kind === "compare" && bodies >= 2) {
    const column = columns[bodyIndex];
    if (!column) return null;
    return (
      <>
        <strong>{column.title}</strong>
        <ul className="m-0" style={{ paddingLeft: "1.2em" }}>{column.items.map((item, at) => <li key={at}>{item}</li>)}</ul>
      </>
    );
  }
  if (bodyIndex > 0) return null;
  const items = scene.kind === "compare" ? columns.map((column) => `${column.title}: ${column.items.join(", ")}`) : scene.lines;
  return (
    <ul className="m-0 flex flex-col" style={{ paddingLeft: "1.2em", gap: "0.4em" }}>
      {items.map((item, at) => <li key={at} style={{ opacity: tween(clock ? lineAt(scene, at, items.length, clock) : 0, 0.4) }}>{item}</li>)}
    </ul>
  );
}
