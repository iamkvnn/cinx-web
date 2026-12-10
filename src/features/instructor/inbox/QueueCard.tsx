import type { MouseEvent } from "react";
import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InboxGroup } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { KIND_META, URGENCY_TEXT } from "../lib/kinds";
import { waitLabel } from "../lib/studio-format";
import { KindTile, ProgressBar } from "../ui/StudioBits";
import { groupTitle, useCountLabel } from "./use-count-label";

interface QueueCardProps {
  group: InboxGroup;
  /** filled brand style with the left bar */
  selected?: boolean;
  /** shows "Làm trước" instead of the wait */
  suggested?: boolean;
  /** the card's own URL (?group=), so it is a real link */
  href: string;
  now: number;
  /** search results span every course: the course title leads the count */
  showCourse?: boolean;
  onOpen: (key: string) => void;
}

/** One work group in the queue (sg-studio .g3): kind tile, title, kind · count, wait or "Làm trước", minutes, progress. */
export function QueueCard({ group, selected = false, suggested = false, href, now, showCourse = false, onOpen }: QueueCardProps) {
  const { t } = useTranslation("studio");
  const count = useCountLabel(group);
  const countLabel = showCourse ? `${group.courseTitle} · ${count}` : count;
  const title = groupTitle(group, t);
  const meta = KIND_META[group.kind];
  const wait = waitLabel(group.oldestAt, now, t);
  const total = group.progressDone + group.count;

  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen(group.key);
  }

  return (
    <a
      href={href}
      onClick={open}
      data-queue-card
      aria-current={selected ? "true" : undefined}
      aria-label={t("inbox.cardLabel", { title, kind: t(`kind.${group.kind}`), count: countLabel, wait })}
      className={cn(
        "relative mb-1 grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-transparent px-3 py-[11px] outline-none transition-colors hover:bg-soft focus-visible:ring-[3px] focus-visible:ring-brand/30",
        selected &&
          "border-[color-mix(in_srgb,var(--color-brand)_35%,var(--color-line))] bg-[color-mix(in_srgb,var(--color-brand)_7%,var(--color-surface))] hover:bg-[color-mix(in_srgb,var(--color-brand)_7%,var(--color-surface))] before:absolute before:-left-3 before:bottom-2 before:top-2 before:w-[3px] before:rounded-r-[3px] before:bg-brand",
      )}
    >
      <KindTile kind={group.kind} />
      <span className="grid min-w-0 grid-cols-1 gap-[5px]">
        <b className="line-clamp-2 min-w-0 break-words text-[13.5px] font-bold leading-snug" title={title}>{title}</b>
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs font-medium text-fg-subtle">
          <em className={cn("shrink-0 not-italic font-extrabold", meta.text)}>{t(`kind.${group.kind}`)}</em>
          <span aria-hidden className="shrink-0">·</span>
          <span className="min-w-0 break-words" title={countLabel}>{countLabel}</span>
        </span>
        {group.kind === "GRADING" && group.progressDone > 0 ? <ProgressBar value={group.progressDone / total} className="h-1" /> : null}
      </span>
      <span className="flex flex-col items-end gap-1.5">
        {suggested ? (
          <span className="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md bg-brand-subtle px-[7px] text-[11px] font-extrabold text-brand [&_svg]:size-[11px]">
            <Sparkles aria-hidden />
            {t("inbox.queue.doFirst")}
          </span>
        ) : (
          <span className={cn("whitespace-nowrap text-[11px] font-bold", URGENCY_TEXT[group.urgency])}>{wait}</span>
        )}
        {group.estimateMinutes ? <small className="text-xs font-extrabold text-fg-muted">{t("inbox.queue.minutes", { n: group.estimateMinutes })}</small> : null}
      </span>
    </a>
  );
}
