import { ChevronDown, ListOrdered } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Sheet, SheetContent, SheetTrigger } from "@/shared/ui/Dialog";
import type { ReadableSection } from "../lib/policy";

interface PolicyReadBarProps {
  sections: ReadableSection[];
  active: number;
  /** How far through the article, 0..1. */
  progress: number;
}

/** Below lg: a bar that sticks under the nav with the section being read and a reading line; it opens the contents. */
export function PolicyReadBar({ sections, active, progress }: PolicyReadBarProps) {
  const { t } = useTranslation("policies");
  const [open, setOpen] = useState(false);
  const current = sections[active];
  if (!current) return null;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <div className="sticky top-16 z-sticky -mx-4 mb-2 bg-canvas/95 backdrop-blur-md lg:hidden">
        <SheetTrigger asChild>
          <button type="button" className="flex min-h-12 w-full items-center gap-3 px-4 text-left">
            <ListOrdered aria-hidden className="size-4 shrink-0 text-brand" />
            <span className="min-w-0 flex-1 truncate text-sm font-bold">
              <span className="tabular-nums text-fg-subtle">{t("readBar.position", { n: active + 1, total: sections.length })}</span> · {current.heading}
            </span>
            <ChevronDown aria-hidden className="size-4 shrink-0 text-fg-muted" />
          </button>
        </SheetTrigger>
        <div aria-hidden className="h-0.5 bg-line">
          <i className="block h-full origin-left bg-brand" style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
      <SheetContent title={t("read.toc")}>
        <nav aria-label={t("read.tocLabel")} className="grid gap-1 pb-2">
          {sections.map((section, index) => (
            <a
              key={section.anchor}
              href={`#${section.anchor}`}
              aria-current={index === active ? "true" : undefined}
              onClick={() => setOpen(false)}
              className={cn("flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-bold", index === active ? "bg-brand-subtle text-brand" : "text-fg-muted hover:bg-soft")}
            >
              <span className="w-5 tabular-nums text-fg-subtle">{index + 1}</span>
              {section.heading}
            </a>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
