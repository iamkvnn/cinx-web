import { History } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { useDraftChanges } from "../editor-data";

/** What the update changes against the version on sale, five lines and a link to the full diff. */
export function RecentChanges({ courseId, onAll }: { courseId: string; onAll: () => void }) {
  const { t } = useTranslation("studio");
  const d = useDraftChanges(courseId, true).data;
  const recent = d
    ? [
        ...d.sections.added.map((s) => ({ tag: "add", text: t("editor.map.change.chapterAdded", { title: s.title }) })),
        ...d.lessons.added.map((l) => ({ tag: "add", text: l.title })),
        ...d.sections.renamed.map((s) => ({ tag: "mod", text: t("editor.map.change.renamed", { from: s.before, to: s.title }) })),
        ...d.lessons.changed.map((l) => ({ tag: "mod", text: l.title })),
      ]
    : [];
  if (!recent.length) return null;
  return (
    <section aria-label={t("editor.map.recent")} className="rounded-2xl bg-surface p-4 shadow-xs ring-1 ring-line">
      <div className="mb-2 flex items-center gap-2">
        <History aria-hidden className="size-4 text-fg-subtle" />
        <h3 className="m-0 text-sm font-bold">{t("editor.map.recent")}</h3>
        <button type="button" onClick={onAll} className="ml-auto inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg px-2 text-sm font-semibold text-brand hover:bg-brand-subtle">{t("editor.map.allChanges")}</button>
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0">
        {recent.slice(0, 5).map((c, i) => (
          <li key={i} className="flex min-w-0 items-center gap-2 text-sm">
            <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-xs font-bold", c.tag === "add" ? "bg-ok-subtle text-ok-strong" : "bg-brand-subtle text-brand")}>{t(`editor.map.tag.${c.tag}`)}</span>
            <span className="min-w-0 truncate">{c.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
