import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { Tab } from "./use-workspace-state";

/** The segmented switch in the header strip: "Đề bài & cài đặt" | "Máy & nhiệm vụ", or with `three` Đề bài | Cài đặt | Máy & nhiệm vụ. */
export function TabSwitch({ tab, onTab, three, tabs }: { tab: Tab; onTab: (t: Tab) => void; three?: boolean; tabs?: Tab[] }) {
  const { t } = useTranslation("studio");
  return (
    <div role="tablist" aria-label={t("editor.labEnv.workspace.tabs")} className="inline-flex gap-0.5 rounded-ctl bg-soft p-0.5">
      {(tabs ?? (three ? (["statement", "settings", "machine"] as const) : (["statement", "machine"] as const))).map((k) => (
        <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => onTab(k)} className={cn("inline-flex h-7 items-center rounded-sm px-3 text-sm font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", tab === k ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}>
          {t(tabs ? `editor.labEnv.workspace.tabE.${k}` : three && k === "statement" ? "editor.labEnv.workspace.tab.statementOnly" : `editor.labEnv.workspace.tab.${k}`)}
        </button>
      ))}
    </div>
  );
}
