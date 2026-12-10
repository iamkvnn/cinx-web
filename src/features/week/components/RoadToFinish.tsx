import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, Flag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

export interface Milestone {
  courseId: string;
  title: string;
  thumbnailUrl?: string | null;
  /** 0–100 */
  percent: number;
}

interface RoadToFinishProps {
  title: ReactNode;
  subtitle: ReactNode;
  milestones: Milestone[];
  finish: { date?: string; tone: "ok" | "late" | "none" | "done"; caption: string };
  avatarUrl?: string | null;
  /** Accessible summary of the picture ("Lộ trình …: xong x/n khoá …"). */
  label: string;
  animate?: boolean;
}

// The plane is a fixed 1600×820 px box tilted by CSS, so SVG and HTML share one coordinate system.
const ROAD = "M170 820 C 430 800, 380 660, 640 640 S 1060 600, 980 500 S 1080 340, 1310 320 S 1470 270, 1520 250";
const START = 0.05;
const SPAN = 0.83;
const GOAL = 0.985;
const MAX_STOPS = 5;
// plane units: the road is 96 wide, so this puts the runner just past its near edge, left of the stop
const RUNNER_DX = -70;
const RUNNER_DY = 30;

/** The plan as a road seen in perspective: courses stand on it, the travelled part is filled, a flag marks the finish. */
export function RoadToFinish({ title, subtitle, milestones: all, finish, avatarUrl, label, animate = true }: RoadToFinishProps) {
  const { t } = useTranslation("week");
  const roadRef = useRef<SVGPathElement>(null);
  const [geo, setGeo] = useState<{ at: (f: number) => { x: number; y: number }; done: string; doneLength: number } | null>(null);
  const [runner, setRunner] = useState(0);

  // more than MAX_STOPS cards overlap on the road: show a window around the current stop, numbered as in the whole list
  const reached = all.findIndex((m) => m.percent < 100);
  const offset = all.length <= MAX_STOPS ? 0
    : Math.min(Math.max(0, (reached === -1 ? all.length : reached) - 1), all.length - MAX_STOPS);
  const milestones = all.slice(offset, offset + MAX_STOPS);
  const n = milestones.length;
  const fraction = (k: number) => START + (n > 1 ? k * (SPAN / (n - 1)) : 0);
  const current = milestones.findIndex((m) => m.percent < 100);
  const allDone = n > 0 && current === -1;
  const meF = n === 0 ? 0 : allDone ? GOAL
    : fraction(current) + (milestones[current].percent / 100) * ((current + 1 < n ? fraction(current + 1) : GOAL) - fraction(current));

  useLayoutEffect(() => {
    const road = roadRef.current;
    if (!road) return;
    const length = road.getTotalLength();
    const at = (f: number) => {
      const p = road.getPointAtLength(length * Math.min(1, Math.max(0, f)));
      return { x: p.x, y: p.y };
    };
    const steps = Array.from({ length: 61 }, (_, k) => at((meF * k) / 60));
    const done = steps.map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    let doneLength = 0;
    for (let k = 1; k < steps.length; k++) doneLength += Math.hypot(steps[k].x - steps[k - 1].x, steps[k].y - steps[k - 1].y);
    setGeo({ at, done, doneLength });
  }, [meF]);

  // the learner runs from the start to today once, then bobs (CSS)
  useLayoutEffect(() => {
    if (!animate) { setRunner(meF); return; }
    let frame = 0;
    const t0 = performance.now() + 300;
    const step = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - t0) / 1800));
      setRunner(meF * (1 - Math.pow(1 - x, 3)));
      if (x < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [meF, animate]);

  const up = (f: number, dx = 0, dy = 0) => {
    const p = geo?.at(f) ?? { x: 0, y: 0 };
    return { left: p.x + dx, top: p.y + dy };
  };

  return (
    // edge to edge ("tuần của tôi phần đầu tràn", D67): the wrapper leaves the page column and clips, the band fills it
    <div className="mx-[calc(50%-50vw)] max-w-[100vw] overflow-x-clip">
    <section
      role="img"
      aria-label={label}
      className="road-stage road-stage--bleed relative h-[380px] w-full overflow-hidden font-learn shadow-[inset_0_-1px_0_var(--color-line)]"
      style={{ background: "radial-gradient(120% 90% at 70% 0%, color-mix(in srgb, var(--color-brand-subtle) 70%, var(--color-surface)) 0%, var(--color-surface) 55%)" }}
    >
      {/* one row so the heading and the finish card never overlap; below sm the card drops under the heading */}
      <div className="absolute top-6 z-[3] flex items-start justify-between gap-4 max-sm:flex-col max-sm:gap-3" style={{ left: "var(--road-edge)", right: "var(--road-edge)" }}>
        <div className="road-stage__edge min-w-0 max-w-[560px]">
          <h1 className="m-0 text-[30px] font-extrabold leading-[1.2] tracking-[-0.02em] text-fg max-sm:text-2xl">{title}</h1>
          <p className="m-0 mt-1.5 text-sm font-semibold leading-snug text-fg-muted">{subtitle}</p>
        </div>
        <div className="-mt-0.5 flex shrink-0 items-center gap-3 rounded-2xl bg-surface/90 py-2.5 pl-2.5 pr-3.5 shadow-[0_8px_24px_rgba(20,19,43,.10),0_0_0_1px_var(--color-line)] backdrop-blur-sm max-sm:mt-0 max-sm:py-2">
          <span className={cn(
            "grid size-10 place-items-center rounded-xl",
            finish.tone === "late" ? "bg-warn-subtle text-warn-strong" : finish.tone === "none" ? "bg-soft text-fg-subtle" : "bg-ink text-pop",
          )}>
            <Flag aria-hidden className="size-5" />
          </span>
          <span>
            <b className="block text-lg font-extrabold leading-tight text-fg">{finish.date ?? t("finish.noneDate")}</b>
            <small className={cn("text-xs font-bold", finish.tone === "late" ? "text-warn-strong" : finish.tone === "none" ? "text-fg-subtle" : "text-ok-strong")}>
              {finish.caption}
            </small>
          </span>
        </div>
      </div>

      <div aria-hidden className="road-plane">
        <svg viewBox="0 0 1600 820" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id="road-done-grad" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="var(--color-pop)" />
              <stop offset="1" stopColor="var(--color-brand)" />
            </linearGradient>
          </defs>
          <path ref={roadRef} d={ROAD} fill="none" stroke="color-mix(in srgb, var(--color-brand) 14%, var(--color-surface))" strokeWidth="96" strokeLinecap="round" />
          {geo && meF > 0 ? (
            <path className={animate ? "road-done" : undefined} d={geo.done} fill="none" stroke="url(#road-done-grad)" strokeWidth="74" strokeLinecap="round" style={{ ["--done" as string]: geo.doneLength }} />
          ) : null}
          <path className={animate ? "road-mid" : undefined} d={ROAD} fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="5" strokeLinecap="round" strokeDasharray="26 30" />
        </svg>

        {geo ? milestones.map((m, k) => {
          const state = m.percent >= 100 ? "done" : k === current ? "current" : "later";
          const tag = state === "done" ? t("road.done") : state === "current" ? t("road.current", { p: m.percent }) : offset + k === all.length - 1 ? t("road.last") : t("road.step", { n: offset + k + 1 });
          return (
            <div key={m.courseId} className="road-up" style={up(fraction(k))}>
              <span className="road-shadow" />
              <div className="road-bb">
                <div
                  className={cn("road-pop relative w-[118px] rounded-2xl bg-surface p-1.5", state === "later" && "is-later saturate-[.6]",
                    state === "done" ? "shadow-[0_10px_22px_rgba(20,19,43,.16),0_0_0_2px_var(--color-pop)]" : "shadow-[0_10px_22px_rgba(20,19,43,.16),0_0_0_1px_var(--color-line)]")}
                  style={{ ["--d" as string]: `${(0.35 + k * 0.18).toFixed(2)}s` }}
                >
                  {m.thumbnailUrl ? <img src={m.thumbnailUrl} alt="" className="block aspect-[16/10] w-full rounded-[11px] object-cover" /> : <span className="block aspect-[16/10] w-full rounded-[11px] bg-soft" />}
                  <small className={cn("mt-1.5 block text-center text-[11px] font-extrabold leading-tight tracking-[.02em]", state === "done" ? "text-ok-strong" : "text-brand")}>{tag}</small>
                  <b className="mx-0.5 mb-0.5 block text-center text-[11px] font-extrabold leading-tight text-fg">{m.title}</b>
                  {state === "done" ? (
                    <span className="absolute -right-2 -top-2 grid size-[26px] place-items-center rounded-full bg-ok text-white shadow-[0_0_0_3px_var(--color-surface)]">
                      <Check className="size-3.5 stroke-[3.5]" />
                    </span>
                  ) : null}
                </div>
                <span className="block h-[26px] w-1 rounded bg-[linear-gradient(var(--color-line),color-mix(in_srgb,var(--color-brand)_40%,var(--color-line)))]" />
              </div>
            </div>
          );
        }) : null}

        {geo ? (
          <div className="road-up" style={up(GOAL)}>
            <span className="road-shadow" />
            {animate ? [0, 1, 2, 3, 4].map((k) => (
              <span key={k} className="road-spark" style={{ ["--d" as string]: `${k * 0.55}s`, ["--x" as string]: `${(k - 2) * 16}px`, left: (k - 2) * 8, top: -10 }} />
            )) : null}
            <div className="road-bb">
              <div className="relative h-[118px] w-1.5 rounded bg-ink"><span className={animate ? "road-flag" : "road-flag [animation:none]"} /></div>
              <span className="mt-1.5 whitespace-nowrap rounded-[10px] bg-pop px-2.5 py-[5px] text-[11.5px] font-extrabold leading-tight text-on-pop">
                {finish.tone === "done" ? t("finish.reached") : t("finish.label", { date: finish.date ?? "?" })}
              </span>
            </div>
          </div>
        ) : null}

        {geo && n > 0 ? (
          // at the finish the runner steps aside and up (screen px, the plane scales down on phones) clear of the flag's label
          // on the way the runner walks just in front of and beside the road, so it never covers a stop's card
          <div className="road-up" style={up(runner, allDone ? -105 * Math.min(1, runner / GOAL) : RUNNER_DX, allDone ? 0 : RUNNER_DY)}>
            <span className="road-shadow" />
            {animate ? <span className="road-ring" /> : null}
            <div className={cn("road-bb", allDone && "mb-3.5")}>
              <span className={cn("relative block size-[58px] rounded-full bg-pop p-[3px] shadow-[0_8px_0_var(--color-pop-depth),0_0_0_8px_color-mix(in_srgb,var(--color-pop)_30%,transparent)]", animate && "road-bob")}>
                {avatarUrl ? <img src={avatarUrl} alt="" className="block size-full rounded-full object-cover" /> : <span className="block size-full rounded-full bg-surface" />}
              </span>
              <span className="whitespace-nowrap rounded-[10px] bg-ink px-2.5 py-[5px] text-[11px] font-extrabold leading-tight text-white">
                <small className="block text-[11px] font-bold text-pop">{t("road.you")}</small>
                {allDone ? t("road.youDone") : t("road.youAt", { x: offset + current + 1, p: milestones[current]?.percent ?? 0 })}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </section>
    </div>
  );
}
