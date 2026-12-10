import { useTranslation } from "react-i18next";
import { SceneView, type ScenePage } from "@/features/instructor/lesson-ai/SceneView";
import type { LessonStyle } from "@/features/instructor/lesson-ai/style/spec";
import { cn } from "@/shared/lib/utils";
import { sampleScenes } from "./model";

const SHOWN = ["title", "bullets", "code"] as const;

/** Three sample pages (opening, content, code) in the kit's look, redrawn as the form changes (UC-AIS-01 step 3). */
export function KitPreview({ style, assets, className }: { style: LessonStyle; assets: Record<string, string>; className?: string }) {
  const { t } = useTranslation("studio");
  const scenes = sampleScenes(t);
  const progress = SHOWN.map((_, at) => ({ weight: 1, done: at === 0 ? 0.4 : 0 }));
  return (
    <div className={cn("grid content-start gap-3", className)} role="group" aria-label={t("brandKit.preview.heading")}>
      <h3 className="m-0 text-sm font-semibold text-fg">{t("brandKit.preview.heading")}</h3>
      {SHOWN.map((kind, index) => {
        const page: ScenePage = { index, total: SHOWN.length, lessonTitle: t("brandKit.sample.lesson"), progress };
        return (
          <figure key={kind} className="m-0 grid gap-1.5">
            <SceneView scene={scenes[kind]} style={style} assets={assets} page={page} still className="rounded-md shadow-xs ring-1 ring-line" />
            <figcaption className="text-xs font-medium text-fg-muted">{t(`brandKit.preview.kind.${kind}`)}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}
