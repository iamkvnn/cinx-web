import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Flame, Sparkles, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "@/shared/lib/use-reduced-motion";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { MyCourse } from "@/shared/types/my-learning";
import { Button } from "@/shared/ui/Button";
import { RollingNumber } from "@/shared/ui/RollingNumber";
import { percentOf } from "../lib/my-learning-data";

export interface RecapData {
  /** Mon–Sun of this week */
  days: { date: string; seconds: number }[];
  /** finished lessons this week, from the plan; null when there is no plan */
  lessons: number | null;
  streak: number | null;
  /** the course studied most recently */
  course?: MyCourse;
}

const SLIDE_MS = 5000;
const HOLD_MS = 220;
// each slide leans on a different token, over the same ink the hero band uses
const TONES = ["--color-brand", "--color-ok", "--color-warn", "--color-brand-depth", "--color-pop"] as const;

const wash = (tone: (typeof TONES)[number]): CSSProperties => ({
  background: `radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, var(${tone}) 80%, var(--color-ink)) 0%, var(--color-ink) 70%)`,
});

/** The "Tuần qua" entry: a ring-avatar chip that opens the stories. */
export function WeekRecapChip({ data }: { data: RecapData }) {
  const { t } = useTranslation("myLearning");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full items-center gap-3 rounded-xl bg-surface p-3 text-left shadow-sm transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-[conic-gradient(var(--color-brand),var(--color-pop),var(--color-brand))] p-0.5">
          <span className="grid size-full place-items-center rounded-full bg-surface text-brand"><Sparkles className="size-6" /></span>
        </span>
        <span className="grid min-w-0 flex-1">
          <b className="text-base font-extrabold text-fg">{t("recap.title")}</b>
          <span className="truncate text-sm font-medium text-fg-muted">{t("recap.text")}</span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-fg-subtle transition-transform duration-fast group-hover:translate-x-0.5" />
      </button>
      {open ? <WeekRecapStories data={data} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** A value that starts at zero and rolls up once its slide is on screen. */
function Counted({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => setShown(value), 150);
    return () => window.clearTimeout(id);
  }, [value]);
  return <RollingNumber value={shown} format={format} />;
}

function WeekRecapStories({ data, onClose }: { data: RecapData; onClose: () => void }) {
  const { t } = useTranslation("myLearning");
  const reduced = useReducedMotion();
  const addToast = useToastStore((s) => s.addToast);
  const labels = t("week.days", { returnObjects: true }) as string[];
  const minutes = Math.round(data.days.reduce((sum, d) => sum + d.seconds, 0) / 60);
  const peak = Math.max(1, ...data.days.map((d) => d.seconds));

  const slides: ("minutes" | "lessons" | "streak" | "course" | "end")[] = ["minutes"];
  if (data.lessons != null) slides.push("lessons");
  if (data.streak != null) slides.push("streak");
  if (data.course) slides.push("course");
  slides.push("end");

  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const last = index === slides.length - 1;
  const frame = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const press = useRef<{ x: number; y: number; timer: number; held: boolean } | null>(null);

  const go = useCallback((to: number) => {
    setIndex(Math.max(0, Math.min(slides.length - 1, to)));
    setProgress(0);
  }, [slides.length]);

  // time moves the slides on, except while held, on the last one, and with reduced motion (taps only)
  useEffect(() => {
    if (held || last || reduced) return;
    const id = window.setInterval(() => {
      setProgress((p) => {
        if (p + 50 / SLIDE_MS < 1) return p + 50 / SLIDE_MS;
        go(index + 1);
        return 0;
      });
    }, 50);
    return () => window.clearInterval(id);
  }, [held, last, reduced, index, go]);

  // focus lives in the dialog while it is open and goes back to the chip after
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const lock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = lock;
      before?.focus();
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowRight") go(index + 1);
      else if (event.key === "ArrowLeft") go(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, go, onClose]);

  function down(event: ReactPointerEvent) {
    const timer = window.setTimeout(() => {
      if (press.current) press.current.held = true;
      setHeld(true);
    }, HOLD_MS);
    press.current = { x: event.clientX, y: event.clientY, timer, held: false };
  }
  function move(event: ReactPointerEvent) {
    if (press.current && event.clientY - press.current.y > 90) {
      window.clearTimeout(press.current.timer);
      press.current = null;
      onClose();
    }
  }
  function up(event: ReactPointerEvent) {
    const p = press.current;
    press.current = null;
    if (!p) return;
    window.clearTimeout(p.timer);
    setHeld(false);
    if (p.held) return;
    const box = frame.current?.getBoundingClientRect();
    const left = box ? event.clientX - box.left < box.width / 3 : false;
    if (left) go(index - 1);
    else if (!last) go(index + 1);
  }
  function cancel() {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
    setHeld(false);
  }

  async function share() {
    const text = t("recap.shareText", { minutes, lessons: data.lessons ?? 0, streak: data.streak ?? 0 });
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        addToast(t("recap.copied"), "success");
      }
    } catch {
      // a dismissed share sheet is not an error
    }
  }

  const slide = slides[index];
  const tone = TONES[Math.min(index, TONES.length - 1)];
  const pill = "pointer-events-auto";

  return createPortal(
    <div role="presentation" onClick={(event) => event.target === event.currentTarget && onClose()} className="fixed inset-0 z-modal bg-ink md:grid md:place-items-center md:bg-ink/80 md:backdrop-blur-sm">
      <div
        ref={frame}
        role="dialog"
        aria-modal="true"
        aria-label={t("recap.title")}
        className="relative h-full w-full overflow-hidden font-learn text-white md:h-[90dvh] md:w-auto md:aspect-9/16 md:rounded-xl md:shadow-lg"
        style={wash(tone)}
      >
        <div aria-hidden className="absolute inset-0 touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} />
        <div className="pointer-events-none relative flex h-full flex-col gap-5 px-5 pb-8 md:px-6" style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}>
          <div className="flex items-center gap-3">
            <ol aria-label={t("recap.progress", { n: index + 1, total: slides.length })} className="m-0 flex flex-1 list-none gap-1 p-0">
              {slides.map((key, i) => (
                <li key={key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                  <span className="block h-full rounded-full bg-white" style={{ width: i < index || (reduced && i === index) ? "100%" : i === index ? `${progress * 100}%` : "0%" }} />
                </li>
              ))}
            </ol>
            <button ref={closeButton} type="button" aria-label={t("recap.close")} onClick={onClose} className={cn(pill, "grid size-9 shrink-0 place-items-center rounded-full text-white hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60")}>
              <X aria-hidden className="size-5" />
            </button>
          </div>

          <div key={slide} className="flex flex-1 flex-col justify-center gap-4 animate-sheet-up">
            {slide === "minutes" ? (
              <>
                <p className="m-0 text-lg font-semibold text-white/80">{t("recap.minutes.lead")}</p>
                <p className="m-0 text-5xl font-extrabold leading-tight tracking-tight"><Counted value={minutes} format={(n) => t("recap.minutes.value", { n })} /></p>
                <ol aria-hidden className="m-0 mt-2 flex h-28 list-none items-end gap-2 p-0">
                  {data.days.map((d, i) => (
                    <li key={d.date} className="grid h-full flex-1 grid-rows-[1fr_auto] justify-items-center gap-1.5">
                      <span className="flex w-full items-end"><span className={cn("block w-full rounded-sm", d.seconds > 0 ? "bg-pop" : "bg-white/20")} style={{ height: `${Math.max(6, (d.seconds / peak) * 100)}%` }} /></span>
                      <span className="text-xs font-bold text-white/70">{labels[i]}</span>
                    </li>
                  ))}
                </ol>
              </>
            ) : null}
            {slide === "lessons" ? (
              <>
                <p className="m-0 text-lg font-semibold text-white/80">{t("recap.lessons.lead")}</p>
                <p className="m-0 text-5xl font-extrabold leading-tight tracking-tight"><Counted value={data.lessons ?? 0} format={(n) => t("recap.lessons.value", { count: n })} /></p>
                <p className="m-0 text-base font-medium text-white/80">{data.lessons ? t("recap.lessons.some") : t("recap.lessons.none")}</p>
              </>
            ) : null}
            {slide === "streak" ? (
              <>
                <Flame aria-hidden className="size-14 text-pop" />
                <p className="m-0 text-lg font-semibold text-white/80">{t("recap.streak.lead")}</p>
                <p className="m-0 text-5xl font-extrabold leading-tight tracking-tight"><Counted value={data.streak ?? 0} format={(n) => t("recap.streak.value", { n })} /></p>
                <p className="m-0 text-base font-medium text-white/80">{data.streak ? t("recap.streak.some") : t("recap.streak.none")}</p>
              </>
            ) : null}
            {slide === "course" && data.course ? (
              <>
                <p className="m-0 text-lg font-semibold text-white/80">{t("recap.course.lead")}</p>
                {data.course.thumbnailUrl ? <img src={data.course.thumbnailUrl} alt="" className="aspect-video w-full rounded-lg object-cover shadow-lg" /> : null}
                <p className="m-0 text-3xl font-extrabold leading-tight tracking-tight">{data.course.title}</p>
                <p className="m-0 text-base font-medium text-white/80">{t("recap.course.progress", { pct: percentOf(data.course) })}</p>
              </>
            ) : null}
            {slide === "end" ? (
              <>
                <Sparkles aria-hidden className="size-12 text-pop" />
                <p className="m-0 text-4xl font-extrabold leading-tight tracking-tight">{t("recap.end.title")}</p>
                <p className="m-0 text-base font-medium text-white/80">{t("recap.end.text")}</p>
              </>
            ) : null}
          </div>

          {last ? (
            <div className="flex gap-3">
              <Button variant="tactile" size="lg" className={cn(pill, "flex-1")} onClick={() => void share()}>{t("recap.share")}</Button>
              <Button variant="ghost" size="lg" className={cn(pill, "flex-1 text-white hover:bg-white/15 hover:text-white")} onClick={onClose}>{t("recap.done")}</Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
