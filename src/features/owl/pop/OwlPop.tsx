import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { cn } from "@/shared/lib/utils";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import { useOwlCues, type OwlCueContext, type OwlCueKind } from "@/shared/ui/learn/owl-bus";
import { useMyOwlOutfit } from "../api";
import { useOwlPop } from "./store";
import "./pop.css";

// the Rive runtime loads once a screen arms the pop, not with the app
const PopOwl = lazy(() => import("./PopOwl"));

const SHOW_MS = 2600;

type Pop = { id: number; kind: "praise" | "cheer"; context: OwlCueContext };

/**
 * The corner owl (plan owl-wire): a right answer gets praise and a wrong one a cheer, from lower left with a bubble, for
 * about 2.6 s; a press sends it away. While the tutor panel is open its owl plays the move instead (`panelOpen`). With
 * reduced motion the owl is the still SVG and the pop only fades.
 */
export function OwlPop({ panelOpen }: { panelOpen: boolean }) {
  const { t } = useTranslation("common");
  const reduced = useDecorativeMotionOff();
  const armed = useOwlPop((s) => s.armed);
  const outfit = useMyOwlOutfit();
  const [pop, setPop] = useState<Pop | null>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const panel = useRef(panelOpen);
  useEffect(() => { panel.current = panelOpen; }, [panelOpen]);

  useOwlCues(useCallback((kind: OwlCueKind, context?: OwlCueContext) => {
    if ((kind !== "praise" && kind !== "cheer") || panel.current) return;
    useOwlPop.getState().arm();
    setPop({ id: Date.now(), kind, context: context ?? "answer" });
    setOpen(true);
  }, []));

  const onReady = useCallback(() => setReady(true), []);
  const live = !reduced && armed;
  // an owl that has not finished its splash waits; the pop shows once it can
  const shown = open && (!live || ready);

  // counted from when it shows, and again for each new pop
  useEffect(() => {
    if (!shown) return;
    const hide = window.setTimeout(() => setOpen(false), SHOW_MS);
    return () => window.clearTimeout(hide);
  }, [shown, pop]);

  return createPortal(
    <div className={cn("owl-pop z-toast", shown && "is-on")} onPointerDown={() => setOpen(false)}>
      <div className="owl-pop__owl">
        {live ? (
          <Suspense fallback={null}>
            <PopOwl outfit={outfit} play={shown ? pop : null} active={shown} onReady={onReady} />
          </Suspense>
        ) : (
          <OwlAvatar size={104} outfit={outfit} />
        )}
      </div>
      <p role="status" className="owl-pop__say m-0 rounded-2xl rounded-bl-sm bg-surface px-3.5 py-2.5 text-sm font-extrabold text-fg shadow-lg ring-1 ring-line">
        {pop ? t(`owl.pop.${pop.kind}.${pop.context}`) : null}
      </p>
    </div>,
    document.body,
  );
}
