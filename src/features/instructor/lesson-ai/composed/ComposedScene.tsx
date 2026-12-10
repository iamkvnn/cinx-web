import { createContext, createElement, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject, type SVGProps } from "react";
import type { Illustration, IllustrationAttrs, ItemMarker, LayoutDecor, LayoutItems, LayoutRegion, LayoutVariant, RegionAlign, RegionEmphasis, Surface } from "@/shared/types/lesson-style";
import { cn } from "@/shared/lib/utils";
import { FrameContext, rise, useActive, useFrame, useTween } from "../frame-context";
import { CodeBlock } from "../frame-parts";
import { NUMERAL_WIDTH, PART_NUMBERS } from "../style/components";
import { alpha, type Look } from "../style/looks";
import { lineAt, sentenceTime } from "../style/timing";
import { cellRect, decorRect, fromHeight, METRICS, stepSize, TILE_CAP, typeStyle } from "./geometry";
import { groundOf, paddingOf, radiusOf, surfaceStyle, toneColor, type Ground } from "./ground";
import { Icon } from "./Icon";
import { findIcon } from "./icon-pack";
import { useFit, useFontsTick } from "./use-fit";

interface Fitting {
  fonts: number;
  signature: string;
  report: (key: string, overflowing: boolean) => void;
}
const FitContext = createContext<Fitting>({ fonts: 0, signature: "", report: () => undefined });

const JUSTIFY: Record<RegionAlign, CSSProperties["justifyContent"]> = { start: "flex-start", center: "center", end: "flex-end" };
const TEXT_ALIGN: Record<RegionAlign, CSSProperties["textAlign"]> = { start: "left", center: "center", end: "right" };

/** Marker sizes as fractions of the page height: an icon, a dot. */
const ICON_SIZE = 0.045;
const DOT_SIZE = 0.014;
/** A rule's thickness, as a fraction of the page height. */
const RULE = 0.008;
/** Free-form shape data is drawn only when it matches what the schemas allow (`style-spec.schema.json` › decor, `illustration.schema.json`). */
const POINTS = /^[0-9. ,-]+$/;
const PATH = /^[MLHVCSQTAZmlhvcsqtaz0-9 ,.-]+$/;

/**
 * A layout-set variant drawn: decor and regions on the 24 × 12 grid (BR-AIS-22), regions in the order of their `layer`. The
 * page fill and the page frame (brand, title, progress, page number) are drawn by `SceneView`. Text shrinks to fit its
 * region down to `minScale` and the scene is marked overflowing past that (`Frame.onOverflow`), so a layout the model wrote
 * cannot put text off the page.
 */
export function ComposedScene({ variant, ground, still }: { variant: LayoutVariant; ground: Ground; still?: boolean }) {
  const { look, scene, clock, onOverflow } = useFrame();
  const fonts = useFontsTick();
  const over = useRef(new Set<string>());
  const report = useCallback((key: string, overflowing: boolean) => {
    const before = over.current.size;
    if (overflowing) over.current.add(key);
    else over.current.delete(key);
    if (over.current.size !== before) onOverflow?.(over.current.size > 0);
  }, [onOverflow]);
  useEffect(() => {
    const regions = over.current;
    return () => {
      if (regions.size) onOverflow?.(false);
      regions.clear();
    };
  }, [onOverflow]);
  const signature = JSON.stringify([scene.heading, scene.lines, scene.columns, scene.code, scene.icons, scene.label, scene.illustration]);
  // a pull quote takes the first line; a lines region on the same page shows the rest
  const skip = scene.lines.length && variant.regions.some((region) => region.role === "quote") ? 1 : 0;
  // later in the document paints on top: a stable sort by layer is the stacking order, with no z-index
  const ordered = variant.regions.map((region, at) => ({ region, at })).sort((a, b) => (a.region.layer ?? 0) - (b.region.layer ?? 0) || a.at - b.at);
  return (
    <FitContext.Provider value={{ fonts, signature, report }}>
      <div className={cn("absolute inset-0", !still && !clock && "animate-fade-in")}>
        {variant.decor?.map((decor, at) => <Decor key={`d${at}`} decor={decor} look={look} />)}
        {ordered.map(({ region, at }) => <Region key={`r${at}`} id={`r${at}`} region={region} ground={ground} skip={skip} />)}
      </div>
    </FitContext.Provider>
  );
}

/** The CSS angle (0 up, 90 right) as the two ends of an SVG gradient over the shape's own box. */
function gradientEnds(angle: number) {
  const a = (angle * Math.PI) / 180;
  const dx = Math.sin(a) / 2;
  const dy = -Math.cos(a) / 2;
  return { x1: 0.5 - dx, y1: 0.5 - dy, x2: 0.5 + dx, y2: 0.5 + dy };
}

/**
 * A shape behind the regions, in a palette role, optionally turned (`rotate`) and fading to another role (`gradient`): a circle
 * is the largest that fits its box, a line a rule along its long side, a band a plain rectangle, a polygon or a path stretched
 * over its box from its own 0–100 coordinates. A rect, band or polygon with a `pattern` draws it instead of the flat fill; a
 * glyph is large type filling its box; a motif is the course's drawing, kept in its proportions and centred.
 */
function Decor({ decor, look }: { decor: LayoutDecor; look: Look }) {
  const gradientId = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const box = decorRect(decor.at, decor.bleed);
  const opacity = decor.opacity ?? 1;
  const turn = decor.rotate ? `rotate(${decor.rotate}deg)` : undefined;
  if (decor.shape === "glyph") return decor.fill ? <GlyphDecor decor={decor} box={box} look={look} opacity={opacity} turn={turn} /> : null;
  if (decor.shape === "motif") return <MotifDecor box={box} look={look} opacity={opacity} turn={turn} />;
  if (!decor.fill) return null;
  const fill = look.C[decor.fill];
  if (decor.pattern && (decor.shape === "rect" || decor.shape === "band" || decor.shape === "polygon")) {
    return <PatternDecor decor={decor} box={box} fill={fill} radius={decor.shape === "rect" ? radiusOf(look) : undefined} opacity={opacity} turn={turn} />;
  }
  const gradient = decor.gradient ? { to: look.C[decor.gradient.to], angle: decor.gradient.angle ?? 180 } : null;
  const paint = gradient ? `linear-gradient(${gradient.angle}deg, ${fill}, ${gradient.to})` : fill;
  const at = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: "absolute", left: `${x}cqw`, top: `${y}cqw`, width: `${w}cqw`, height: `${h}cqw`, background: paint, opacity, transform: turn });
  if (decor.shape === "circle") {
    const d = Math.min(box.w, box.h);
    return <div aria-hidden style={{ ...at(box.x + (box.w - d) / 2, box.y + (box.h - d) / 2, d, d), borderRadius: "50%" }} />;
  }
  if (decor.shape === "line") {
    const thick = fromHeight(RULE);
    return <div aria-hidden style={{ ...(box.w >= box.h ? at(box.x, box.y + (box.h - thick) / 2, box.w, thick) : at(box.x + (box.w - thick) / 2, box.y, thick, box.h)), borderRadius: `${thick}cqw` }} />;
  }
  if (decor.shape === "polygon" || decor.shape === "path") {
    const data = decor.shape === "polygon" ? decor.points : decor.d;
    if (!data || !(decor.shape === "polygon" ? POINTS : PATH).test(data)) return null;
    const ends = gradientEnds(gradient?.angle ?? 180);
    const shape = createElement(decor.shape === "polygon" ? "polygon" : "path", { [decor.shape === "polygon" ? "points" : "d"]: data, fill: gradient ? `url(#${gradientId})` : fill });
    return (
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", left: `${box.x}cqw`, top: `${box.y}cqw`, width: `${box.w}cqw`, height: `${box.h}cqw`, opacity, transform: turn, overflow: "visible" }}>
        {gradient ? <defs><linearGradient id={gradientId} {...ends}><stop offset="0" stopColor={fill} /><stop offset="1" stopColor={gradient.to} /></linearGradient></defs> : null}
        {shape}
      </svg>
    );
  }
  return <div aria-hidden style={{ ...at(box.x, box.y, box.w, box.h), borderRadius: decor.shape === "rect" ? radiusOf(look) : undefined }} />;
}

// ---- glyph, pattern, motif ------------------------------------------------------------------------------------------------

/** The text a glyph draws: the scene's two-digit place in the lesson, the first word of its heading, or the literal. */
function glyphText(glyph: NonNullable<LayoutDecor["glyph"]>, heading: string, index: number | undefined) {
  if (glyph.source === "sceneNumber") return String((index ?? 0) + 1).padStart(2, "0");
  if (glyph.source === "headingWord") return heading.trim().split(/\s+/)[0] ?? "";
  return (glyph.text ?? "").slice(0, 3);
}

/**
 * Large type used as a shape (`layout-metrics.json` › glyph): the style's font at the glyph weight, as tall as `fill` of the box
 * and shrunk to the box's width, centred. The width is measured once the fonts have loaded; the ratio does not change with the
 * page's size, because the type and the box are both in cqw.
 */
function GlyphDecor({ decor, box, look, opacity, turn }: { decor: LayoutDecor; box: { x: number; y: number; w: number; h: number }; look: Look; opacity: number; turn: string | undefined }) {
  const { scene, page } = useFrame();
  const fonts = useFontsTick();
  const room = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [shrink, setShrink] = useState(1);
  const value = decor.glyph ? glyphText(decor.glyph, scene.heading, page?.index) : "";
  useLayoutEffect(() => {
    const a = room.current;
    const c = text.current;
    if (!a || !c || !c.offsetWidth) return;
    setShrink(Math.min(1, a.clientWidth / c.offsetWidth));
  }, [value, fonts, look.style.font]);
  if (!value || !decor.fill) return null;
  const { weight, fill } = METRICS.glyph;
  return (
    <div ref={room} aria-hidden style={{ position: "absolute", left: `${box.x}cqw`, top: `${box.y}cqw`, width: `${box.w}cqw`, height: `${box.h}cqw`, display: "flex", alignItems: "center", justifyContent: "center", opacity, transform: turn, pointerEvents: "none" }}>
      <span ref={text} style={{ flexShrink: 0, whiteSpace: "nowrap", fontFamily: look.sans, fontWeight: weight, fontSize: `${box.h * fill}cqw`, lineHeight: 1, color: look.C[decor.fill], transform: shrink < 1 ? `scale(${shrink.toFixed(4)})` : undefined }}>{value}</span>
    </div>
  );
}

/** The ids and tile of one pattern kind: lengths in cqw, the lines and dots on the tile's edges so that tiles join into the pattern. */
function patternTile(kind: NonNullable<LayoutDecor["pattern"]>["kind"], size: number, stroke: number, dot: number, colour: string) {
  const line = { stroke: colour, strokeWidth: stroke, fill: "none" };
  switch (kind) {
    case "grid": return <path d={`M0 0H${size}M0 ${size}H${size}M0 0V${size}M${size} 0V${size}`} {...line} />;
    case "stripes": return <path d={`M0 0H${size}M0 ${size}H${size}`} {...line} />;
    case "diagonal": return <path d={`M${-stroke * 2} ${size + stroke * 2}L${size + stroke * 2} ${-stroke * 2}`} {...line} />;
    default: return <>{[[0, 0], [size, 0], [0, size], [size, size]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={dot / 2} fill={colour} />)}</>;
  }
}

/**
 * A rect, band or polygon filled with a repeating pattern in its fill role (`layout-metrics.json` › pattern), at the shape's
 * opacity. The svg counts in cqw, so lengths are the metrics' fractions of the page height; a polygon clips the pattern.
 */
function PatternDecor({ decor, box, fill, radius, opacity, turn }: { decor: LayoutDecor; box: { x: number; y: number; w: number; h: number }; fill: string; radius: string | undefined; opacity: number; turn: string | undefined }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { pattern } = METRICS;
  const kind = decor.pattern!.kind;
  const size = fromHeight(pattern.spacing * (decor.pattern!.scale ?? pattern.defaultScale));
  let clip: string | null = null;
  if (decor.shape === "polygon") {
    if (!decor.points || !POINTS.test(decor.points)) return null;
    clip = decor.points.trim().split(/\s+/).map((pair) => pair.split(",").map((n) => Number(n) / 100).join(",")).join(" ");
  }
  return (
    <div aria-hidden style={{ position: "absolute", left: `${box.x}cqw`, top: `${box.y}cqw`, width: `${box.w}cqw`, height: `${box.h}cqw`, opacity, transform: turn, borderRadius: radius, overflow: clip ? "visible" : "hidden", pointerEvents: "none" }}>
      <svg viewBox={`0 0 ${box.w} ${box.h}`} preserveAspectRatio="none" style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}>
        <defs>
          <pattern id={`p${id}`} width={size} height={size} patternUnits="userSpaceOnUse">{patternTile(kind, size, fromHeight(pattern.stroke), fromHeight(pattern.dot), fill)}</pattern>
          {clip ? <clipPath id={`c${id}`} clipPathUnits="objectBoundingBox"><polygon points={clip} /></clipPath> : null}
        </defs>
        <rect width={box.w} height={box.h} fill={`url(#p${id})`} clipPath={clip ? `url(#c${id})` : undefined} />
      </svg>
    </div>
  );
}

/** The course motif (`style.artDirection.motif`) in a box, as large as fits and kept in its proportions, centred; nothing when the style has none. */
function MotifDecor({ box, look, opacity, turn }: { box: { x: number; y: number; w: number; h: number }; look: Look; opacity: number; turn: string | undefined }) {
  const art = look.style.artDirection?.motif;
  if (!art?.nodes.length) return null;
  const aspect = Math.min(Math.max(art.aspect ?? 1, 0.5), 2.5);
  const width = Math.max(0, Math.min(box.w, box.h * aspect));
  return (
    <div aria-hidden style={{ position: "absolute", left: `${box.x}cqw`, top: `${box.y}cqw`, width: `${box.w}cqw`, height: `${box.h}cqw`, display: "flex", alignItems: "center", justifyContent: "center", opacity, transform: turn, pointerEvents: "none" }}>
      <IllustrationSvg art={art} width={width} aspect={aspect} C={look.C} />
    </div>
  );
}

/** Whether a region has something to draw: a quote, a label, an illustration or the lines left after a quote may have nothing, and then it draws no surface either. */
function hasContent(region: LayoutRegion, scene: { lines: string[]; label?: string | null; illustration?: Illustration | null }, skip: number) {
  switch (region.role) {
    case "illustration": return Boolean(scene.illustration?.nodes.length);
    case "label": return Boolean(scene.label);
    case "quote":
    case "notice": return scene.lines.length > 0;
    case "lines": return scene.lines.length > skip;
    default: return true;
  }
}

/** The box of one region: its surface, its room (where the text shrinks to fit) and the content. A label is a chip: its surface hugs the text, centred in the box. */
function Region({ id, region, ground: page, skip }: { id: string; region: LayoutRegion; ground: Ground; skip: number }) {
  const { look, scene } = useFrame();
  const fitting = useContext(FitContext);
  const box = cellRect(region.at);
  // the code block is its own surface: a code region draws none around it (layout-guide.md)
  const surface = region.role === "code" ? undefined : region.surface;
  const ground = groundOf(look, surface, page);
  const align = region.align ?? "start";
  const chip = region.role === "label";
  const centred = chip || region.role === "illustration";
  const pad = paddingOf(surface);
  const { room, content } = useFit<HTMLDivElement, HTMLDivElement>(`${id}${JSON.stringify(region)}${fitting.signature}`, fitting.fonts, (over) => fitting.report(id, over));
  if (!hasContent(region, scene, skip)) return null;
  // a region with a surface is framed at its box; one without (code, bare text) is framed around what it holds
  const hug = region.emphasis && (!surface || surface === "none") ? <Emphasis kind={region.emphasis} look={look} radius={radiusOf(look)} /> : null;
  return (
    <div style={{ position: "absolute", left: `${box.x}cqw`, top: `${box.y}cqw`, width: `${box.w}cqw`, height: `${box.h}cqw`, boxSizing: "border-box", display: "flex", flexDirection: "column", padding: chip ? `0 ${pad * 0.6}cqw` : `${pad}cqw`, borderRadius: radiusOf(look), color: ground.ink, transform: region.rotate && region.role !== "lines" && region.role !== "columns" ? `rotate(${region.rotate}deg)` : undefined, ...surfaceStyle(look, surface, page) }}>
      {/* while measuring, a line mid-entrance counts at its place: the transforms are switched off */}
      <div ref={room} className="relative flex min-h-0 min-w-0 flex-1 flex-col [&[data-measuring]_*]:transform-none!" style={{ justifyContent: JUSTIFY[region.valign ?? (centred ? "center" : "start")], ["--fit" as string]: 1 }}>
        {region.role === "code" ? <CodeRegion region={region} measure={content} emphasis={hug} /> : (
          <div ref={content} className="relative w-full shrink-0" style={{ textAlign: TEXT_ALIGN[align] }}>
            <RegionBody region={region} ground={ground} skip={skip} />
            {hug}
          </div>
        )}
      </div>
      {region.emphasis && surface && surface !== "none" ? <Emphasis kind={region.emphasis} look={look} radius={radiusOf(look)} /> : null}
    </div>
  );
}

const EMPHASES = new Set<string>(["frame", "selected", "underline"]);

/**
 * The region's focal mark, in the accent role, drawn after its content so it sits above the surface (`layout-metrics.json` ›
 * emphasis). A frame is a stroke centred on the region's edge pushed out by `outset`; `selected` adds a square handle on its
 * bottom-right corner; an underline is a bar a gap below the region, at its start.
 */
function Emphasis({ kind, look, radius }: { kind: RegionEmphasis; look: Look; radius: string }) {
  if (!EMPHASES.has(kind)) return null;
  const { stroke, outset, handle, underline } = METRICS.emphasis;
  const colour = look.C.accent;
  if (kind === "underline") {
    return <div aria-hidden style={{ position: "absolute", left: 0, top: "100%", width: `${underline.width * 100}%`, height: `${fromHeight(underline.height)}cqw`, marginTop: `${fromHeight(underline.gap)}cqw`, background: colour, pointerEvents: "none" }} />;
  }
  const line = fromHeight(stroke);
  const out = fromHeight(outset) + line / 2;
  const size = fromHeight(handle);
  return (
    <div aria-hidden style={{ position: "absolute", inset: `${-out}cqw`, border: `${line}cqw solid ${colour}`, borderRadius: radius, pointerEvents: "none" }}>
      {kind === "selected" ? <span style={{ position: "absolute", right: `${-(size / 2 + line / 2)}cqw`, bottom: `${-(size / 2 + line / 2)}cqw`, width: `${size}cqw`, height: `${size}cqw`, background: colour }} /> : null}
    </div>
  );
}

function RegionBody({ region, ground, skip }: { region: LayoutRegion; ground: Ground; skip: number }) {
  switch (region.role) {
    case "heading": return <HeadingText region={region} ground={ground} />;
    case "subtitle": return <SubtitleText region={region} ground={ground} />;
    case "notice": return <NoticeText region={region} ground={ground} />;
    case "lines": return <LinesBody region={region} ground={ground} skip={skip} />;
    case "quote": return <QuoteText region={region} ground={ground} />;
    case "label": return <LabelText region={region} ground={ground} />;
    case "illustration": return <IllustrationBody region={region} />;
    case "columns": return <ColumnsBody region={region} ground={ground} />;
    case "logo": return <LogoMark region={region} ground={ground} />;
    default: return null;
  }
}

// ---- text roles ---------------------------------------------------------------------------------------------------------

/** The heading in the course's heading style (`components.json` › heading): plain, a rule under it, a bar beside it, a kicker above it or a numbered badge before it. */
function HeadingText({ region, ground }: { region: LayoutRegion; ground: Ground }) {
  const { look, scene, page } = useFrame();
  const tween = useTween();
  const step = region.step ?? "h1";
  const text = <h3 className="m-0" style={{ ...typeStyle(step), color: toneColor(look, ground, region.tone, step), minWidth: 0 }}>{scene.heading}</h3>;
  const n = PART_NUMBERS.heading;
  const mark = ground.onDark ? ground.mark : look.C.brand;
  const number = page ? String(page.index + 1).padStart(2, "0") : "";
  const motion = rise(tween(0.1));
  const justify = JUSTIFY[region.align ?? "start"];
  switch (look.parts.heading) {
    case "underline":
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: justify, ...motion }}>
          {text}
          <span aria-hidden style={{ width: `${fromHeight(n.rule.width)}cqw`, height: `${fromHeight(n.rule.height)}cqw`, marginTop: `${fromHeight(n.rule.gap)}cqw`, background: look.C.accent }} />
        </div>
      );
    case "bar":
      return (
        <div style={{ display: "flex", justifyContent: justify, alignItems: "stretch", gap: `${fromHeight(n.bar.gap)}cqw`, ...motion }}>
          <span aria-hidden style={{ flexShrink: 0, width: `${fromHeight(n.bar.width)}cqw`, background: mark }} />
          {text}
        </div>
      );
    case "kicker":
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: justify, gap: `${fromHeight(n.kicker.gap)}cqw`, ...motion }}>
          {number ? (
            <span className="flex items-center" style={{ gap: "0.8cqw", fontFamily: look.mono, fontSize: `${fromHeight(n.kicker.size)}cqw`, fontWeight: 700, letterSpacing: "0.18em", color: ground.onDark ? ground.mark : look.C.brand }}>
              <span aria-hidden style={{ width: "2.2cqw", height: "0.16cqw", background: look.C.accent }} />{number}
            </span>
          ) : null}
          {text}
        </div>
      );
    case "number":
      return (
        <div style={{ display: "flex", justifyContent: justify, alignItems: "flex-start", gap: `${fromHeight(n.badge.gap)}cqw`, ...motion }}>
          {number ? <span aria-hidden className="grid shrink-0 place-items-center" style={{ width: `${fromHeight(n.badge.size)}cqw`, height: `${fromHeight(n.badge.size)}cqw`, borderRadius: look.r(0.5), background: ground.onDark ? "#FFFFFF" : look.C.brand, color: ground.onDark ? look.C.brand : "#FFFFFF", fontFamily: look.mono, fontSize: `${fromHeight(n.badge.size) * 0.45}cqw`, fontWeight: 700 }}>{number}</span> : null}
          {text}
        </div>
      );
    default:
      return <div style={motion}>{text}</div>;
  }
}

/** The title scene's subtitle: its lines, one per row. */
function SubtitleText({ region, ground }: { region: LayoutRegion; ground: Ground }) {
  const { look, scene } = useFrame();
  const tween = useTween();
  const step = region.step ?? "body";
  if (!scene.lines.length) return null;
  return <div className="m-0" style={{ ...typeStyle(step), whiteSpace: "pre-line", color: toneColor(look, ground, region.tone, step), ...rise(tween(0.9)) }}>{scene.lines.join("\n")}</div>;
}

/** A code scene's line to notice: its lines joined by a space, coming in on the first line's sentence. */
function NoticeText({ region, ground }: { region: LayoutRegion; ground: Ground }) {
  const { look, scene, clock } = useFrame();
  const tween = useTween();
  const step = region.step ?? "caption";
  if (!scene.lines.length) return null;
  return <div className="m-0" style={{ ...typeStyle(step), color: toneColor(look, ground, region.tone, step), ...rise(tween(clock ? lineAt(scene, 0, 1, clock) : 0, 0.5), 0.8) }}>{scene.lines.join(" ")}</div>;
}

/** A pull quote: the scene's first line, large; it comes in with the first line. */
function QuoteText({ region, ground }: { region: LayoutRegion; ground: Ground }) {
  const { look, scene, clock } = useFrame();
  const tween = useTween();
  const step = region.step ?? "h2";
  if (!scene.lines[0]) return null;
  return <div className="m-0" style={{ ...typeStyle(step), color: toneColor(look, ground, region.tone, step), ...rise(tween(clock ? lineAt(scene, 0, scene.lines.length, clock) : 0, 0.5), 1.1) }}>{scene.lines[0]}</div>;
}

/** The scene's short tag ("Bước 1", "Lưu ý"), in bold. */
function LabelText({ region, ground }: { region: LayoutRegion; ground: Ground }) {
  const { look, scene } = useFrame();
  const step = region.step ?? "caption";
  if (!scene.label) return null;
  return <div className="m-0" style={{ ...typeStyle(step, 1, 700), color: toneColor(look, ground, region.tone, step) }}>{scene.label}</div>;
}

/** The style's logo (its dark variant on a dark page), or the brand's name in brand colour (white on a dark page). */
function LogoMark({ region, ground }: { region: LayoutRegion; ground: Ground }) {
  const { look, assets } = useFrame();
  const { style, C } = look;
  const box = cellRect(region.at);
  const dark = ground.onDark || look.dark;
  const key = (dark ? style.logo?.dark : style.logo?.light) ?? style.logo?.light ?? style.logo?.dark;
  const step = region.step ?? "h2";
  return (
    <div className="flex w-full" style={{ justifyContent: JUSTIFY[region.align ?? "start"] }}>
      {key
        ? <img alt="" src={assets?.[key] ?? key} style={{ height: `${box.h}cqw`, maxWidth: `${box.w}cqw`, objectFit: "contain" }} />
        : <span style={{ ...typeStyle(step), color: ground.onDark ? "#FFFFFF" : C.brand }}>{style.name}</span>}
    </div>
  );
}

// ---- illustration ---------------------------------------------------------------------------------------------------------

const ILLUSTRATION_TAGS = new Set<string>(["path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const ILLUSTRATION_ROLES = new Set<string>(["brand", "accent", "soft", "deep", "surface", "line", "ink", "muted"]);
const NUMBERS = ["cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "x1", "y1", "x2", "y2"] as const;

/**
 * One node of an illustration as an SVG element built from data: only the tags and attributes the schema allows, a colour only
 * as a palette role (a missing one is `none`), the stroke at its width in the box's own units, kept even when the box is stretched.
 */
function drawNode(tag: string, attrs: IllustrationAttrs, C: Look["C"], width: number, key: number) {
  if (!ILLUSTRATION_TAGS.has(tag)) return null;
  const props: Record<string, unknown> = { key };
  for (const name of NUMBERS) {
    const value = attrs[name];
    if (typeof value === "number" && Number.isFinite(value)) props[name] = value;
  }
  if (attrs.d !== undefined) {
    if (!PATH.test(attrs.d)) return null;
    props.d = attrs.d;
  }
  if (attrs.points !== undefined) {
    if (!POINTS.test(attrs.points)) return null;
    props.points = attrs.points;
  }
  const colour = (role: string | undefined) => (role && ILLUSTRATION_ROLES.has(role) ? C[role as keyof Look["C"]] : "none");
  props.fill = colour(attrs.fill);
  props.stroke = colour(attrs.stroke);
  const stroke = Math.min(Math.max(attrs.strokeWidth ?? 1, 0.25), 6);
  props.style = { strokeWidth: `${((stroke / 100) * width).toFixed(3)}cqw`, vectorEffect: "non-scaling-stroke" };
  if (typeof attrs.opacity === "number") props.opacity = Math.min(Math.max(attrs.opacity, 0.1), 1);
  if (attrs.round) {
    props.strokeLinecap = "round";
    props.strokeLinejoin = "round";
  }
  return createElement(tag, props as SVGProps<SVGElement>);
}

/**
 * The scene's illustration (UC-AIS-09): its 0–100 box, `aspect` wide for each unit of height, as large as fits the region's room
 * and kept in its proportions, aligned by the region; the region draws nothing when the scene has none.
 */
function IllustrationBody({ region }: { region: LayoutRegion }) {
  const { look, scene } = useFrame();
  const art = scene.illustration;
  if (!art?.nodes.length) return null;
  const box = cellRect(region.at);
  const pad = paddingOf(region.surface);
  const aspect = Math.min(Math.max(art.aspect ?? 1, 0.5), 2.5);
  const width = Math.max(0, Math.min(box.w - 2 * pad, (box.h - 2 * pad) * aspect));
  return (
    <div className="flex w-full" style={{ justifyContent: JUSTIFY[region.align ?? "center"] }}>
      <IllustrationSvg art={art} width={width} aspect={aspect} C={look.C} />
    </div>
  );
}

/** An illustration's nodes drawn in a `width` cqw wide box (`aspect` wide for each unit of height); the scene's illustration and the course motif share it. */
function IllustrationSvg({ art, width, aspect, C }: { art: Illustration; width: number; aspect: number; C: Look["C"] }) {
  return (
    <svg role={art.idea ? "img" : undefined} aria-label={art.idea} aria-hidden={art.idea ? undefined : true} viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: `${width}cqw`, height: `${width / aspect}cqw`, display: "block", flexShrink: 0, overflow: "visible" }}>
      {art.nodes.map(([tag, attrs], at) => drawNode(tag, attrs, C, width, at))}
    </svg>
  );
}

// ---- code ---------------------------------------------------------------------------------------------------------------

/**
 * The code block at the region's step. A hidden copy with every line typed is what the fit measures, so the block never
 * outgrows its region as the lines type in.
 */
function CodeRegion({ region, measure, emphasis }: { region: LayoutRegion; measure: RefObject<HTMLDivElement | null>; emphasis?: ReactNode }) {
  const frame = useFrame();
  const size = `calc(${stepSize(region.step ?? "body").toFixed(3)}cqw * var(--fit, 1))`;
  return (
    <>
      <div className="relative w-full shrink-0"><CodeBlock size={size} />{emphasis}</div>
      <div ref={measure} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 w-full">
        <FrameContext.Provider value={{ ...frame, clock: undefined }}><CodeBlock size={size} /></FrameContext.Provider>
      </div>
    </>
  );
}

// ---- lines and columns ----------------------------------------------------------------------------------------------------

const gapOf = (items: LayoutItems | undefined) => fromHeight(METRICS.gap[items?.gap ?? "normal"]);

/**
 * The container of a lines or columns region: a stack whose items hug their text (cards span its width), or a grid of 1 to 4 columns (2 when it does
 * not say) whose tiles share one height: the region's height shared by its rows, capped at 0.34 of the page height.
 */
function Flow({ region, count, children }: { region: LayoutRegion; count: number; children: (tile: number | undefined) => ReactNode }) {
  const items = region.items;
  const gap = gapOf(items);
  if (items?.flow === "grid") {
    const columns = Math.min(Math.max(items.columns ?? 2, 1), 4);
    const rows = Math.max(1, Math.ceil(count / columns));
    const room = cellRect(region.at).h - 2 * paddingOf(region.surface);
    const tile = Math.min((room - (rows - 1) * gap) / rows, fromHeight(TILE_CAP));
    return <div style={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: `${tile}cqw`, gap: `${gap}cqw` }}>{children(tile)}</div>;
  }
  // items on a surface take the region's full width, so a column of cards has one edge on both sides
  const surfaced = items?.surface && items.surface !== "none";
  return <div style={{ display: "flex", flexDirection: "column", alignItems: surfaced ? "stretch" : JUSTIFY[region.align ?? "start"], gap: `${gap}cqw` }}>{children(undefined)}</div>;
}

/** One item: its surface and padding around its content; a grid tile has the grid's tile height and clips what does not fit (the fit then shrinks the text). */
function ItemBox({ surface, parent, tile, style, children }: { surface: Surface | undefined; parent: Ground; tile: number | undefined; style?: CSSProperties; children: (ground: Ground) => ReactNode }) {
  const { look } = useFrame();
  const ground = groundOf(look, surface, parent);
  const size: CSSProperties = tile === undefined ? { maxWidth: "100%" } : { height: `${tile}cqw`, overflow: "hidden" };
  return (
    <div data-tile={tile === undefined ? undefined : ""} style={{ boxSizing: "border-box", padding: `${paddingOf(surface)}cqw`, borderRadius: radiusOf(look), color: ground.ink, ...surfaceStyle(look, surface, parent), ...size, ...style }}>
      {children(ground)}
    </div>
  );
}

/** A number, a dot or an icon at the head of an item; an icon the scene lacks (or icons switched off) is a dot (BR-AIS-26, 28). */
function Marker({ kind, index, iconId, ground, step, stacked }: { kind: ItemMarker; index: number; iconId: string | null | undefined; ground: Ground; step: LayoutRegion["step"] & string; stacked: boolean }) {
  const { look } = useFrame();
  const icon = kind === "icon" && look.style.icons?.enabled !== false && findIcon(iconId) ? iconId : null;
  const shown = kind === "icon" && !icon ? "dot" : kind;
  const line = `calc(${(stepSize(step) * METRICS.steps[step].lineHeight).toFixed(3)}cqw * var(--fit, 1))`;
  // the slot keeps the width of the marker asked for, so a dot standing in for an icon leaves the text aligned
  const list = look.parts.list;
  const n = PART_NUMBERS.list;
  const wide = shown === "number" && list === "numerals";
  const cell: CSSProperties = { display: "flex", alignItems: "center", flexShrink: 0, width: `${fromHeight(wide ? NUMERAL_WIDTH : METRICS.markerWidth[kind])}cqw`, height: stacked ? undefined : line, color: ground.mark };
  if (shown === "number") {
    if (wide) return <span style={{ ...cell, ...typeStyle(step, n.numeral, 300), fontFamily: look.mono, lineHeight: 1 }}>{String(index + 1).padStart(2, "0")}</span>;
    return <span style={{ ...cell, ...typeStyle(step, 1, 700), fontFamily: look.mono }}>{index + 1}{list === "dash" ? "/" : ""}</span>;
  }
  if (shown === "icon") return <span style={cell}><Icon id={icon} size={fromHeight(ICON_SIZE)} /></span>;
  if (list === "dash") return <span style={cell}><span style={{ width: `${fromHeight(n.dash)}cqw`, height: `${fromHeight(n.hairline) * 2.4}cqw`, background: ground.onDark ? ground.mark : look.C.accent }} /></span>;
  if (list === "check") {
    const box = fromHeight(n.check);
    return (
      <span style={cell}>
        <svg aria-hidden width={`${box}cqw`} height={`${box}cqw`} viewBox="0 0 24 24" fill="none" stroke={ground.mark} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="4" />
          <path d="M7 12.5l3.2 3.2L17 9" />
        </svg>
      </span>
    );
  }
  return <span style={cell}><span style={{ width: `${fromHeight(DOT_SIZE)}cqw`, height: `${fromHeight(DOT_SIZE)}cqw`, borderRadius: "50%", background: ground.mark }} /></span>;
}

function LinesBody({ region, ground, skip }: { region: LayoutRegion; ground: Ground; skip: number }) {
  const { look, scene, clock } = useFrame();
  const tween = useTween();
  // timing and icons count the scene's lines from the first; a pull quote on the page has taken the first
  const total = scene.lines.length;
  const lines = scene.lines.slice(skip);
  const count = lines.length;
  const active = useActive(total) - skip;
  const items = region.items;
  const step = region.step ?? "body";
  const marker = items?.marker ?? "none";
  const align = region.align ?? "start";
  const grid = items?.flow === "grid";
  // a narrow tile puts its marker above the text
  const stacked = grid && (items?.columns ?? 2) >= 3 && marker !== "none";
  // the rows list style rules a hairline under every point but the last, on a plain stack only
  const rows = look.parts.list === "rows" && !grid && (items?.surface ?? "none") === "none";
  return (
    <Flow region={region} count={count}>
      {(tile) => lines.map((line, at) => {
        const on = tween(clock ? lineAt(scene, at + skip, total, clock) : 0, 0.5);
        return (
          <ItemBox key={at} surface={items?.surface} parent={ground} tile={tile} style={{ display: "flex", flexDirection: stacked ? "column" : "row", alignItems: stacked ? "flex-start" : "center", justifyContent: stacked ? "center" : undefined, gap: `${fromHeight(METRICS.gap.normal)}cqw`, opacity: on * (!clock || at === active ? 1 : 0.85), ...rise(on, 1.1), ...(rows && at < count - 1 ? { borderBottom: `${fromHeight(PART_NUMBERS.list.hairline)}cqw solid ${ground.onDark ? alpha("#FFFFFF", 0.35) : look.C.line}`, paddingBottom: `${fromHeight(METRICS.gap.normal)}cqw`, alignSelf: "stretch" } : {}) }}>
            {(g) => (
              <>
                {marker !== "none" ? <Marker kind={marker} index={at} iconId={scene.icons?.[at + skip]} ground={g} step={step} stacked={stacked} /> : null}
                <span style={{ ...typeStyle(step), color: toneColor(look, g, region.tone, step), minWidth: 0, overflowWrap: "anywhere", textAlign: TEXT_ALIGN[align], flex: grid ? 1 : undefined }}>{line}</span>
              </>
            )}
          </ItemBox>
        );
      })}
    </Flow>
  );
}

function ColumnsBody({ region, ground }: { region: LayoutRegion; ground: Ground }) {
  const { look, scene, clock } = useFrame();
  const tween = useTween();
  const columns = scene.columns ?? [];
  const items = region.items;
  const step = region.step ?? "body";
  const marker = items?.marker ?? "none";
  const align = region.align ?? "start";
  const withIcons = look.style.icons?.enabled !== false && marker === "icon";
  return (
    <Flow region={region} count={columns.length}>
      {(tile) => columns.map((column, index) => {
        const on = tween(clock ? sentenceTime(clock, index) : 0, 0.5);
        return (
          <ItemBox key={index} surface={items?.surface} parent={ground} tile={tile} style={{ opacity: on, ...rise(on, 1.1), textAlign: TEXT_ALIGN[align] }}>
            {(g) => (
              <>
                <div className="flex items-center" style={{ gap: `${fromHeight(METRICS.gap.normal) * 0.6}cqw`, justifyContent: JUSTIFY[align], color: g.mark }}>
                  {withIcons && findIcon(column.icon) ? <Icon id={column.icon} size={fromHeight(ICON_SIZE)} /> : null}
                  <div className="m-0" style={{ ...typeStyle(step, 1, 800), color: toneColor(look, g, region.tone, step) }}>{column.title}</div>
                </div>
                <ul className="m-0 flex list-none flex-col p-0" style={{ gap: `${fromHeight(METRICS.gap.tight)}cqw`, marginTop: `${fromHeight(METRICS.gap.normal) * 0.7}cqw` }}>
                  {column.items.map((item, at) => (
                    <li key={at} className="flex" style={{ gap: `${fromHeight(METRICS.gap.tight) * 1.4}cqw`, justifyContent: JUSTIFY[align], ...typeStyle(step, 0.85), color: g.muted }}>
                      {marker === "number" ? <span style={{ color: g.mark, fontFamily: look.mono, fontWeight: 700, flexShrink: 0 }}>{at + 1}</span> : marker === "none" ? null : <span aria-hidden style={{ color: g.mark, flexShrink: 0 }}>•</span>}
                      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{item}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </ItemBox>
        );
      })}
    </Flow>
  );
}
