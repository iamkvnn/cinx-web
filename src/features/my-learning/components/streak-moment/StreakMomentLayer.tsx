import { lazy, Suspense, useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { RIVE_SPLASH_MS } from "@/shared/ui/learn/rive-runtime";
import { openStage } from "@/shared/ui/overflow/stage";
import type { PendingMoment } from "./pending";
import { playLevelUp, playLost } from "./sequences";
import { useMarkStreakSeen, type MomentPhase } from "./use-streak-moment";
import "./streak-moment.css";

// the Rive runtime is already on this page for the chip's flame
const FlameRive = lazy(() => import("@/shared/ui/learn/FlameRive"));

/** The longest the big flame may take to get past the Rive splash before the moment gives up and the chip just updates. */
const READY_CAP_MS = 3000;

/**
 * The full-window streak moment over Học tập của tôi: a milestone level-up with the big Rive flame, or the lost flame
 * (docs/overflow-moments.md). The big flame mounts hidden at once so its splash passes before the moment starts.
 */
export function StreakMomentLayer({ moment, chipRef, onPhase }: { moment: PendingMoment; chipRef: RefObject<HTMLElement | null>; onPhase: (phase: MomentPhase) => void }) {
  const { t } = useTranslation("myLearning");
  const markSeen = useMarkStreakSeen();
  const hostRef = useRef<HTMLDivElement>(null);
  const flameRef = useRef<HTMLDivElement>(null);
  const growRef = useRef<HTMLDivElement>(null);
  const crownRef = useRef<SVGSVGElement>(null);
  const ready = useRef<{ done: boolean; wake?: () => void }>({ done: false });
  const [days, setDays] = useState(moment.kind === "level" ? moment.from : moment.days);
  const onReady = useCallback(() => { ready.current.done = true; ready.current.wake?.(); }, []);

  useEffect(() => {
    const host = hostRef.current, chip = chipRef.current, chipFlame = chip?.firstElementChild as HTMLElement | null;
    if (!host || !chip || !chipFlame) return;
    const stage = openStage({ host, behind: true });
    let seen: { apply: () => Promise<void> } | null = null;
    void (async () => {
      if (moment.kind === "level") {
        if (!ready.current.done) await new Promise<void>((wake) => { ready.current.wake = wake; window.setTimeout(wake, READY_CAP_MS); });
        if (!stage.alive()) return;
        seen = markSeen(moment);
        if (ready.current.done) {
          const flame = flameRef.current, grow = growRef.current, crown = crownRef.current;
          if (flame && grow && crown) {
            await playLevelUp(stage, moment.from, moment.to, {
              flame, grow, crown, chipFlame, chip, setDays, caption: t("streakMoment.days"), shakeTarget: document.querySelector("main"),
              onOut: () => onPhase("out"), onBack: () => onPhase("after"),
            });
          }
        }
      } else {
        // the chip's own flame plays the loss, once its canvas is past the splash
        if (!(await stage.wait(RIVE_SPLASH_MS + 200))) return;
        seen = markSeen(moment);
        await playLost(stage, { chipFlame, onGrey: () => onPhase("after") });
      }
      if (!stage.alive()) return;
      stage.close();
      onPhase("done");
      void seen?.apply();
    })();
    // a moment cut short (the page left) still records what the server answered
    return () => { stage.close(); void seen?.apply(); };
  }, [moment, chipRef, markSeen, onPhase, t]);

  return createPortal(
    <div ref={hostRef} aria-hidden className="sm-host">
      {moment.kind === "level" ? (
        <div ref={flameRef} className="sm-flame">
          <div ref={growRef} className="sm-grow">
            <Suspense fallback={null}><FlameRive days={days} flare={0} onReady={onReady} /></Suspense>
            <svg ref={crownRef} className="sm-crown" viewBox="0 0 26 18">
              <path d="M1 16 L4 4 L9.5 10 L13 1 L16.5 10 L22 4 L25 16 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.4" strokeLinejoin="round" />
              <circle cx="13" cy="10.5" r="2" fill="#ec4899" />
            </svg>
          </div>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
