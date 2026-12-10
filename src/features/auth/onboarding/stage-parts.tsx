import type { CSSProperties, ReactNode } from "react";
import { ArrowLeft, CircleAlert, Clock, Gauge, Languages, Layers, Target, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { Checkbox } from "@/shared/ui/Field";
import { SCREENS, useTitleRef, type OnboardingFlow } from "./onboarding-flow";

export function Title({ children }: { children: ReactNode }) {
  const titleRef = useTitleRef();
  return <h1 ref={titleRef} tabIndex={-1} className="ob-type m-0 text-xl font-bold leading-snug outline-none sm:text-2xl lg:text-3xl 2xl:text-4xl">{children}</h1>;
}

/** The six screens as one bar that fills as the learner moves, with where they are in words. */
export function Steps({ screen }: { screen: number }) {
  const { t } = useTranslation("onboarding");
  const done = screen >= SCREENS;
  return (
    <div className="mx-auto grid w-full max-w-md gap-1.5">
      <div role="progressbar" aria-label={t("aside.stepsLabel")} aria-valuemin={0} aria-valuemax={SCREENS} aria-valuenow={Math.min(screen + 1, SCREENS)} className="flex gap-1">
        {Array.from({ length: SCREENS }, (_, k) => (
          <span key={k} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-strong/50">
            <span className={cn("block h-full origin-left rounded-full bg-brand transition-transform duration-slow ease-standard", k < screen || done ? "scale-x-100" : k === screen ? "scale-x-50" : "scale-x-0")} />
          </span>
        ))}
      </div>
      <span className="text-center text-xs font-semibold tabular-nums text-fg-muted max-sm:hidden">
        {done ? t("v2.a.allDone") : t("v2.a.stepOf", { n: screen + 1, total: SCREENS })}
      </span>
    </div>
  );
}

/** The egg the welcome scene hatches at the end, warming in a ring that fills with each step; a still picture when effects are off. */
export function Egg({ progress }: { progress: number }) {
  const still = useDecorativeMotionOff();
  return (
    <span className="ob-a-nest relative grid size-20 shrink-0 place-items-center sm:size-24 lg:size-44 2xl:size-52" style={{ "--warmth": progress } as CSSProperties}>
      <svg viewBox="0 0 100 100" aria-hidden className="absolute -inset-2 -rotate-90 overflow-visible">
        <circle cx="50" cy="50" r="48" fill="none" strokeWidth="2" className="stroke-line" />
        <circle cx="50" cy="50" r="48" fill="none" strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.max(progress * 100, 0.1)} 100`} className="stroke-brand transition-[stroke-dasharray] duration-slow ease-standard" />
      </svg>
      <span data-moment-egg aria-hidden className="grid size-3/4 place-items-center">{still ? <StillEgg /> : null}</span>
    </span>
  );
}

/** The egg as a still picture, when effects are off and the welcome scene stays away. */
function StillEgg() {
  return (
    <svg viewBox="0 0 64 80" aria-hidden className="h-full w-auto">
      <path d="M32 4C17 4 6 28 6 46c0 16 11.6 28 26 28s26-12 26-28C58 28 47 4 32 4Z" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <circle cx="22" cy="40" r="4.5" className="fill-brand/25" />
      <circle cx="40" cy="30" r="3" className="fill-pop/50" />
      <circle cx="38" cy="54" r="5.5" className="fill-brand/20" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-xl font-bold tracking-tight text-fg">
      <svg viewBox="0 0 32 32" aria-hidden className="size-8 text-brand">
        <rect width="32" height="32" rx="10" fill="currentColor" />
        <path d="M9 21.5c3.2 0 3.6-11 7-11s3.8 11 7 11" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      <span className="max-sm:hidden">cinx</span>
    </span>
  );
}

export function Actions({ children, lead }: { children: ReactNode; lead?: ReactNode }) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5 max-sm:mt-5 max-sm:pt-4">
      {lead}
      <span className="ml-auto flex flex-wrap items-center justify-end gap-2">{children}</span>
    </div>
  );
}

export function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  const { t } = useTranslation("onboarding");
  return <Button variant="ghost" size="lg" aria-disabled={disabled || undefined} onClick={() => !disabled && onClick()}><ArrowLeft aria-hidden />{t("v2.back")}</Button>;
}

export function Note({ tone, children }: { tone?: "error"; children: ReactNode }) {
  return (
    <div role={tone ? "alert" : undefined} className={cn("flex items-center gap-3 rounded-lg px-4 py-3 text-sm", tone ? "bg-bad-subtle text-bad-strong" : "bg-soft text-fg-muted")}>
      {tone ? <CircleAlert aria-hidden className="size-5 shrink-0" /> : null}{children}
    </div>
  );
}

/** The one agreement checkbox; the whole line is the target and each link stays on one line. */
export function Agree({ flow }: { flow: OnboardingFlow }) {
  const { t } = useTranslation("onboarding");
  const { terms, privacy } = flow.agreement;
  const link = (slug: string | null | undefined, label: string) =>
    slug ? <a href={`/policies/${slug}`} target="_blank" rel="noopener" className="whitespace-nowrap font-semibold text-brand underline underline-offset-2">{label}</a> : <span className="whitespace-nowrap">{label}</span>;
  return (
    <Checkbox
      checked={flow.agreed}
      onChange={(event) => flow.setAgreed(event.target.checked)}
      className="text-sm text-fg-muted"
      label={<>{t("agreement.before")} {link(terms?.slug, t("agreement.terms"))} {t("agreement.and")} {link(privacy?.slug, t("agreement.privacy"))} {t("agreement.after")}</>}
    />
  );
}

/** What the owl has remembered so far, in the order it asked. */
function useMemory(flow: OnboardingFlow) {
  const { t } = useTranslation("onboarding");
  const { t: tp } = useTranslation("profile");
  const a = flow.answers;
  const topics = (flow.topics.data ?? []).filter((topic) => flow.topicIds.includes(topic.id)).map((topic) => topic.name);
  return [
    { key: "name", icon: <UserRound aria-hidden />, text: flow.step > 1 ? flow.draft.name.trim() : "" },
    { key: "goal", icon: <Target aria-hidden />, text: a.goal ? tp(`learning.goal.${a.goal}`) : "" },
    { key: "level", icon: <Gauge aria-hidden />, text: a.level ? tp(`learning.level.${a.level}`) : "" },
    { key: "minutes", icon: <Clock aria-hidden />, text: a.minutesPerDay ? t("v2.perDay", { count: a.minutesPerDay }) : "" },
    { key: "language", icon: <Languages aria-hidden />, text: a.contentLanguage ? tp(`learning.language.${a.contentLanguage}`) : "" },
    { key: "topics", icon: <Layers aria-hidden />, text: flow.step > 3 ? topics.join(", ") : "" },
  ].filter((item) => item.text);
}

export function MemoryList({ flow, large }: { flow: OnboardingFlow; large?: boolean }) {
  const items = useMemory(flow);
  return (
    <ul className={cn("m-0 grid list-none gap-2 p-0", large && "gap-3")}>
      {items.map((item) => (
        <li key={item.key} className={cn("ob-remember flex min-w-0 items-center gap-3 text-sm text-fg [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-brand", large && "text-base")}>
          {item.icon}<span className="min-w-0 truncate">{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** "Cú đã nhớ": a list under the owl on a wide screen, a row of chips on a phone. */
export function Memory({ flow }: { flow: OnboardingFlow }) {
  const { t } = useTranslation("onboarding");
  const items = useMemory(flow);
  if (items.length === 0 || flow.step === 4) return null;
  return (
    <div className="min-w-0">
      <div className="hidden lg:grid lg:gap-3">
        <p className="m-0 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{t("v2.trail")}</p>
        <MemoryList flow={flow} />
      </div>
      <ul aria-label={t("v2.trail")} className="quiet-scroll m-0 flex list-none gap-1.5 overflow-x-auto p-0 pb-1 lg:hidden">
        {items.map((item) => <li key={item.key} className="ob-remember shrink-0 rounded-full bg-surface/80 px-3 py-1 text-xs font-semibold text-fg-muted shadow-xs">{item.text}</li>)}
      </ul>
    </div>
  );
}
