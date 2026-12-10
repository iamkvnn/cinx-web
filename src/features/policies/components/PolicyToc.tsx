import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

interface PolicyTocProps {
  sections: { anchor: string; heading: string }[];
}

/** The contents column. The section nearest the top of the window is marked; a click jumps by URL fragment. */
export function PolicyToc({ sections }: PolicyTocProps) {
  const { t } = useTranslation("policies");
  const [active, setActive] = useState(sections[0]?.anchor);

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const first = sections.find((section) => visible.has(section.anchor));
        if (first) setActive(first.anchor);
      },
      { rootMargin: "-90px 0px -65% 0px" },
    );
    for (const section of sections) {
      const node = document.getElementById(section.anchor);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [sections]);

  return (
    <div>
      <h2 className="mb-2 px-3 text-xs font-extrabold tracking-[0.06em] text-fg-subtle">{t("read.toc")}</h2>
      <nav aria-label={t("read.tocLabel")} className="grid gap-px">
        {sections.map((section, index) => (
          <a
            key={section.anchor}
            href={`#${section.anchor}`}
            aria-current={active === section.anchor ? "true" : undefined}
            onClick={() => setActive(section.anchor)}
            className={cn(
              "flex gap-2.5 rounded-[10px] px-3 py-[9px] text-sm font-bold leading-[1.35]",
              active === section.anchor ? "bg-brand-subtle text-brand" : "text-fg-muted hover:bg-soft hover:text-fg",
            )}
          >
            <span className={cn("min-w-[18px] tabular-nums", active === section.anchor ? "text-brand" : "text-fg-subtle")}>{index + 1}</span>
            {section.heading}
          </a>
        ))}
      </nav>
    </div>
  );
}
