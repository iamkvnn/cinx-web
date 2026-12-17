import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { OwlCueKind } from "@/shared/ui/learn/owl-bus";
import type { RenderMode } from "../sky/render-mode";
import { onFrame } from "../sky/ticker";
import { CertCard } from "./CertCard";
import { DailyCard } from "./DailyCard";
import { GoalCard } from "./GoalCard";
import { HelpCard } from "./HelpCard";
import { RoamingOwl, type OwlPilot, type Perch } from "./RoamingOwl";
import "./chapters.css";

const ISLES = ["goal", "learn", "graded", "finish"] as const;
// the roaming owl dresses for the chapter in view: glasses while learning, the graduation cap at the end
const OUTFITS = [{ face: 0, head: 0 }, { face: 1, head: 0 }, { face: 1, head: 0 }, { face: 0, head: 1 }];

/**
 * The four chapter cards over the hill, each beside an empty place the owl perches by, the progress rail, and (unless
 * motion is reduced) the Rive owl that roams them. One frame job measures the islands and cards, picks the chapter in view and steers the owl.
 */
export function Chapters({ mode, scrollTo }: { mode: RenderMode; scrollTo: (el: HTMLElement) => void }) {
  const { t } = useTranslation("home");
  const still = mode === "still";
  const root = useRef<HTMLDivElement>(null);
  const islands = useRef<(HTMLDivElement | null)[]>([]);
  const sections = useRef<(HTMLElement | null)[]>([]);
  const pilot = useRef<OwlPilot>(null);
  const [current, setCurrent] = useState(-1);

  useEffect(() => {
    const cards = sections.current.map((s) => s?.querySelector<HTMLElement>(".ld-card") ?? null);
    const reveal = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && e.target.setAttribute("data-seen", "")), { rootMargin: "0px 0px -20% 0px" });
    cards.forEach((c) => c && reveal.observe(c));
    let shown = -1, dressed = -1;
    const perches: Perch[] = [];
    const frame = { active: false, current: -1 };
    const stop = onFrame({
      read: () => {
        const box = root.current?.getBoundingClientRect();
        if (!box) return;
        const h = window.innerHeight, mid = h / 2;
        frame.active = box.top < h * 0.6 && box.bottom > h * 0.3;
        perches.length = 0;
        let best = -1, bestD = Infinity;
        islands.current.forEach((isl, i) => {
          if (isl) {
            const r = isl.getBoundingClientRect();
            perches.push({ el: isl, x: r.left + r.width * 0.6, y: r.top + r.height * 0.5, visible: r.bottom > 80 && r.top < h - 60 });
          }
          const c = cards[i];
          if (c) {
            const r = c.getBoundingClientRect();
            perches.push({ el: c, x: r.left + r.width * 0.84, y: r.top + 6, visible: r.top > 70 && r.top < h - 60 });
            const d = Math.abs(r.top + r.height / 2 - mid);
            if (d < bestD) { bestD = d; best = i; }
          }
        });
        frame.current = box.top < mid && box.bottom > mid * 0.6 ? best : -1;
      },
      write: (time, dt) => {
        if (frame.current !== shown) { shown = frame.current; setCurrent(shown); }
        const p = pilot.current;
        if (!p) return;
        if (shown >= 0 && shown !== dressed) { dressed = shown; p.dress(OUTFITS[shown]); }
        p.step(time, dt, perches, frame.active);
      },
    });
    return () => { stop(); reveal.disconnect(); };
  }, []);

  const cue = useCallback((kind: OwlCueKind, el?: HTMLElement) => pilot.current?.cue(kind, el), []);
  const graded = useCallback(() => {
    const card = sections.current[2]?.querySelector<HTMLElement>(".ld-card");
    if (card) pilot.current?.cue("hop", card);
  }, []);
  const labels = [t("chapters.goal.tag"), t("chapters.daily.tag"), t("chapters.help.tag"), t("chapters.cert.tag")];

  return (
    <main ref={root} className={cn("ld-chapters", still && "is-still")}>
      <div className="ld-wrap">
        {ISLES.map((isle, i) => (
          <section key={isle} id={`chapter-${i + 1}`} ref={(el) => { sections.current[i] = el; }} className="ld-ch">
            <div ref={(el) => { islands.current[i] = el; }} aria-hidden className="ld-isle" />
            {i === 0 ? <GoalCard still={still} onCue={cue} /> : i === 1 ? <DailyCard still={still} /> : i === 2 ? <HelpCard still={still} onGraded={graded} /> : <CertCard still={still} onCue={cue} />}
          </section>
        ))}
      </div>
      <nav aria-label={t("chapters.rail")} className={cn("ld-rail", current >= 0 && "is-on")}>
        {labels.map((label, i) => (
          <a
            key={label}
            href={`#chapter-${i + 1}`}
            aria-current={i === current ? "step" : undefined}
            className={cn(i === current && "is-on", i < current && "is-done")}
            onClick={(e) => {
              e.preventDefault();
              const card = sections.current[i]?.querySelector<HTMLElement>(".ld-card");
              if (card) scrollTo(card);
            }}
          >
            <b>{i + 1}</b><span>{label}</span>
          </a>
        ))}
      </nav>
      {still ? null : <RoamingOwl pilot={pilot} />}
    </main>
  );
}
