import { useEffect, useRef, type RefObject } from "react";
import { useSkySnapshot, type SkyClock } from "./clock";
import { forcedRenderMode, type RenderMode } from "./render-mode";
import { onFrame } from "./ticker";
import type { SkyWorld } from "./world";

interface SkyStageProps {
  mode: RenderMode;
  clock: SkyClock;
  /** the first section that covers the sky completely (the courses); past it nothing is drawn */
  coverRef: RefObject<HTMLElement | null>;
  /** the hill could not load or runs slower than ~35 fps: the page steps down */
  onFallback: () => void;
  /** the 3D painted hill; false draws its 2D painting, for slower machines */
  painted: boolean;
}

/** The fixed background of the landing: the hill in WebGL in full mode, its stills in CSS otherwise. */
export function SkyStage({ mode, clock, coverRef, onFallback, painted }: SkyStageProps) {
  if (mode === "full") return <FullSky clock={clock} coverRef={coverRef} onFallback={onFallback} painted={painted} />;
  return <HillStill clock={clock} />;
}

const PHONE = 860;
// frames between these seconds after the first draw decide whether full mode stays (shader compiles come first)
const SAMPLE_FROM = 1, SAMPLE_TO = 3, SLOW_FRAME = 0.028;

function FullSky({ clock, coverRef, onFallback, painted }: Omit<SkyStageProps, "mode">) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallback = useRef(onFallback);
  useEffect(() => { fallback.current = onFallback; }, [onFallback]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let world: SkyWorld | null = null, stop = () => {}, cancelled = false;
    const target = { x: 0, y: 0 }, pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => { target.x = e.clientX / window.innerWidth - 0.5; target.y = e.clientY / window.innerHeight - 0.5; };
    // a press on the hill's side of the hero, clear of the copy and its controls
    const onPress = (e: PointerEvent) => {
      const phone = window.innerWidth <= PHONE;
      const onHill = phone ? e.clientY < window.innerHeight * 0.5 : e.clientX > window.innerWidth * 0.5;
      if (window.scrollY < window.innerHeight * 0.6 && onHill && !(e.target as Element).closest("a,button,input,form,label")) world?.press();
    };
    const onResize = () => world?.resize(window.innerWidth, window.innerHeight);

    const make = painted ? import("./ghibli").then((m) => m.createGhibliWorld) : import("./hill").then((m) => m.createHillWorld);
    make.then((create) => {
      if (cancelled) return;
      try {
        world = create(canvas);
      } catch {
        fallback.current();
        return;
      }
      onResize();
      let first = 0, sum = 0, count = 0, decided = false;
      const input = { scrollY: 0, scrollMax: 0, covered: false };
      stop = onFrame({
        read: () => {
          input.scrollY = window.scrollY;
          input.scrollMax = document.documentElement.scrollHeight - window.innerHeight;
          input.covered = (coverRef.current?.getBoundingClientRect().top ?? 1) <= 0;
        },
        write: (time, dt) => {
          pointer.x += (target.x - pointer.x) * 0.05;
          pointer.y += (target.y - pointer.y) * 0.05;
          world!.frame({ time, sky: clock.get(), pointer, ...input });
          // a pinned mode is never second-guessed: several 3D frames on one board slow each other at start-up
          if (decided || document.hidden || forcedRenderMode() === "full") return;
          first ||= time;
          if (time - first > SAMPLE_FROM) { sum += dt; count++; }
          if (time - first > SAMPLE_TO) {
            decided = true;
            if (count && sum / count > SLOW_FRAME) fallback.current();
          }
        },
      });
    }).catch(() => fallback.current());

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onPress, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      stop();
      world?.dispose();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onPress);
      window.removeEventListener("resize", onResize);
    };
  }, [clock, coverRef, painted]);

  return <canvas ref={canvasRef} role="presentation" className="ld-sky" />;
}

/** Where WebGL cannot keep up, or motion is reduced: the hill's stills for the hour's two lights, cross-faded, with a
 * portrait frame for narrow screens. */
function HillStill({ clock }: { clock: SkyClock }) {
  const { lights } = useSkySnapshot(clock);
  const still = (light: string) => ({
    ["--still" as string]: `url(/landing/hill/still-${light}.webp)`,
    ["--still-phone" as string]: `url(/landing/hill/still-${light}-phone.webp)`,
  });
  return (
    <div aria-hidden className="ld-lite-sky is-field">
      <i style={still(lights[0])} />
      <i className="is-b" style={still(lights[1])} />
    </div>
  );
}
