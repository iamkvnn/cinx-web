import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { cn } from "@/shared/lib/utils";

const readShown = (id: string) => {
  try { return Number(localStorage.getItem(`cinx.lab.hints.${id}`) ?? 0) || 0; } catch { return 0; }
};

/** A task's hints opened one at a time; how many are open is remembered on this device. */
export function StepHints({ id, hints }: { id: string; hints: string[] }) {
  const { t } = useTranslation("player");
  const [shown, setShown] = useState(() => readShown(id));
  const reveal = () => {
    const next = Math.min(hints.length, shown + 1);
    setShown(next);
    try { localStorage.setItem(`cinx.lab.hints.${id}`, String(next)); } catch { /* no storage */ }
  };
  return (
    <ol aria-label={t("lab.tabs.hints")} className="m-0 flex list-none flex-col gap-2 p-0">
      {hints.map((h, i) => {
        const open = i < shown;
        return (
          <li key={i} className={cn("flex gap-3 rounded-md px-3 py-2.5", open ? "bg-canvas" : "bg-soft/60")}>
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums", open ? "bg-brand text-on-brand" : "bg-surface text-fg-subtle shadow-xs")}>{i + 1}</span>
            {open ? <p className="m-0 animate-fade-in text-sm leading-relaxed text-fg">{h}</p> : i === shown ? (
              <Button variant="soft" size="sm" onClick={reveal} className="-my-0.5">{i === 0 ? t("lab.hints.first") : t("lab.hints.next")}</Button>
            ) : (
              <span className="flex items-center gap-1.5 text-sm text-fg-subtle"><Lock aria-hidden className="size-3.5" />{t("lab.hints.after", { n: i })}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
