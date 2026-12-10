import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/shared/lib/utils";
import type { OwlOutfit } from "@/shared/types";
import { useFinishedMoment } from "./store";
import "./finished.css";

const PerchOwl = lazy(() => import("./PerchOwl"));
const CertificateRive = lazy(() => import("./CertificateRive"));

const PERCH = 112;
const FLIGHT_MS = 900;
const DROP_MS = 300;
// after the drop: the stamp lands, the dialog grows, the seal leaves for the certificate row (certificate.riv's timing)
const STAMP_MS = 850;
const GROW_MS = 1100;
const SEAL_MS = 1500;
const SEAL_FLY_MS = 480;
// the seal's middle on the 260×132 certificate artboard
const SEAL_X = 178;
const SEAL_Y = 90;
const COLOURS = ["#4338ca", "#84cc16", "#f59e0b", "#ec4899", "#22d3ee", "#a3e635"];

const perchAt = (dialog: DOMRect) => ({ x: dialog.right - PERCH - 12, y: dialog.top - PERCH + 26 });

/**
 * The course-finished moment's layer over the dialog (plan moments, step 5): the owl that flies in and perches on the
 * dialog's edge, the scroll it carries, the certificate canvas over the dialog's slot, and the seal that flies into the
 * certificate row. Mounted while the last lesson is open, so its canvases are past the Rive splash by the finish;
 * `CourseFinishedDialog` starts it and follows its phase.
 */
export function FinishedStage({ outfit, withCertificate }: { outfit: OwlOutfit | null; withCertificate: boolean }) {
  const phase = useFinishedMoment((s) => s.phase);
  const targets = useFinishedMoment((s) => s.targets);
  const owl = useRef<HTMLDivElement>(null);
  const carry = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const seal = useRef<HTMLImageElement>(null);
  const fx = useRef<HTMLDivElement>(null);
  const readyCount = useRef(0);
  const [flying, setFlying] = useState(false);
  const [cue, setCue] = useState(0);
  const [play, setPlay] = useState(0);
  const active = phase !== "off";

  const onReady = useCallback(() => {
    readyCount.current += 1;
    if (readyCount.current >= (withCertificate ? 2 : 1)) useFinishedMoment.getState().setReady();
  }, [withCertificate]);

  // the owl stays on the dialog's edge and the certificate over its slot while the dialog moves or scrolls
  const place = useCallback(() => {
    const t = useFinishedMoment.getState().targets;
    if (!t) return;
    const p = perchAt(t.dialog.getBoundingClientRect()), s = t.slot.getBoundingClientRect();
    if (owl.current && !owl.current.getAnimations().length) owl.current.style.transform = `translate(${p.x}px, ${p.y}px)`;
    if (paper.current) paper.current.style.transform = `translate(${s.left + s.width / 2 - 130}px, ${s.top}px)`;
  }, []);

  useEffect(() => {
    if (!active || !targets) return;
    // the dialog grows and re-centres as its words come in
    const resized = new ResizeObserver(place);
    resized.observe(targets.dialog);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { resized.disconnect(); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [active, targets, place]);

  // the timeline, once per start
  useEffect(() => {
    if (!targets) return;
    const { setPhase, setHit } = useFinishedMoment.getState();
    const timers: number[] = [];
    const moves: Animation[] = [];
    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const d = targets.dialog.getBoundingClientRect(), s = targets.slot.getBoundingClientRect();
    const end = perchAt(d);
    const points = [{ x: -PERCH - 20, y: window.innerHeight - PERCH - 40 }, { x: window.innerWidth * 0.28, y: window.innerHeight * 0.14 }, { x: end.x - 30, y: end.y - 40 }, end];
    const route = (dx: number, dy: number) => points.map((p) => ({ transform: `translate(${p.x + dx}px, ${p.y + dy}px)` }));
    const flight = { duration: FLIGHT_MS, easing: "cubic-bezier(.35,.05,.35,1)", fill: "forwards" as const };
    place();
    later(0, () => setFlying(true));
    if (owl.current) moves.push(owl.current.animate(route(0, 0), flight));
    if (withCertificate && carry.current) moves.push(carry.current.animate(route(33, 86), flight));

    const burst = (x: number, y: number) => {
      const layer = fx.current;
      if (!layer) return;
      for (let i = 0; i < 26; i++) {
        const a = (-90 + (Math.random() - 0.5) * 360) * (Math.PI / 180), r = 150 * (0.45 + Math.random() * 0.7);
        const bit = document.createElement("i");
        bit.className = i % 4 === 0 ? "r" : "";
        bit.style.cssText = `left:${x}px;top:${y}px;--c:${COLOURS[i % COLOURS.length]};--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r + 120}px;--r:${(Math.random() - 0.5) * 720}deg;--t:${1 + Math.random() * 0.7}s`;
        layer.append(bit);
      }
      later(1900, () => layer.replaceChildren());
    };
    const thud = (on: boolean) => { setHit(on); targets.dialog.classList.toggle("finished-thud", on); };

    later(FLIGHT_MS, () => {
      setFlying(false);
      moves.splice(0).forEach((m) => m.cancel());
      place();
      if (withCertificate && carry.current) {
        const from = `translate(${end.x + 33}px, ${end.y + 86}px)`, to = `translate(${s.left + s.width / 2 - 23}px, ${s.top + 56}px)`;
        moves.push(carry.current.animate([{ transform: from }, { transform: to }], { duration: DROP_MS, easing: "cubic-bezier(.5,0,.8,.6)", fill: "forwards" }));
      }
    });
    if (!withCertificate) {
      // no certificate on this course: the owl lands, celebrates, and the words come in
      later(FLIGHT_MS + 120, () => { setCue((n) => n + 1); burst(d.left + d.width / 2, d.top + 60); setPhase("grow"); });
      later(FLIGHT_MS + 700, () => setPhase("done"));
      return () => { timers.forEach((t) => window.clearTimeout(t)); moves.forEach((m) => m.cancel()); };
    }
    const at = FLIGHT_MS + DROP_MS;
    later(at, () => { moves.splice(0).forEach((m) => m.cancel()); setPhase("paper"); place(); setPlay((n) => n + 1); });
    later(at + STAMP_MS, () => {
      thud(true);
      setCue((n) => n + 1);
      const now = targets.slot.getBoundingClientRect();
      burst(now.left + now.width / 2 + 48, now.top + 88);
    });
    later(at + STAMP_MS + 340, () => thud(false));
    later(at + GROW_MS, () => setPhase("grow"));
    later(at + SEAL_MS, () => {
      const slot = targets.slot.getBoundingClientRect(), icon = targets.icon?.getBoundingClientRect();
      if (!icon || !seal.current) { setPhase("done"); return; }
      const from = { x: slot.left + slot.width / 2 - 130 + SEAL_X - 26, y: slot.top + SEAL_Y - 26 };
      const to = { x: icon.left + icon.width / 2 - 26, y: icon.top + icon.height / 2 - 26 };
      seal.current.style.opacity = "1";
      moves.push(seal.current.animate([
        { transform: `translate(${from.x}px, ${from.y}px)` },
        { transform: `translate(${to.x}px, ${to.y}px) scale(.62)` },
      ], { duration: SEAL_FLY_MS, easing: "cubic-bezier(.5,0,.3,1)", fill: "forwards" }));
      later(SEAL_FLY_MS, () => { if (seal.current) seal.current.style.opacity = "0"; setPhase("done"); });
    });
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      moves.forEach((m) => m.cancel());
      targets.dialog.classList.remove("finished-thud");
    };
  }, [targets, withCertificate, place]);

  return createPortal(
    <div aria-hidden className={cn("finished-stage pointer-events-none fixed inset-0 z-modal", !active && "invisible")}>
      <div ref={owl} className="absolute left-0 top-0 size-28">
        <Suspense fallback={null}><PerchOwl outfit={outfit} active={active} flying={flying} cue={cue} onReady={onReady} /></Suspense>
      </div>
      {withCertificate ? (
        <>
          <div ref={carry} className={cn("finished-stage__carry absolute left-0 top-0", phase !== "fly" && "invisible")} />
          <div ref={paper} className={cn("absolute left-0 top-0 h-33 w-65", (phase === "off" || phase === "fly") && "invisible")}>
            <Suspense fallback={null}><CertificateRive play={play} active={active} onReady={onReady} /></Suspense>
          </div>
          <img ref={seal} src="/rive/certificate-seal.png" alt="" className="absolute left-0 top-0 size-13 opacity-0" />
        </>
      ) : null}
      <div ref={fx} className="finished-stage__fx absolute inset-0 overflow-hidden" />
    </div>,
    document.body,
  );
}
