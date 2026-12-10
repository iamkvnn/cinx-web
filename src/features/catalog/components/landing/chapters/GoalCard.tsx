import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Code2, Server, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FeaturedApi } from "@/shared/api/endpoints/featured-api";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";
import type { OwlCueKind } from "@/shared/ui/learn/owl-bus";
import { PlayToggle } from "./PlayToggle";

const PACES = [15, 20, 30, 45];
const CYCLE_MS = 4200;
const ICONS = [Code2, Server, BarChart3, Sparkles];
const WEEKS_PER_MONTH = 4.33;

interface PathView { id: string | null; role: string; courses: string[]; minutes: number }

/**
 * Chapter 1: the visitor's goal. Up to three featured paths and four paces cycle on their own while the card is on
 * screen; the finish date and hours follow. The toggle pauses them, a press ends them, reduced motion never starts
 * them (WCAG 2.2.2). Paths come from the public
 * featured-paths endpoint (hours from estimatedMonths × hoursPerWeek); the scripted path stands in without them.
 */
export function GoalCard({ still, onCue }: { still: boolean; onCue: (kind: OwlCueKind, el: HTMLElement) => void }) {
  const { t, i18n } = useTranslation("home");
  const card = useRef<HTMLDivElement>(null);
  const paths = useQuery({
    queryKey: ["home", "featured-paths"],
    queryFn: async () => (await FeaturedApi.getFeaturedPaths()).data ?? [],
    retry: false,
    staleTime: 10 * 60 * 1000,
  });
  const sample = t("chapters.goal.sample", { returnObjects: true }) as { role: string; courses: string[]; months: number; hoursPerWeek: number };
  const views: PathView[] = (paths.data ?? []).filter((p) => p.active !== false && p.courses.length).slice(0, 3).map((p) => ({
    id: p.id,
    role: p.roleTitle,
    courses: p.courses.map((c) => c.title),
    minutes: p.estimatedMonths * p.hoursPerWeek * WEEKS_PER_MONTH * 60,
  }));
  const list = views.length ? views : [{ id: null, role: sample.role, courses: sample.courses, minutes: sample.months * sample.hoursPerWeek * WEEKS_PER_MONTH * 60 }];

  const reduced = useReducedMotion();
  const [pick, setPick] = useState(0);
  const [pace, setPace] = useState(20);
  const [chosen, setChosen] = useState(false);
  // it never stops for the pointer: the visible toggle pauses instead
  const [paused, setPaused] = useState(false);
  const [today] = useState(() => Date.now());
  const held = still || reduced || chosen || paused;
  const path = list[pick % list.length];
  const days = Math.ceil(path.minutes / pace);
  const finish = new Date(today + days * 864e5).toLocaleDateString(i18n.language, { day: "2-digit", month: "2-digit", year: "numeric" });

  // the roles and paces step on their own while the card is on screen, not paused, and nothing was chosen
  useEffect(() => {
    const el = card.current;
    if (!el || held) return;
    let timer = 0;
    const watch = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting) timer = window.setInterval(() => {
        setPick((p) => (p + 1) % Math.max(1, list.length));
        setPace((v) => PACES[(PACES.indexOf(v) + 1) % PACES.length]);
      }, CYCLE_MS);
    }, { threshold: 0.3 });
    watch.observe(el);
    return () => { watch.disconnect(); window.clearInterval(timer); };
  }, [held, list.length]);

  const hold = () => setChosen(true);

  return (
    <div
      ref={card}
      className={cn("ld-card", held && "is-held")}
      data-perch="top"
    >
      <span className="ld-tag"><b>1</b>{t("chapters.goal.tag")}</span>
      {!still && !reduced && !chosen ? <PlayToggle paused={paused} onToggle={() => setPaused((p) => !p)} className="ld-toggle-corner" /> : null}
      <h2>{t("chapters.goal.title")}</h2>
      <p className="ld-card-lead">{t("chapters.goal.lead")}</p>
      <div className="ld-label">{t("chapters.goal.roleLabel")}</div>
      <div className="ld-roles">
        {list.map((p, i) => {
          const Icon = ICONS[i % ICONS.length];
          return (
            <button key={p.role} type="button" aria-pressed={i === pick % list.length} className={cn(i === pick % list.length && "is-on")} onClick={() => { setPick(i); hold(); if (card.current) onCue("hop", card.current); }}>
              <i><Icon aria-hidden className="size-4" /></i>{p.role}<s />
            </button>
          );
        })}
      </div>
      <div className="ld-pace">
        {t("chapters.goal.paceLabel")}
        {PACES.map((m) => (
          <button key={m} type="button" aria-pressed={m === pace} className={cn(m === pace && "is-on")} onClick={() => { setPace(m); hold(); }}>
            {t("chapters.goal.minutes", { n: m })}
          </button>
        ))}
      </div>
      <ol className="ld-path" key={`${path.role}-${pace}`}>
        {path.courses.slice(0, 5).map((c, i) => <li key={c} style={{ animationDelay: `${i * 70}ms` }}>{c}</li>)}
      </ol>
      <div className="ld-finish">
        <div>
          <small>{t("chapters.goal.finishLabel")}</small>
          <div className="ld-finish-date" key={finish}>{finish}</div>
        </div>
        <div className="ld-finish-meta">
          {t("chapters.goal.meta", { courses: path.courses.length, hours: Math.round(path.minutes / 60) })}
          <br />
          {t("chapters.goal.months", { n: Math.max(1, Math.round(days / 30)) })}
        </div>
      </div>
      <div className="ld-foot">
        <small>{t("chapters.goal.foot")}</small>
        <Link to={path.id ? `/paths/${path.id}` : "/courses"} className="ld-btn tactile">{t("chapters.goal.cta")}</Link>
      </div>
    </div>
  );
}
