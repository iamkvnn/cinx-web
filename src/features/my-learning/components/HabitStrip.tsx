import type { ReactNode } from "react";
import { Check, Flame, Timer, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "@/shared/i18n";
import { RollingNumber } from "@/shared/ui/RollingNumber";

interface HabitStripProps {
  streak: number | null;
  longest: number | null;
  totalSeconds: number | null;
  done: number;
}

/** Four tinted habit tiles: current streak, longest streak, total hours, courses finished. */
export function HabitStrip({ streak, longest, totalSeconds, done }: HabitStripProps) {
  const { t } = useTranslation("myLearning");
  const dash = t("week.unknown");
  const hours = totalSeconds == null ? null : Math.round(totalSeconds / 3600);
  return (
    <div className="grid grid-cols-4 gap-3.5 max-lg:grid-cols-2">
      <Tile tone="bg-[linear-gradient(150deg,#fed7aa,#fff7ed)] text-[#9a3412]" iconTone="text-[#ea580c]" icon={<Flame />} value={streak == null ? dash : <RollingNumber value={streak} format={(n) => t("habits.streak", { n })} />} label={t("habits.streakLabel")} />
      <Tile tone="bg-[linear-gradient(150deg,#fde68a,#fffbeb)] text-[#92400e]" iconTone="text-[#d97706]" icon={<Trophy />} value={longest == null ? dash : <RollingNumber value={longest} format={(n) => t("habits.longest", { n })} />} label={t("habits.longestLabel")} />
      <Tile tone="bg-[linear-gradient(150deg,#c7d2fe,#eef2ff)] text-[#3730a3]" iconTone="text-brand" icon={<Timer />} value={hours == null ? dash : <RollingNumber value={hours} format={(n) => t("habits.hours", { n: formatNumber(n) })} />} label={t("habits.hoursLabel")} />
      <Tile tone="bg-[linear-gradient(150deg,#bbf7d0,#f0fdf4)] text-[#166534]" iconTone="text-ok" icon={<Check />} value={<RollingNumber value={done} format={(n) => t("habits.done", { n })} />} label={t("habits.doneLabel")} />
    </div>
  );
}

function Tile({ tone, iconTone, icon, value, label }: { tone: string; iconTone: string; icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className={`flex min-w-0 items-center gap-3.5 rounded-[20px] px-[18px] py-4 max-sm:flex-col max-sm:items-start max-sm:gap-2.5 max-sm:px-3.5 max-sm:py-3.5 ${tone}`}>
      <span aria-hidden className={`grid size-[46px] shrink-0 place-items-center rounded-[14px] bg-white/70 [&_svg]:size-[22px] max-sm:size-10 ${iconTone}`}>{icon}</span>
      <span className="min-w-0 text-[12.5px] font-bold leading-snug opacity-90">
        <b className="block text-2xl font-extrabold leading-[1.05] tracking-[-0.02em]">{value}</b>
        {label}
      </span>
    </div>
  );
}
