import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LabAuthoringApi } from "@/shared/api/endpoints/lab-api";
import type { LabTemplate } from "@/shared/types/lab";
import { useEditor } from "../../editor-context";
import { labKindKey } from "./lab-model";
import { useTranslation } from "react-i18next";
import { Braces, Clock, FolderTree, ListChecks, Loader, Server, Sparkles, type LucideIcon } from "lucide-react";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../../ui/classes";

type Kind = LabTemplate["kind"];

const KIND: Record<Kind, { icon: LucideIcon; tint: string }> = {
  CODE: { icon: Braces, tint: "bg-brand-subtle text-brand" },
  PROJECT: { icon: FolderTree, tint: "bg-ai-subtle text-ai" },
  ENVIRONMENT: { icon: Server, tint: "bg-ok-subtle text-ok-strong" },
};

/**
 * "Hoặc bắt đầu từ bài mẫu": the templates cinx ships, filtered by kind. "Dùng mẫu" makes the template this lesson's
 * draft (statement, machine or stack, tasks, scripts); the instructor checks and releases it as any draft.
 */
export function TemplateGallery({ lessonId, disabled }: { lessonId: string; disabled: boolean }) {
  const { t } = useTranslation("studio");
  const add = useToastStore((x) => x.addToast);
  const { courseId } = useEditor();
  const qc = useQueryClient();
  const [kind, setKind] = useState<Kind | "ALL">("ALL");
  const list = useQuery({ queryKey: ["studio", "lab-templates"], queryFn: async () => (await LabAuthoringApi.templates()).data ?? [], staleTime: Infinity });
  const use = useMutation({
    mutationFn: async (x: LabTemplate) => { await LabAuthoringApi.fromTemplate(courseId, lessonId, x.id); return x; },
    onSuccess: (x) => {
      // the lesson now has a lab of the template's kind: its editor loads the new draft
      qc.setQueryData(labKindKey(courseId, lessonId), x.kind);
      void qc.invalidateQueries({ queryKey: ["studio", "editor", courseId] });
      add(t("editor.labTemplates.used", { title: x.title }), "success");
    },
    onError: () => add(t("editor.labTemplates.failed"), "error"),
  });
  const TEMPLATES = list.data ?? [];
  if (list.isError || (list.isSuccess && TEMPLATES.length === 0)) return null;
  const shown = TEMPLATES.filter((x) => kind === "ALL" || x.kind === kind);
  const filters: (Kind | "ALL")[] = ["ALL", "ENVIRONMENT", "PROJECT", "CODE"];
  return (
    <section aria-labelledby="lab-templates" className="mt-4 grid gap-3 rounded-md border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-ctl bg-canvas text-fg-muted ring-1 ring-inset ring-line [&_svg]:size-3.5"><Sparkles /></span>
        <h3 id="lab-templates" className="m-0 text-sm font-semibold">{t("editor.labTemplates.title")}</h3>
        <span className="text-xs text-fg-subtle">{t("editor.labTemplates.note", { count: TEMPLATES.length })}</span>
        <span className="flex-1" />
        <div role="radiogroup" aria-label={t("editor.labTemplates.filter")} className="flex items-center gap-1 rounded-ctl bg-canvas p-0.5 ring-1 ring-inset ring-line">
          {filters.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={cn("h-7 rounded-sm px-2.5 text-xs font-semibold outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-brand/40", kind === k ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}>
              {t(`editor.labTemplates.kind.${k}`)}
            </button>
          ))}
        </div>
      </div>
      <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
        {shown.map((x) => {
          const k = KIND[x.kind];
          return (
            <li key={x.id} className="group flex flex-col gap-2 rounded-md border border-line bg-surface p-3 transition-[border-color,box-shadow] duration-fast hover:border-line-strong hover:shadow-sm">
              <div className="flex items-start gap-2.5">
                <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-ctl [&_svg]:size-4", k.tint)}><k.icon /></span>
                <span className="min-w-0 flex-1">
                  <b className="block text-sm font-semibold leading-snug">{x.title}</b>
                  <span className="block text-xs text-fg-subtle">{t(`editor.labTemplates.kind.${x.kind}`)} · {x.stack}</span>
                </span>
              </div>
              <p className="m-0 flex-1 text-xs leading-snug text-fg-muted">{x.summary}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-fg-subtle">
                <span className="inline-flex items-center gap-1 whitespace-nowrap"><ListChecks aria-hidden className="size-3.5" />{t(x.kind === "ENVIRONMENT" ? "editor.labTemplates.tasks" : "editor.labTemplates.tests", { count: x.count })}</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap"><Clock aria-hidden className="size-3.5" />{t("editor.labTemplates.minutes", { count: x.minutes })}</span>
                <span className="flex-1" />
                <button type="button" disabled={disabled || use.isPending} onClick={() => use.mutate(x)} className={btn("soft", "sm")}>{use.isPending && use.variables?.id === x.id ? <Loader aria-hidden className="size-3.5 animate-spin" /> : null}{t("editor.labTemplates.use")}</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
