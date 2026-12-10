import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { FeaturedPath } from "@/shared/types/featured";

interface CoursePathRoadProps {
  path: FeaturedPath;
  currentCourseId: string;
  /** false hides the path banner at the finish (a caller that names the path elsewhere). */
  banner?: boolean;
  animate?: boolean;
}

// The operator's road shape (D42, "vẫn để con đường như cũ"). Plane 1600×720, tilted by .croad-plane.
const ROAD = "M120 720 C 420 712, 440 590, 720 572 S 1150 540, 1060 468 S 1260 400, 1500 392";
const FIRST = 0.14;
const SPAN = 0.78;
/** The banner never passes this gutter; with no room right of the flag it rises above the finish. */
const GUTTER = 24;

type Stop = { k: number } | { more: [number, number] };

/** Paths longer than 7 keep first · prev · THIS · next · last and fold the rest into "+N" (D38). */
function stopsOf(n: number, me: number): Stop[] {
  if (n <= 7) return Array.from({ length: n }, (_, k) => ({ k }));
  const keep = [...new Set([0, me - 1, me, me + 1, n - 1].filter((k) => k >= 0 && k < n))].sort((a, b) => a - b);
  const out: Stop[] = [];
  keep.forEach((k, i) => {
    if (i > 0 && k - keep[i - 1] > 1) out.push({ more: [keep[i - 1] + 1, k - 1] });
    out.push({ k });
  });
  return out;
}

/** The hero's path: a 3D road with this course raised, the travelled part lime, and a banner by the finish flag. */
export function CoursePathRoad({ path, currentCourseId, animate = true, banner: showBanner = true }: CoursePathRoadProps) {
  const { t } = useTranslation("course");
  const roadRef = useRef<SVGPathElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const finishRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<{ x: number; y: number }[] | null>(null);
  const [length, setLength] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const [banner, setBanner] = useState<{ x: number; y: number; up: boolean; shift: number; corner?: number } | null>(null);
  const [more, setMore] = useState<{ range: [number, number]; x: number; y: number } | null>(null);

  const courses = path.courses;
  const n = courses.length;
  const me = Math.max(0, courses.findIndex((c) => c.id === currentCourseId));
  const stops = stopsOf(n, me);
  const meJ = stops.findIndex((s) => "k" in s && s.k === me);
  const F = useCallback((j: number) => FIRST + (stops.length > 1 ? j * (SPAN / (stops.length - 1)) : 0), [stops.length]);

  useLayoutEffect(() => {
    const road = roadRef.current;
    if (!road) return;
    const len = road.getTotalLength();
    setLength(len);
    setPoints(stops.map((_, j) => {
      const p = road.getPointAtLength(len * F(j));
      return { x: p.x, y: p.y };
    }));
    // stops is derived from n and me; recompute only when those change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, me, F]);

  // The banner is flat (2D, D41): placed from the finish stop's screen position, on a layer that does not clip.
  const place = useCallback(() => {
    const layer = layerRef.current?.getBoundingClientRect();
    const finish = finishRef.current?.getBoundingClientRect();
    if (!layer || !finish) return;
    setBanner({ x: finish.left - layer.left, y: finish.top - layer.top, up: false, shift: 0 });
  }, []);

  useLayoutEffect(() => {
    if (points) place();
  }, [points, place]);

  // Keep every label inside the box and off its neighbours and their rings; a stop the box clips stays out of reach
  // (inert), as it is out of sight. Runs on layout and resize.
  const spread = useCallback(() => {
    const box = boxRef.current;
    if (!box) return;
    const bounds = box.getBoundingClientRect();
    const rings = [...box.querySelectorAll<HTMLElement>("[data-road-ring]")];
    rings.forEach((ring) => {
      const r = ring.getBoundingClientRect();
      const li = ring.closest("li");
      if (li) li.inert = r.left + r.width / 2 < bounds.left || r.left + r.width / 2 > bounds.right;
    });
    const placed: DOMRect[] = [];
    box.querySelectorAll<HTMLElement>("[data-road-label]").forEach((el) => {
      el.style.translate = "";
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      let dx = 0;
      // its own ring sits right above it, never beside it, so only the neighbours' rings can clash
      const own = el.parentElement?.querySelector("[data-road-ring]");
      const others = rings.filter((ring) => ring !== own).map((ring) => ring.getBoundingClientRect());
      const clash = [...placed, ...others].find((p) => p.left < r.right && p.right > r.left && p.top < r.bottom && p.bottom > r.top);
      if (clash) dx = clash.right + 6 - r.left;
      if (r.right + dx > bounds.right - 8) dx = clash ? clash.left - 6 - r.right : bounds.right - 8 - r.right;
      if (r.left + dx < bounds.left + 8) dx = bounds.left + 8 - r.left;
      // the billboard is drawn at 1.25x, so a screen shift is 1/1.25 in its own units
      if (dx) el.style.translate = `${dx / 1.25}px 0`;
      placed.push(new DOMRect(r.left + dx, r.top, r.width, r.height));
    });
  }, []);

  useLayoutEffect(() => {
    if (points) spread();
  }, [points, spread]);

  useLayoutEffect(() => {
    const layer = layerRef.current?.getBoundingClientRect();
    const card = bannerRef.current;
    if (!banner || banner.corner != null || !layer || !card) return;
    const rect = card.getBoundingClientRect();
    if (!rect.width) return;
    const section = layerRef.current?.closest("section");
    const hits = [...(section?.querySelectorAll("[data-road-label], [data-road-ring], [data-hero-chips]") ?? [])].some((el) => {
      const o = el.getBoundingClientRect();
      return o.width > 0 && o.left < rect.right && o.right > rect.left && o.top < rect.bottom && o.bottom > rect.top;
    });
    if (!banner.up && (rect.right > layer.right - GUTTER || hits)) {
      setBanner({ ...banner, up: true, shift: Math.min(0, layer.right - GUTTER - (layer.left + banner.x) - rect.width) });
    } else if (banner.up && hits) {
      // neither beside nor above the flag is clear: dock it in the empty sky above the road, at the right gutter, below the trial chips
      const chips = section?.querySelector("[data-hero-chips]")?.getBoundingClientRect();
      const below = chips && chips.width > 0 ? chips.bottom - layer.top + 10 : 0;
      setBanner({ ...banner, corner: Math.max(layer.height - 410 + 12, below) });
    }
  }, [banner]);

  useEffect(() => {
    const onResize = () => { setMore(null); spread(); place(); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [place, spread]);

  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMore(null); };
    const onDown = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest("[data-road-more]")) setMore(null); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onDown); };
  }, [more]);

  const lastIsMe = me === n - 1;
  const tagOf = (k: number) =>
    k === me
      ? k === n - 1 ? t("road.hereFinish", { n: k + 1, N: n }) : k === 0 ? t("road.hereStart") : t("road.here", { n: k + 1, N: n })
      : k === 0 ? t("road.start") : k === n - 1 ? t("road.finish") : "";

  function openMore(range: [number, number], button: HTMLElement) {
    const layer = layerRef.current?.getBoundingClientRect();
    const b = button.getBoundingClientRect();
    if (!layer) return;
    setMore((open) => (open && open.range[0] === range[0] ? null : { range, x: b.left - layer.left + b.width / 2, y: b.top - layer.top }));
  }

  return (
    <>
      {/* from md up the wrapper vanishes and the road sits on the hero's bottom edge; below it the road is a block under the text */}
      <div className="max-md:relative max-md:z-[1] max-md:h-[410px] md:contents">
      <div ref={boxRef} className="croad-box absolute inset-x-0 bottom-0 z-[1] h-[410px] overflow-hidden">
        <div className="croad-plane">
          <svg viewBox="0 0 1600 720" aria-hidden className="absolute inset-0 size-full overflow-visible">
            <path ref={roadRef} d={ROAD} fill="none" stroke="#fff" strokeOpacity=".14" strokeWidth="90" strokeLinecap="round" strokeLinejoin="round" />
            {length > 0 ? (
              <path
                className={animate ? "croad-done" : undefined}
                d={ROAD}
                fill="none"
                stroke="var(--color-pop)"
                strokeOpacity=".85"
                strokeWidth="70"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={(animate ? { ["--dl" as string]: String(length * F(Math.max(0, meJ))) } : { strokeDasharray: `${length * F(Math.max(0, meJ))} 99999` }) as CSSProperties}
              />
            ) : null}
            <path className={animate ? "road-mid" : undefined} d={ROAD} fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="5" strokeLinecap="round" strokeDasharray="26 30" />
          </svg>

          {points ? (
            <ol aria-label={t("road.label", { name: path.name })} className="m-0 list-none p-0 [transform-style:preserve-3d]">
              {stops.map((stop, j) => {
                const p = points[j];
                if (!p) return null;
                const delay = { ["--d" as string]: `${(0.3 + j * 0.12).toFixed(2)}s` } as CSSProperties;
                if ("more" in stop) {
                  const [a, b] = stop.more;
                  const travelled = b < me;
                  return (
                    <li key={`more-${a}`} className="croad-up" style={{ left: p.x, top: p.y }}>
                      <div className="croad-bb pointer-events-none">
                        <button
                          type="button"
                          data-road-more
                          aria-expanded={more?.range[0] === a}
                          onClick={(e) => openMore(stop.more, e.currentTarget)}
                          className={cn("pointer-events-auto flex cursor-pointer flex-col items-center gap-[7px] border-0 bg-transparent p-0 text-white", animate && "croad-stop")}
                          style={delay}
                        >
                          <span className={cn(
                            "grid size-12 place-items-center rounded-full text-[15px] font-extrabold",
                            travelled ? "bg-pop/30 shadow-[inset_0_0_0_2px_var(--color-pop)]" : "bg-white/10 shadow-[inset_0_0_0_2px_rgba(255,255,255,.35)]",
                          )}>+{b - a + 1}</span>
                          <Label>
                            <small className="mb-0.5 block text-[11px] font-extrabold tracking-[.03em] text-pop">{t("road.moreSteps", { a: a + 1, b: b + 1 })}</small>
                            {t("road.more", { k: b - a + 1 })}
                          </Label>
                        </button>
                        <Post />
                      </div>
                    </li>
                  );
                }
                const k = stop.k;
                const course = courses[k];
                const isMe = k === me;
                const isLast = k === n - 1;
                const tag = tagOf(k);
                const ring = (
                  <span data-road-ring className={cn(
                    "relative block rounded-full p-[3px]",
                    isMe ? cn("size-[84px] bg-pop shadow-[0_0_0_8px_rgba(132,204,22,.25)]", animate && "croad-glow") : k < me ? "size-12 bg-pop" : "size-12 bg-white/20 backdrop-blur-[4px]",
                  )}>
                    {course.thumbnailUrl
                      ? <img src={course.thumbnailUrl} alt="" className={cn("block size-full rounded-full object-cover", !isMe && k > me && "grayscale-[.4]")} />
                      : <span className="block size-full rounded-full bg-white/15" />}
                    <b className={cn(
                      "absolute -bottom-[5px] -right-[5px] rounded-full text-center font-extrabold",
                      isMe ? "h-6 min-w-6 bg-white px-[5px] text-xs leading-6 text-ink shadow-[0_0_0_2px_var(--color-pop)]"
                        : k < me ? "h-5 min-w-5 bg-pop px-[5px] text-[11px] leading-5 text-on-pop shadow-[0_0_0_2px_var(--color-ink)]"
                        : "h-5 min-w-5 bg-ink px-[5px] text-[11px] leading-5 text-white shadow-[0_0_0_2px_rgba(255,255,255,.7)]",
                    )}>{k + 1}</b>
                  </span>
                );
                const label = (
                  <Label me={isMe}>
                    {tag ? <small className={cn("mb-0.5 block text-[11px] font-extrabold tracking-[.03em]", isMe ? "text-on-pop" : "text-pop")}>{tag}</small> : null}
                    {course.title}
                  </Label>
                );
                const flag = isLast ? <span aria-hidden className={cn("croad-flag", isMe ? "left-[calc(50%+46px)] -top-1.5" : "left-[calc(50%+26px)] -top-3.5")} /> : null;
                // only the links take the pointer: the column itself is as wide as its label and would cover the next stop
                const cls = cn("pointer-events-none relative flex flex-col items-center gap-[7px] text-white", animate && "croad-stop");
                return (
                  <li key={course.id} className="croad-up" style={{ left: p.x, top: p.y }} aria-current={isMe ? "step" : undefined}>
                    <div className="croad-bb pointer-events-none">
                      {isMe ? (
                        <div className={cls} style={delay}>{ring}{label}{flag}</div>
                      ) : (
                        // the link is the ring alone, so neighbouring stops never overlap as targets; the label repeats it for the mouse
                        <div className={cls} style={delay}>
                          <Link to={`/courses/${course.id}`} aria-label={tag ? `${tag}: ${course.title}` : course.title} className="pointer-events-auto rounded-full hover:brightness-110">{ring}</Link>
                          <Link to={`/courses/${course.id}`} tabIndex={-1} aria-hidden className="pointer-events-auto flex hover:brightness-110">{label}</Link>
                          {flag}
                        </div>
                      )}
                      <Post />
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : null}
          {/* the finish's point on the road: the banner is placed from its screen position */}
          {points ? <div ref={finishRef} aria-hidden className="croad-up" style={{ left: points[stops.length - 1]?.x, top: points[stops.length - 1]?.y }} /> : null}
        </div>
      </div>

      {/* flat layer over the whole hero: the banner and the "+N" list; never clipped by the road box */}
      <div ref={layerRef} className="pointer-events-none absolute inset-0 z-[4]">
        {banner && showBanner ? (
          <div
            className="absolute size-0 max-md:hidden"
            style={banner.corner != null ? { right: GUTTER, top: banner.corner, left: "auto" } : { left: banner.x, top: banner.y }}
          >
            <div
              ref={bannerRef}
              className={cn(
                "croad-banner pointer-events-auto absolute flex flex-col whitespace-nowrap rounded-[14px] bg-[rgba(14,12,40,.9)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.14),0_12px_30px_rgba(0,0,0,.35)] backdrop-blur-md",
                banner.up && "is-up",
                banner.corner != null && "[&::before]:hidden",
              )}
              style={banner.corner != null
                ? { right: 0, top: 0 }
                : banner.up
                  ? { left: banner.shift, bottom: lastIsMe ? 162 : 142 }
                  : { left: lastIsMe ? 124 : 80, bottom: lastIsMe ? 52 : 26 }}
            >
              <BannerBody path={path} n={n} me={me} hideEyebrow={banner.up && lastIsMe} />
            </div>
          </div>
        ) : null}

        {more ? (
          <div
            data-road-more
            role="dialog"
            aria-label={t("road.hidden")}
            className="pointer-events-auto absolute z-10 w-[260px] -translate-x-1/2 -translate-y-full rounded-2xl bg-surface p-2 text-fg shadow-[0_18px_40px_rgba(0,0,0,.35)]"
            style={{ left: more.x, top: more.y - 8 }}
          >
            <b className="block px-2 pb-2 pt-1.5 text-[11.5px] font-extrabold tracking-[.04em] text-fg-subtle">{t("road.hidden")}</b>
            {courses.slice(more.range[0], more.range[1] + 1).map((course, i) => (
              <Link key={course.id} to={`/courses/${course.id}`} className="flex items-center gap-2.5 rounded-[10px] px-2 py-[7px] text-[13px] font-bold leading-snug hover:bg-soft">
                <i className="h-[22px] min-w-[22px] rounded-full bg-ink text-center text-[11px] font-extrabold not-italic leading-[22px] text-white">{more.range[0] + i + 1}</i>
                {course.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" className="aspect-[16/10] w-10 rounded-md object-cover" /> : null}
                <span className="min-w-0 truncate">{course.title}</span>
              </Link>
            ))}
          </div>
        ) : null}
      </div>
      </div>

      {/* below md the banner is a plain card under the road */}
      {showBanner ? (
        <div className="relative z-[2] mx-4 mb-6 flex flex-col rounded-[14px] bg-[rgba(14,12,40,.9)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.14)] md:hidden">
          <BannerBody path={path} n={n} me={me} />
        </div>
      ) : null}
    </>
  );
}

function BannerBody({ path, n, me, hideEyebrow }: { path: FeaturedPath; n: number; me: number; hideEyebrow?: boolean }) {
  const { t } = useTranslation("course");
  return (
    <>
      {/* raised over a finish that is this course: its own label already says ĐÍCH */}
      {hideEyebrow ? null : (
        <small className="text-[11px] font-extrabold tracking-[.06em] text-pop">{t("road.banner.eyebrow", { role: path.roleTitle.toUpperCase() })}</small>
      )}
      <b className="mt-0.5 text-base font-extrabold leading-tight text-white">{t("road.banner.name", { name: path.name })}</b>
      <span className="text-xs font-semibold leading-snug text-white/70">{t("road.banner.count", { N: n, n: me + 1 })}</span>
      <Link to={`/paths/${path.id}`} className="mt-1.5 inline-flex min-h-6 items-center gap-1.5 self-start text-xs font-extrabold text-pop hover:underline">
        {t("road.banner.cta")} <ArrowRight aria-hidden className="size-3.5" />
      </Link>
    </>
  );
}

function Label({ children, me }: { children: ReactNode; me?: boolean }) {
  return (
    <span data-road-label className={cn(
      "overflow-hidden text-ellipsis whitespace-nowrap rounded-[9px] px-[9px] py-[5px] text-center text-[11.5px] leading-tight",
      me ? "max-w-[200px] bg-pop font-extrabold text-on-pop" : "max-w-[130px] bg-[#0e0c28] font-bold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.18)] max-md:hidden",
    )}>
      {children}
    </span>
  );
}

function Post() {
  return <span aria-hidden className="block h-[30px] w-1 rounded-[3px] bg-[linear-gradient(rgba(255,255,255,.5),rgba(255,255,255,.1))]" />;
}
