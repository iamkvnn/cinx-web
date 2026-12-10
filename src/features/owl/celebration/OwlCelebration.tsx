import { lazy, Suspense, useCallback, useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CircleCheck, Flame } from "lucide-react";
import { useTranslation } from "react-i18next";
import { previewProposal } from "@/shared/config/preview";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { cn } from "@/shared/lib/utils";
import type { OwlWardrobeItemResponse } from "@/shared/types";
import { StreakFlame } from "@/shared/ui/learn/StreakFlame";
import { useOwlCelebration, type Celebration } from "./store";
import { UnlockCard } from "./UnlockCard";
import "./celebration.css";

// the Rive runtime loads with the first celebration, not with the page
const OwlFlyer = lazy(() => import("./OwlFlyer"));

const COLOURS = ["#4338ca", "#84cc16", "#f59e0b", "#ec4899", "#22d3ee", "#a3e635", "#6366f1", "#fb923c"];
const CONFETTI = Array.from({ length: 46 }, (_, i) => ({
  "--x": `${(i * 37) % 100}%`, "--d": `${2.2 + ((i * 13) % 10) / 10}s`, "--t": `${((i * 7) % 12) / 20}s`, "--c": COLOURS[i % COLOURS.length],
  "--dx": `${(i % 2 ? 1 : -1) * (20 + ((i * 11) % 80))}px`, "--r": `${(i % 2 ? 1 : -1) * (240 + ((i * 47) % 400))}deg`, round: i % 4 === 0,
}));
const CAPTION_MS = 3600;
const UNLOCK_AFTER_MS = 1600;
/** When the spark lands on the grey flame of a relit streak. */
const RELIGHT_MS = 750;

/**
 * The celebration over any page (ui-spec "Celebration overlay"): the owl flies across, confetti falls, a caption holds
 * at the top, and an unlock card offers the item the lesson opened. With reduced motion only the unlock card shows.
 */
export function OwlCelebration() {
  const { t } = useTranslation("common");
  const reduced = useDecorativeMotionOff();
  const current = useOwlCelebration((s) => s.current);
  const done = useOwlCelebration((s) => s.done);
  // the last celebration keeps the flyer (and its Rive owl) mounted between celebrations
  const [last, setLast] = useState<Celebration | null>(null);
  const [flying, setFlying] = useState<number | null>(null);
  const [card, setCard] = useState<OwlWardrobeItemResponse | null>(null);
  const [litId, setLitId] = useState<number | null>(null);

  // dev preview of the relight (route player-relight)
  useEffect(() => {
    if (import.meta.env.DEV && previewProposal("relight")) {
      useOwlCelebration.getState().celebrate({ kind: "lesson", streak: 1, extended: true, relit: true, unlocked: null, outfit: null });
    }
  }, []);

  useEffect(() => {
    if (!current) return;
    if (reduced) {
      if (current.unlocked) setCard(current.unlocked);
      done(current.id);
      return;
    }
    setLast(current);
  }, [current, reduced, done]);

  const takeOff = useCallback(() => {
    if (!last) return;
    setFlying(last.id);
    if (last.relit) { const id = last.id; window.setTimeout(() => setLitId(id), RELIGHT_MS); }
    window.setTimeout(() => setFlying((id) => (id === last.id ? null : id)), CAPTION_MS);
    if (last.unlocked) { const item = last.unlocked; window.setTimeout(() => setCard(item), UNLOCK_AFTER_MS); }
  }, [last]);
  const landed = useCallback(() => { if (last) done(last.id); }, [last, done]);
  const closeCard = useCallback(() => setCard(null), []);

  const showing = last && flying === last.id ? last : null;
  // the flame takes the badge's place on a milestone, on the lesson that extends the streak and on one that relights it
  const flameOn = !!showing && (showing.kind === "milestone" || showing.extended || showing.relit);
  // a relit streak shows the grey flame until the spark lands
  const relighting = !!showing?.relit && litId !== showing.id;
  const title = showing?.kind === "milestone" ? t("owl.caption.milestone", { n: showing.streak })
    : showing?.relit && !relighting ? t("owl.caption.relit") : t("owl.caption.lesson");
  const sub = relighting ? t("owl.caption.out") : showing?.unlocked ? t("owl.caption.unlocked") : showing?.streak ? t("owl.caption.streak", { n: showing.streak }) : null;
  const flare = !flameOn || !showing ? 0 : showing.relit ? (relighting ? 0 : showing.id) : showing.id;
  return (
    <>
      {last ? createPortal(
        <div className="owl-cel" aria-hidden>
          {showing ? (
            <div key={showing.id} className="owl-cel__conf">
              {CONFETTI.map(({ round, ...vars }, i) => <i key={i} className={round ? "r" : undefined} style={vars as CSSProperties} />)}
            </div>
          ) : null}
          <div className={`owl-cel__cap${showing ? " is-on" : ""}`}>
            <span className="inline-flex h-[52px] items-center gap-2.5 rounded-full bg-ink pl-3.5 pr-[22px] font-learn text-lg font-extrabold text-white shadow-[0_16px_40px_rgba(22,20,58,.35)]">
              <span className="relative grid size-[34px] place-items-center">
                {/* mounted with the first celebration and kept, so later ones skip the Rive splash */}
                {last.streak != null ? (
                  <StreakFlame days={relighting ? 0 : last.streak} flare={flare} className={cn("absolute -top-4 h-12 w-10", !flameOn && "invisible")} />
                ) : null}
                {flameOn ? null : <span className="grid size-full place-items-center rounded-full bg-pop text-on-pop"><CircleCheck className="size-[19px]" /></span>}
                {relighting ? <i className="owl-cel__spark" /> : null}
              </span>
              {title}
              {sub ? <small className="text-sm font-bold text-white/70">{sub}</small> : null}
              {showing?.kind === "lesson" && showing.streak && !flameOn ? <Flame className="size-4 text-[#fb923c]" /> : null}
            </span>
          </div>
          {!reduced ? <Suspense fallback={null}><OwlFlyer celebration={last} onTakeOff={takeOff} onDone={landed} /></Suspense> : null}
        </div>,
        document.body,
      ) : null}
      {card ? <UnlockCard item={card} onClose={closeCard} /> : null}
    </>
  );
}
