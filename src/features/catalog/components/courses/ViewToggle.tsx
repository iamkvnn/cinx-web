import { LayoutGrid, List } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { CatalogView } from "./catalogUrl";

interface ViewToggleProps {
  value: CatalogView;
  onChange: (value: CatalogView) => void;
}

/** Grid ⇄ list; the choice is kept in the URL `view`. */
export function ViewToggle({ value, onChange }: ViewToggleProps) {
  const { t } = useTranslation("catalog");
  const options = [
    { id: "grid" as const, icon: LayoutGrid, label: t("view.grid") },
    { id: "list" as const, icon: List, label: t("view.list") },
  ];
  return (
    <span role="group" aria-label={t("view.label")} className="inline-flex gap-0.5 rounded-xl bg-canvas p-1">
      {options.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          aria-label={label}
          onClick={() => onChange(id)}
          className={cn("grid size-9 place-items-center rounded-[9px]", value === id ? "bg-surface text-brand shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-fg-subtle hover:text-fg")}
        >
          <Icon aria-hidden className="size-[18px]" />
        </button>
      ))}
    </span>
  );
}
