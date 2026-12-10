import { Link } from "react-router";
import { Award, Compass, Flame, Route, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useWelcomeScene } from "@/features/auth";
import { cn } from "@/shared/lib/utils";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";

/**
 * No enrolment yet: one dark invitation band greeting the learner, with two ways in and three steps. Right after
 * onboarding the welcome scene's owl lands beside the greeting (`data-moment-owl`) and its letters pop.
 */
export function EmptyLibrary({ name }: { name: string }) {
  const { t } = useTranslation("myLearning");
  const spot = useWelcomeScene((s) => s.spot);
  const landed = useWelcomeScene((s) => s.landed);
  const steps = t("empty.steps", { returnObjects: true }) as { title: string; text: string }[];
  const icons = [Search, Flame, Award];
  return (
    <section
      className="mb-16 mt-7 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-6 overflow-hidden rounded-[28px] p-10 text-white shadow-[0_18px_44px_rgba(67,56,202,.28)] max-md:grid-cols-1 max-sm:p-6"
      style={{ background: "radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--color-brand) 85%, #7c3aed) 0%, var(--color-ink) 65%)" }}
    >
      <div className="flex flex-col gap-3">
        <small className="text-[11.5px] font-extrabold tracking-[.06em] text-pop">{t("empty.eyebrow")}</small>
        <div className="flex items-center gap-3">
          {/* mounted when the scene starts, so the owl is past its splash by the landing */}
          {spot ? <span data-moment-owl aria-hidden className={cn("relative size-14 shrink-0", !landed && "invisible")}><OwlAvatar size={56} /></span> : null}
          <p data-moment-greeting className="m-0 text-2xl font-extrabold leading-tight text-white">{name ? t("empty.hello", { name }) : t("empty.helloNoName")}</p>
        </div>
        <h1 className="m-0 text-[32px] font-extrabold leading-[1.18] tracking-[-0.02em] [text-wrap:balance]">{t("empty.title")}</h1>
        <p className="m-0 max-w-[480px] text-[14.5px] font-semibold leading-relaxed text-white/80">{t("empty.text")}</p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          <Link to="/courses" className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-pop px-5 text-[14.5px] font-extrabold text-on-pop [--depth:var(--color-pop-depth)]">
            <Compass aria-hidden className="size-[17px]" />{t("empty.explore")}
          </Link>
          <Link to="/learning-paths" className="inline-flex h-12 items-center gap-2 rounded-[14px] px-[18px] text-[14.5px] font-extrabold text-white shadow-[inset_0_0_0_1.5px_rgba(255,255,255,.3)] hover:bg-white/10">
            <Route aria-hidden className="size-[17px]" />{t("empty.paths")}
          </Link>
        </div>
      </div>
      <ol className="m-0 grid list-none content-center gap-3 p-0">
        {steps.map((step, i) => {
          const Icon = icons[i] ?? Award;
          return (
            <li key={step.title} className="grid grid-cols-[44px_1fr] items-center gap-x-3.5 rounded-[18px] bg-white/[.08] px-4 py-3.5 text-[12.5px] font-semibold leading-snug text-white/70 shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)]">
              <span aria-hidden className="row-span-2 grid size-11 place-items-center rounded-[14px] bg-white/[.12] text-pop"><Icon className="size-5" /></span>
              <b className="text-[14.5px] font-extrabold text-white">{step.title}</b>
              {step.text}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
