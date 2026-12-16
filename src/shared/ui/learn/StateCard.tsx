import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

interface StateCardProps {
  icon: ReactNode;
  title: ReactNode;
  text?: ReactNode;
  /** Buttons / links shown under the text. */
  actions?: ReactNode;
  tone?: "neutral" | "error";
  /** Draw as a surface card (home sections) or plain (inside an existing frame). */
  framed?: boolean;
  className?: string;
  /** The icon is a picture that brings its own size (the owl), so it gets no tinted box. */
  bare?: boolean;
  /** Heading level for the title; 2 when the card sits right under the page h1. */
  headingLevel?: 2 | 3;
}

/** Empty / error block with one line of guidance and an action (design-principles, anti-defaults #11). */
export function StateCard({ icon, title, text, actions, tone = "neutral", framed = false, className, bare = false, headingLevel = 3 }: StateCardProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "flex flex-col items-center gap-2.5 px-6 py-10 text-center font-learn",
        framed && "rounded-xl bg-surface shadow-xs",
        className,
      )}
    >
      <span
        className={cn(
          "mb-1 grid place-items-center",
          !bare && "size-14 rounded-lg [&_svg]:size-6",
          !bare && (tone === "error" ? "bg-bad-subtle text-bad" : "bg-brand-subtle text-brand"),
        )}
      >
        {icon}
      </span>
      <Heading className="m-0 text-lg font-extrabold leading-snug text-fg">{title}</Heading>
      {text ? <p className="m-0 max-w-md text-sm leading-relaxed text-fg-muted">{text}</p> : null}
      {actions ? <div className="mt-2 flex flex-wrap justify-center gap-2.5">{actions}</div> : null}
    </div>
  );
}
