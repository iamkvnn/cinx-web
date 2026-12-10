import { useTranslation } from "react-i18next";
import { Presentation } from "lucide-react";
import { SceneView } from "../../lesson-ai/SceneView";
import type { Scene } from "../../lesson-ai/model";
import type { LayoutSet, LessonStyle } from "../../lesson-ai/style/spec";
import { isSpec, type ShownStyle, type useFrameScenes } from "./frames";

/** One page of a lesson in a style, as a still frame with the brand, title and page number (BR-AIS-17). */
export function StyleFrame({ scene, style, lessonSet, assets, label, index, total, lessonTitle }: { scene: Scene; style: LessonStyle; lessonSet?: LayoutSet | null; assets?: Record<string, string>; label: string; index: number; total: number; lessonTitle: string }) {
  return (
    <div role="img" aria-label={label} className="overflow-hidden rounded-md ring-1 ring-line">
      <SceneView scene={scene} style={style} lessonSet={lessonSet} assets={assets} still page={{ index, total, lessonTitle }} />
    </div>
  );
}

/** The two frames of a style, title page first: what the settings section and the option cards show. */
export function StyleFramePair({ style, assets, scenes, lessonTitle }: { style: ShownStyle; assets?: Record<string, string>; scenes: ReturnType<typeof useFrameScenes>; lessonTitle: string }) {
  const { t } = useTranslation("assistant");
  // a template has no spec to draw yet: one tile says where its layouts come from
  if (!isSpec(style)) {
    return (
      <div role="img" aria-label={t("lessonStyle.frames.template")} className="col-span-full grid min-h-28 place-content-center justify-items-center gap-1.5 rounded-md bg-surface p-2 text-center ring-1 ring-line [&_svg]:size-5 [&_svg]:text-fg-subtle">
        <Presentation aria-hidden />
        <span className="text-xs leading-snug text-fg-muted">{t("lessonStyle.frames.template")}</span>
      </div>
    );
  }
  return (
    <>
      <StyleFrame scene={scenes.title} style={style} assets={assets} label={t("lessonStyle.frames.title")} index={0} total={scenes.total} lessonTitle={lessonTitle} />
      <StyleFrame scene={scenes.content} style={style} assets={assets} label={t("lessonStyle.frames.content")} index={1} total={scenes.total} lessonTitle={lessonTitle} />
    </>
  );
}
