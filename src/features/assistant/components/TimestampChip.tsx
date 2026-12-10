import { Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { clock } from "../lib";

interface TimestampChipProps {
  seconds: number;
  /** Absent outside the player: the moment is then plain text. */
  onSeek?: (seconds: number) => void;
}

/** A cited moment in an answer; in the player it seeks the video and leaves focus in the panel. */
export function TimestampChip({ seconds, onSeek }: TimestampChipProps) {
  const { t } = useTranslation("assistant");
  const label = clock(seconds * 1000);
  if (!onSeek) return <span className="font-bold text-fg">{label}</span>;
  return (
    <button
      type="button"
      onClick={() => onSeek(seconds)}
      aria-label={t("seekTo", { time: label })}
      className="inline-flex h-[22px] items-center gap-[3px] rounded-[7px] bg-brand-subtle px-[7px] align-[1px] text-[11.5px] font-extrabold leading-none text-brand hover:bg-brand hover:text-on-brand"
    >
      <Play aria-hidden className="size-[11px]" />
      {label}
    </button>
  );
}
