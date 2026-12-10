import { Layers } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { LabStack } from "@/shared/types/lab-project";
import { Tip } from "../../../ui/Tip";

/** "Node 22 · Express API · Vitest"; the libraries baked into its image sit in the tooltip. */
export function StackChip({ stack, className }: { stack: LabStack | undefined; className?: string }) {
  const { t } = useTranslation("studio");
  if (!stack) return null;
  return (
    <Tip label={<span className="block max-w-72 font-normal leading-snug">{t("editor.labProject.stack.libs", { list: stack.libraries.join(" · ") })}</span>}>
      <button type="button" className={cn("inline-flex h-7 max-w-full items-center gap-1.5 rounded-ctl bg-canvas px-2 text-xs font-medium text-fg-muted ring-1 ring-inset ring-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5 [&_svg]:text-fg-subtle", className)}>
        <Layers aria-hidden />
        <span className="truncate">{stack.label} · {stack.testFramework.split(" ")[0]}</span>
      </button>
    </Tip>
  );
}
