import { useTranslation } from "react-i18next";
import { Box, Map, Square } from "lucide-react";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import type { CampusView } from "../components/CampusCanvas";

/** The light 2D view, the overview (isometric, the default) or the 3D follow view. */
export function ViewToggle({ view, onView, className }: { view: CampusView; onView: (v: CampusView) => void; className?: string }) {
  const { t } = useTranslation("campus");
  const item = (v: CampusView, Icon: typeof Map, label: string) => (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={view === v}
        onClick={() => onView(v)}
        className="grid size-9 place-items-center rounded-full text-fg-muted transition-colors duration-fast hover:text-fg aria-pressed:bg-ink aria-pressed:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
      >
        <Icon aria-hidden className="size-4" />
      </button>
    </Tooltip>
  );
  return (
    <div role="group" aria-label={t("hud.view")} className={cn("campus-glass flex gap-0.5 rounded-full p-1", className)}>
      {item("flat", Square, t("hud.viewFlat"))}
      {item("iso", Map, t("hud.viewIso"))}
      {item("follow", Box, t("hud.viewFollow"))}
    </div>
  );
}
