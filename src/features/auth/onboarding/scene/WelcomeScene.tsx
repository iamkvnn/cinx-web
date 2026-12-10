import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { cn } from "@/shared/lib/utils";
import { useWelcomeScene, type WelcomeStart } from "./store";
import "./scene.css";

// the Rive runtime and the overflow layer load with onboarding, not with every page
const HatchOwl = lazy(() => import("../HatchOwl"));

/** The owl's box at scale 1, in px; the egg fills about this share of its height. */
const OWL_SIZE = 200;
const EGG_SHARE = 0.62;

const centre = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/**
 * The end of onboarding flowing into the app (plan overflow-moments, step 11): mounted in RootLayout so it outlives
 * the onboarding page. While onboarding is open the egg (the owl's Rive canvas) sits in the aside's slot, past its
 * splash; when the profile is saved it plays the scene and opens the app under it. With effects off it stays away.
 */
export function WelcomeScene() {
  const armed = useWelcomeScene((s) => s.armed);
  const start = useWelcomeScene((s) => s.start);
  const still = useDecorativeMotionOff();
  return armed && !still ? <WelcomeLayer start={start} /> : null;
}

function WelcomeLayer({ start }: { start: WelcomeStart | null }) {
  const { t } = useTranslation("onboarding");
  const navigate = useNavigate();
  const hostRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);
  const [hatch, setHatch] = useState(false);
  const [flying, setFlying] = useState(false);
  const [shell, setShell] = useState(true);
  const landed = useWelcomeScene((s) => s.landed);
  const readyRef = useRef<{ done: boolean; wake?: () => void }>({ done: false });
  const onReady = useCallback(() => { readyRef.current.done = true; readyRef.current.wake?.(); setReady(true); }, []);

  // before the finish the egg follows its slot in the aside (and starts from it when the finish comes at once)
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const align = () => {
      const slot = document.querySelector("[data-moment-egg]");
      if (!slot) { box.style.visibility = "hidden"; return; }
      const r = slot.getBoundingClientRect(), c = centre(r);
      box.style.visibility = "";
      box.style.transform = `translate(${c.x}px, ${c.y}px) translate(-50%, -50%) scale(${r.height / (OWL_SIZE * EGG_SHARE)})`;
    };
    align();
    if (start) return;
    // the aside reflows between steps and widths; a light poll keeps the egg on its slot
    const poll = window.setInterval(align, 400);
    window.addEventListener("resize", align);
    window.addEventListener("scroll", align, true);
    return () => { window.clearInterval(poll); window.removeEventListener("resize", align); window.removeEventListener("scroll", align, true); };
  }, [start]);

  // the finish: the scene, then the app
  useEffect(() => {
    const host = hostRef.current, box = boxRef.current;
    if (!start || !host || !box) return;
    const scene = useWelcomeScene.getState();
    scene.reserveSpot();
    let went = false;
    const go = () => { if (!went) { went = true; void navigate(start.to, { replace: true }); } };
    const finish = () => { go(); useWelcomeScene.getState().land(); useWelcomeScene.getState().end(); };
    const slot = document.querySelector("[data-moment-egg]"), r = slot?.getBoundingClientRect();
    const aside = slot?.closest("aside")?.getBoundingClientRect() ?? null;
    let stop = () => {};
    let cancelled = false;
    void Promise.all([import("@/shared/ui/overflow/stage"), import("./sequence"), import("./items")]).then(async ([{ openStage }, { playWelcome }, { itemsFor }]) => {
      // a finish right after the page opened waits for the egg to pass its splash (at most 3 s)
      if (!readyRef.current.done) await new Promise<void>((wake) => { readyRef.current.wake = wake; window.setTimeout(wake, 3000); });
      if (cancelled) return;
      const stage = openStage({ host, behind: true });
      stop = () => stage.close();
      skipRef.current?.focus();
      await playWelcome(stage, {
        owlBox: box,
        owlSize: OWL_SIZE,
        from: r ? { ...centre(r), k: r.height / (OWL_SIZE * EGG_SHARE) } : { x: stage.W / 2, y: stage.H / 2, k: 0.3 },
        hatch: () => setHatch(true),
        shed: () => setShell(false),
        fly: setFlying,
        aside,
        things: itemsFor(start.topics, 10),
        courses: () => [...document.querySelectorAll<HTMLImageElement>("[data-moment-slot] img")].map((img) => img.currentSrc || img.src || null),
        go,
        targets: () => ({
          owl: document.querySelector("[data-moment-owl]"),
          greeting: document.querySelector<HTMLElement>("[data-moment-greeting]"),
          slots: [...document.querySelectorAll("[data-moment-slot]")],
        }),
        land: () => useWelcomeScene.getState().land(),
      });
      stage.close();
      if (!cancelled) finish();
    });
    return () => { cancelled = true; stop(); };
  }, [start, navigate]);

  // a tap or Escape skips to the app
  const skip = useCallback(() => {
    const scene = useWelcomeScene.getState();
    if (!scene.start) return;
    void navigate(scene.start.to, { replace: true });
    scene.land();
    scene.end();
  }, [navigate]);
  useEffect(() => {
    if (!start) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") skip(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [start, skip]);

  return createPortal(
    <div ref={hostRef} className="ws-host">
      <div ref={boxRef} aria-hidden className={cn("ws-box", ready ? "is-in" : "is-waiting")} style={{ width: OWL_SIZE, height: OWL_SIZE }}>
        <Suspense fallback={null}><HatchOwl hatch={hatch} line={null} flying={flying} shell={shell} onReady={onReady} /></Suspense>
      </div>
      {start && !landed ? (
        <button ref={skipRef} type="button" className="ws-skip" onClick={skip} aria-label={t("scene.skip")}>
          <span aria-hidden>{t("scene.skip")}</span>
        </button>
      ) : null}
    </div>,
    document.body,
  );
}
