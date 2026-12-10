import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from "react";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { cn } from "@/shared/lib/utils";
import type { OwlOutfit } from "@/shared/types";
import type { OwlCueKind } from "./owl-bus";
import { skinAttr } from "./owl-skins";
import "./OwlAvatar.css";

export type OwlState = "idle" | "listening" | "thinking" | "talking" | "reading" | "writing";
/** A one-off reaction; a new id plays it again. */
export type OwlCue = { kind: OwlCueKind; id: number };

// the Rive runtime (WASM) loads only where an avatar shows
const RiveOwl = lazy(() => import("./RiveOwl").then((m) => ({ default: m.RiveOwl })));

/**
 * The cinx owl, face of Gia sư AI (ui-spec D19–D20): the brown owl with an indigo scarf and a lime pin.
 * idle blinks now and then; thinking tilts the head with lime dots; talking moves the beak.
 * The same owl plays from public/rive/owl.riv once the avatar is first seen; the SVG shows until then, until Rive is
 * ready, and always with reduced motion. Only the Rive owl listens (head tilt), plays `cue` and wears `outfit`.
 */
export function OwlAvatar({ state = "idle", cue, outfit, size = 40, label, className }: { state?: OwlState; cue?: OwlCue | null; outfit?: OwlOutfit | null; size?: number; label?: string; className?: string }) {
  const reduced = useDecorativeMotionOff();
  const [seen, setSeen] = useState(false);
  const [riveReady, setRiveReady] = useState(false);
  const host = useRef<HTMLSpanElement>(null);
  const rive = !reduced;

  // "seen" means on screen and not hidden: a landing stage card sits in view with visibility or opacity off until its turn
  useEffect(() => {
    const el = host.current;
    if (!rive || seen || !el) return;
    let inView = false;
    const check = () => { if (inView && (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true)) setSeen(true); };
    const watch = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; check(); });
    watch.observe(el);
    window.addEventListener("scroll", check, { passive: true });
    return () => { watch.disconnect(); window.removeEventListener("scroll", check); };
  }, [rive, seen]);
  return (
    <span
      ref={host}
      className={cn("owl-av", rive && riveReady && "is-rive", className)}
      data-state={state}
      data-cue={cue ? `${cue.kind}:${cue.id}` : undefined}
      data-skin={skinAttr(outfit)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ "--owl": `${size}px` } as CSSProperties}
    >
      <svg viewBox="0 0 100 100" aria-hidden>
        <ellipse cx="50" cy="96" rx="26" ry="3.5" fill="#16143a" opacity=".08" />
        <ellipse cx="50" cy="70" rx="31" ry="27" fill="#8a6a4f" />
        <ellipse cx="50" cy="78" rx="19" ry="16" fill="#f1e3c8" />
        <path d="M42 74l3 3 3-3M52 74l3 3 3-3M47 82l3 3 3-3" fill="none" stroke="#8a6a4f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="22" cy="72" rx="8" ry="15" fill="#76583f" transform="rotate(12 22 72)" />
        <ellipse cx="78" cy="72" rx="8" ry="15" fill="#76583f" transform="rotate(-12 78 72)" />
        <g className="owl-head">
          <path d="M25 30 L20 10 L37 24 Z M75 30 L80 10 L63 24 Z" fill="#5e4533" stroke="#5e4533" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="50" cy="41" rx="31" ry="27" fill="#8a6a4f" />
          <circle cx="37" cy="42" r="15.5" fill="#f6ecdb" />
          <circle cx="63" cy="42" r="15.5" fill="#f6ecdb" />
          <circle cx="37" cy="42" r="10.5" fill="#fff" />
          <circle cx="63" cy="42" r="10.5" fill="#fff" />
          <g className="owl-pupil">
            <circle cx="38" cy="43" r="6.5" fill="#16143a" />
            <circle cx="64" cy="43" r="6.5" fill="#16143a" />
            <circle cx="35.5" cy="40" r="2.2" fill="#fff" />
            <circle cx="61.5" cy="40" r="2.2" fill="#fff" />
          </g>
          <ellipse className="owl-lid" cx="37" cy="42" rx="11.5" ry="11.5" fill="#8a6a4f" />
          <ellipse className="owl-lid r" cx="63" cy="42" rx="11.5" ry="11.5" fill="#8a6a4f" />
          <path className="owl-beak" d="M45 52 Q50 50 55 52 L50 61 Z" fill="#f2a33a" stroke="#e08f22" strokeWidth="1" strokeLinejoin="round" />
          <g className="owl-dots" fill="#84cc16">
            <circle cx="78" cy="12" r="3.6" />
            <circle cx="88" cy="12" r="3.6" />
            <circle cx="98" cy="12" r="3.6" />
          </g>
        </g>
        <path d="M24 62 Q50 72 76 62 L76 68 Q50 79 24 68 Z" fill="#4338ca" />
        <path d="M60 68 L70 88 L62 88 L56 70 Z" fill="#3730a3" />
        <circle cx="38" cy="69" r="4.2" fill="#84cc16" stroke="#5d8f10" strokeWidth="1.2" />
      </svg>
      {rive && seen ? (
        <Suspense fallback={null}>
          <RiveOwl host={host} onReady={() => setRiveReady(true)} />
        </Suspense>
      ) : null}
    </span>
  );
}
