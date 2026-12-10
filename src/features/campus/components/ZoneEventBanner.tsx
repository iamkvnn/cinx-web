import { useTranslation } from "react-i18next";
import { ArrowRight, Coffee, Presentation, Trophy } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { cn } from "@/shared/lib/utils";
import type { CampusSnapshot } from "../scene/engine";
import { clock, untilLabel } from "../lib/time";

const KIND_ICON = { quiz: Trophy, lecture: Presentation, meetup: Coffee } as const;

type ZoneEvent = NonNullable<CampusSnapshot["event"]>;

/**
 * The zone's own event, inside the zone: live ("Đang diễn ra", time left) or due within the hour ("Bắt đầu lúc 20:00").
 * It wears the HUD's live/next strip; `action` names what a press does (the host's panel tab, or the way there).
 */
export function ZoneEventBanner({ event, action, onAct, className }: { event: ZoneEvent; action: string | null; onAct: () => void; className?: string }) {
  const { t } = useTranslation("campus");
  const Icon = KIND_ICON[event.kind];
  const time = event.live ? `${t("zoneEvent.live")} · ${untilLabel(t, event.startsAt, event.endsAt)}` : t("zoneEvent.soon", { time: clock(event.startsAt) });
  // an event for one course says which, so learners of other courses know it is not theirs
  const when = event.courseTitle ? `${time} · ${event.courseTitle}` : time;
  const body = (
    <>
      <span className={cn("relative grid size-8 shrink-0 place-items-center rounded-lg", `campus-kind-${event.kind}`)}>
        <Icon aria-hidden />
        {/* the dot's own class positions its pulse, so a wrapper places it */}
        <span className="absolute -right-0.5 -top-0.5 grid">
          <span className={cn("campus-live-dot size-2.5 rounded-full ring-2 ring-surface", event.live ? "bg-bad text-bad" : "bg-warn text-warn")} />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-fg-muted"><span className="sr-only">{t(`kinds.${event.kind}`)} · </span>{when}</span>
        <b className="block truncate text-sm leading-snug">{event.title}</b>
      </span>
      {action && <span className="ml-1 inline-flex shrink-0 items-center gap-1 font-bold text-brand">{action}<ArrowRight aria-hidden /></span>}
    </>
  );
  const look = "campus-chunk pointer-events-auto flex h-auto max-w-[calc(100vw-2rem)] items-center sm:max-w-sm justify-start gap-2.5 self-start py-1.5 pl-1.5 pr-3 text-left text-xs";
  if (!action) return <div className={cn(look, "[&_svg]:size-3.5", className)}>{body}</div>;
  return <Button variant="secondary" size="sm" onClick={onAct} className={cn(look, className)}>{body}</Button>;
}
