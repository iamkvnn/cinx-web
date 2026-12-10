import { useState } from "react";
import { Link } from "react-router";
import { gsap } from "gsap";
import { Crown, Flame, Glasses, Snowflake, Sparkles, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OwlOutfit } from "@/shared/types";
import { OwlAvatar, type OwlCue } from "@/shared/ui/learn/OwlAvatar";
import { SceneTabs, type Scene } from "./SceneTabs";

const FREE = [0, 2, 4, 6];
const BUSY = 2;
const MOVED_TO = 3;
const NO_OUTFIT: OwlOutfit = { palette: null, head: null, face: null, effect: null, hold: null };
// streak milestones and the wardrobe item each opens (owl-skins.ts codes)
const MILES: { days: number; slot: keyof OwlOutfit; code: string; Icon: LucideIcon }[] = [
  { days: 3, slot: "face", code: "round-glasses", Icon: Glasses },
  { days: 7, slot: "palette", code: "snow", Icon: Snowflake },
  { days: 30, slot: "effect", code: "sparkle-trail", Icon: Sparkles },
  { days: 100, slot: "head", code: "crown", Icon: Crown },
];

/** Chapter 2: the self-arranging week, then the streak that dresses the owl. Both scenes are scripted. */
export function DailyCard({ still }: { still: boolean }) {
  const { t } = useTranslation("home");
  const [outfit, setOutfit] = useState<OwlOutfit>(NO_OUTFIT);
  const [cue, setCue] = useState<OwlCue | null>(null);
  const days = t("chapters.daily.days", { returnObjects: true }) as string[];
  const lessons = t("chapters.daily.lessons", { returnObjects: true }) as [string, number][];
  const steps = t("chapters.daily.steps", { returnObjects: true }) as string[];
  const miles = t("chapters.daily.miles", { returnObjects: true }) as string[];

  const scenes: Scene[] = [
    {
      label: t("chapters.daily.tabs.week"),
      content: (
        <>
          <div className="ld-cap" />
          <div className="ld-cal">
            {days.map((d) => <div key={d} className="ld-day"><span>{d}</span><em>{t("chapters.daily.busy")}</em></div>)}
            {lessons.map(([name, min]) => <div key={name} className="ld-chip"><b>{name}</b>{t("chapters.goal.minutes", { n: min })}<em>{t("chapters.daily.moved")}</em></div>)}
          </div>
          <div className="ld-calfoot"><div className="ld-bar"><i /></div><span className="ld-done">✓ {t("chapters.daily.done")}</span></div>
        </>
      ),
      build(root) {
        const cap = root.querySelector<HTMLElement>(".ld-cap")!;
        const dayEls = [...root.querySelectorAll<HTMLElement>(".ld-day")];
        const chips = [...root.querySelectorAll<HTMLElement>(".ld-chip")];
        const say = (i: number) => { cap.classList.remove("is-in"); void cap.offsetWidth; cap.textContent = steps[i]; cap.classList.add("is-in"); };
        // a week of columns, or of rows on a narrow card (chapters.css), where a chip sits after the day's name
        const rows = getComputedStyle(root.querySelector(".ld-cal")!).gridTemplateColumns.split(" ").length === 1;
        const spot = (d: number) => rows ? { x: dayEls[d].offsetLeft + 44, top: dayEls[d].offsetTop + 3 } : { x: dayEls[d].offsetLeft + 2, top: 52 };
        dayEls.forEach((d) => d.classList.remove("is-free", "is-busy"));
        chips.forEach((c) => { c.style.width = rows ? "" : `${dayEls[0].offsetWidth - 4}px`; c.classList.remove("is-moved"); });
        gsap.set(chips, { opacity: 0, y: -30, x: (i: number) => spot(FREE[i]).x, top: (i: number) => spot(FREE[i]).top });
        gsap.set(root.querySelector(".ld-bar i"), { scaleX: 0, transformOrigin: "left center" });
        gsap.set(root.querySelector(".ld-done"), { opacity: 0, y: 6 });
        const tl = gsap.timeline();
        tl.call(say, [0], 0.1);
        FREE.forEach((d, i) => tl.call(() => dayEls[d].classList.add("is-free"), undefined, 0.4 + i * 0.22));
        tl.call(say, [1], 1.8);
        chips.forEach((c, i) => tl.to(c, { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.8)" }, 2 + i * 0.2));
        tl.call(say, [2], 3.8);
        tl.call(() => dayEls[BUSY].classList.add("is-busy"), undefined, 4);
        tl.to(chips[1], { ...spot(MOVED_TO), duration: 0.8, ease: "power2.inOut" }, 4.5);
        tl.call(() => { dayEls[MOVED_TO].classList.add("is-free"); chips[1].classList.add("is-moved"); }, undefined, 5.2);
        tl.call(say, [3], 5.8);
        tl.to(root.querySelector(".ld-bar i"), { scaleX: 1, duration: 0.9, ease: "power2.out" }, 5.9);
        tl.to(root.querySelector(".ld-done"), { opacity: 1, y: 0, duration: 0.4 }, 6.5);
        tl.to({}, { duration: 2.6 }, 6.9);
        return tl;
      },
    },
    {
      label: t("chapters.daily.tabs.streak"),
      content: (
        <>
          <div className="ld-streak">
            <span className="ld-mini-owl"><OwlAvatar size={150} outfit={outfit} cue={cue} /></span>
            <div>
              <div className="ld-flame"><span><Flame aria-hidden /></span><b className="ld-count">1</b><small>{t("chapters.daily.streakUnit")}</small></div>
              <div className="ld-unlock" />
            </div>
          </div>
          <div className="ld-miles">
            {MILES.map((m, i) => <div key={m.code} className="ld-mile"><i><m.Icon aria-hidden /></i><b>{t("chapters.daily.mileDays", { n: m.days })}</b><small>{miles[i]}</small></div>)}
          </div>
        </>
      ),
      build(root) {
        const count = root.querySelector<HTMLElement>(".ld-count")!;
        const unlock = root.querySelector<HTMLElement>(".ld-unlock")!;
        const mileEls = [...root.querySelectorAll<HTMLElement>(".ld-mile")];
        setOutfit(NO_OUTFIT);
        mileEls.forEach((m) => m.classList.remove("is-got"));
        unlock.classList.remove("is-in");
        count.textContent = "1";
        const tl = gsap.timeline(), n = { v: 1 };
        let at = 0.3;
        MILES.forEach((m, i) => {
          const dur = i < 2 ? 0.9 : 1.3;
          tl.to(n, { v: m.days, duration: dur, ease: "power1.in", onUpdate: () => { count.textContent = String(Math.round(n.v)); } }, at);
          tl.call(() => {
            mileEls[i].classList.add("is-got");
            unlock.classList.remove("is-in"); void unlock.offsetWidth;
            unlock.innerHTML = `<small>${t("chapters.daily.unlock")}</small>${miles[i]}`;
            unlock.classList.add("is-in");
            setOutfit((o) => ({ ...o, [m.slot]: m.code }));
            setCue({ kind: i === MILES.length - 1 ? "celebrate" : "happy", id: Date.now() });
          }, undefined, at + dur);
          at += dur + 1.2;
        });
        tl.to({}, { duration: 1.6 }, at);
        return tl;
      },
    },
  ];

  return (
    <div className="ld-card" data-perch="top">
      <span className="ld-tag"><b>2</b>{t("chapters.daily.tag")}</span>
      <h2>{t("chapters.daily.title")}</h2>
      <p className="ld-card-lead">{t("chapters.daily.lead")}</p>
      <SceneTabs scenes={scenes} still={still} />
      <div className="ld-foot">
        <small>{t("chapters.daily.foot")}</small>
        <Link to="/register" className="ld-btn tactile">{t("chapters.daily.cta")}</Link>
      </div>
    </div>
  );
}
