import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";
import { PlayToggle } from "./PlayToggle";

// a finished scene holds its last frame this long before the next one starts
const DWELL_MS = 2600;

export interface Scene {
  label: string;
  content: ReactNode;
  /** builds the scene's timeline from its own root, resetting what an earlier run changed */
  build: (root: HTMLElement) => gsap.core.Timeline;
}

/**
 * Scenes that play in turn while the card is on screen, each tab filling as its scene plays; they never stop for the
 * pointer, the visible toggle pauses them (WCAG 2.2.2). A pressed tab plays its scene from the start and ends the turns for good. With `still`
 * or reduced motion nothing plays: each scene shows its last frame and the tabs only switch.
 */
export function SceneTabs({ scenes, still = false }: { scenes: Scene[]; still?: boolean }) {
  const reduced = useReducedMotion();
  const frozen = still || reduced;
  const [paused, setPaused] = useState(false);
  const stopped = useRef(false);
  const dwell = useRef(0);
  const [index, setIndex] = useState(0);
  // a press on the playing tab restarts it
  const [run, setRun] = useState(0);
  const [manual, setManual] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fills = useRef<(HTMLElement | null)[]>([]);
  const visible = useRef(false);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  // the content may re-render as a scene plays (the owl changing clothes); only a new scene or a press rebuilds the timeline
  const latest = useRef(scenes);
  useEffect(() => { latest.current = scenes; });

  const canPlay = useCallback(() => visible.current && !stopped.current, []);

  useEffect(() => {
    const el = sceneRefs.current[index];
    const list = latest.current;
    if (!el) return;
    const tl = list[index].build(el);
    timeline.current = tl;
    fills.current.forEach((f) => f && (f.style.transform = "scaleX(0)"));
    if (frozen) {
      tl.progress(1).pause();
      return () => { tl.kill(); };
    }
    tl.eventCallback("onUpdate", () => {
      const fill = fills.current[index];
      if (fill) fill.style.transform = `scaleX(${tl.progress().toFixed(3)})`;
    });
    const next = () => setIndex((i) => (i + 1) % list.length);
    if (!manual) tl.eventCallback("onComplete", () => { dwell.current = window.setTimeout(next, DWELL_MS); });
    if (!canPlay()) tl.pause();
    return () => { tl.kill(); window.clearTimeout(dwell.current); };
  }, [index, run, frozen, manual, canPlay]);

  useEffect(() => {
    const el = root.current;
    if (!el || frozen) return;
    const watch = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      if (canPlay()) timeline.current?.play(); else timeline.current?.pause();
    }, { threshold: 0.3 });
    watch.observe(el);
    return () => watch.disconnect();
  }, [frozen, canPlay]);

  const toggle = () => {
    stopped.current = !paused;
    setPaused(!paused);
    if (canPlay()) timeline.current?.play(); else timeline.current?.pause();
  };

  return (
    <div
      ref={root}
    >
      <div className="ld-segrow">
        <div role="tablist" className="ld-seg">
          {scenes.map((s, i) => (
            <button key={s.label} type="button" role="tab" aria-selected={i === index} className={cn(i === index && "is-on")} onClick={() => { setManual(true); setIndex(i); setRun((r) => r + 1); }}>
              <span>{s.label}</span>
              <i ref={(el) => { fills.current[i] = el; }} />
            </button>
          ))}
        </div>
        {!frozen ? <PlayToggle paused={paused} onToggle={toggle} /> : null}
      </div>
      <div className="ld-scenes">
        {scenes.map((s, i) => (
          <div key={s.label} ref={(el) => { sceneRefs.current[i] = el; }} role="tabpanel" aria-hidden={i !== index} className={cn("ld-scene", i === index && "is-on")}>
            {s.content}
          </div>
        ))}
      </div>
    </div>
  );
}
