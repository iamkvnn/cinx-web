import { useCallback, useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { LearnFooter } from "@/features/catalog/components/LearnFooter";
import { LearnNav } from "@/features/catalog/components/LearnNav";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { Chapters } from "./chapters/Chapters";
import { ClosingCall } from "./ClosingCall";
import { HeroSky } from "./HeroSky";
import { LandingFaq } from "./LandingFaq";
import { ReviewWall } from "./ReviewWall";
import { createSkyClock } from "./sky/clock";
import { pickRenderMode, type RenderMode } from "./sky/render-mode";
import { SkyStage } from "./sky/SkyStage";
import { TopCourses } from "./TopCourses";
import "./landing.css";
import "./hill.css";

/**
 * Guest home (ui-spec "ui-v2-landing"): a painted hill under the visitor's sky, a lone tree and a learner under it doing
 * what the hour suggests, behind the hero; then four chapters, top courses, reviews, the FAQ and the closing call. The
 * hill is 3D where the device can afford it, a 2D painting with the drawn learner where it cannot, a still with reduced
 * motion or on the slowest machines.
 */
export function LandingPage() {
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState<RenderMode>(() => pickRenderMode(reduced));
  const mode: RenderMode = reduced ? "still" : picked;
  const [clock] = useState(createSkyClock);
  const root = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const lenis = useRef<Lenis | null>(null);

  useEffect(() => clock.start(root.current!), [clock]);

  // smooth scrolling on the landing only, and not when motion is reduced
  useEffect(() => {
    if (mode === "still") return;
    const instance = new Lenis({ autoRaf: true });
    lenis.current = instance;
    return () => { instance.destroy(); lenis.current = null; };
  }, [mode]);

  const scrollTo = useCallback((el: HTMLElement) => {
    if (lenis.current) lenis.current.scrollTo(el, { offset: -96, duration: 1.2 });
    else el.scrollIntoView({ block: "start" });
  }, []);
  const fallBack = useCallback(() => setPicked("lite"), []);

  return (
    <div ref={root} className="ld min-h-screen font-learn text-fg" data-mode={mode}>
      <LearnNav />
      <SkyStage mode={mode} clock={clock} coverRef={cover} onFallback={fallBack} />
      <HeroSky clock={clock} />
      <Chapters mode={mode === "still" ? "still" : "full"} scrollTo={scrollTo} />
      <div ref={cover} className="ld-after">
        <TopCourses />
        <ReviewWall still={mode === "still"} />
        <LandingFaq />
        <ClosingCall />
      </div>
      <LearnFooter />
    </div>
  );
}
