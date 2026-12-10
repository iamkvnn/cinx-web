import { CircleAlert, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

type Tone = "info" | "warn" | "busy" | "bad";

interface PlanBannerProps {
  tone: Tone;
  children: ReactNode;
  /** A control on the right, such as Tiếp tục gói or Làm mới. */
  action?: ReactNode;
}

const TONES: Record<Tone, string> = {
  info: "bg-soft text-fg-muted [&_svg]:text-fg-subtle",
  busy: "bg-soft text-fg-muted [&_svg]:text-fg-subtle",
  warn: "bg-[#fdf2e2] text-[#7c3a07] [&_svg]:text-[#b45309]",
  bad: "bg-bad-subtle text-[#7f1d1d] [&_svg]:text-bad-strong",
};

/** A note above the table: billing off, a pending end, an unpaid renewal, a payment being confirmed. */
export function PlanBanner({ tone, children, action }: PlanBannerProps) {
  const Icon = tone === "warn" ? TriangleAlert : tone === "bad" ? CircleAlert : tone === "busy" ? LoaderCircle : Info;
  return (
    <div
      role={tone === "warn" || tone === "bad" ? "alert" : "status"}
      className={cn("flex min-w-0 items-start gap-3 rounded-[14px] px-4 py-3.5 text-[14.5px] leading-[1.55] [&_svg]:mt-px [&_svg]:size-5 [&_svg]:shrink-0", TONES[tone])}
    >
      <Icon aria-hidden className={tone === "busy" ? "animate-spin" : undefined} />
      <span className="min-w-0 break-words">{children}</span>
      {action ? <span className="ml-auto shrink-0 text-sm font-extrabold text-brand [&_a]:inline-flex [&_a]:min-h-6 [&_a]:items-center [&_button]:min-h-6">{action}</span> : null}
    </div>
  );
}
