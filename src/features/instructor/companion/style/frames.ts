import { useTranslation } from "react-i18next";
import type { TemplateStyleRef } from "@/shared/api/endpoints/lesson-style-api";
import type { Scene } from "../../lesson-ai/model";
import type { LessonStyle } from "../../lesson-ai/style/spec";

/** A style a card shows: a spec to draw, or the owner's PowerPoint template, which has no spec until learning copies it. */
export type ShownStyle = LessonStyle | TemplateStyleRef;
export const isSpec = (style: ShownStyle): style is LessonStyle => "palette" in style;

const sample = (id: string, rest: Pick<Scene, "kind" | "heading" | "lines">): Scene => ({ id, code: null, columns: null, narration: "", seconds: 20, sources: [], origin: "ai", ...rest });

/** A scene's position in the draft; 1 for a sample page, which comes after the title. */
function indexIn(scenes: Scene[] | undefined, scene: Scene) {
  const at = scenes?.indexOf(scene) ?? -1;
  return at < 0 ? 1 : at;
}

/** A layout change is a different set on the style, not a different look: the card then shows the page the layouts shape most. */
export const layoutsChanged = (before: LessonStyle, after: LessonStyle) => JSON.stringify(before.layoutSet ?? null) !== JSON.stringify(after.layoutSet ?? null);

/** The lesson's own scenes when it has a draft, else a short sample, so the frames always show a title and a content page. */
export function useFrameScenes(scenes: Scene[] | undefined) {
  const { t } = useTranslation("assistant");
  const title = scenes?.find((scene) => scene.kind === "title")
    ?? sample("sample-title", { kind: "title", heading: t("lessonStyle.sample.lesson"), lines: [t("lessonStyle.sample.subtitle")] });
  const content = scenes?.find((scene) => scene.kind === "bullets") ?? scenes?.find((scene) => scene.kind !== "title")
    ?? sample("sample-content", { kind: "bullets", heading: t("lessonStyle.sample.heading"), lines: [t("lessonStyle.sample.line1"), t("lessonStyle.sample.line2"), t("lessonStyle.sample.line3")] });
  // a layout change shows the draft's first content scene of any kind; a look change prefers a bullets page
  const firstContent = scenes?.find((scene) => scene.kind !== "title") ?? content;
  // the page parts picker shows the code block on a code page
  const code = scenes?.find((scene) => scene.kind === "code")
    ?? { ...sample("sample-code", { kind: "code", heading: t("lessonStyle.sample.codeHeading"), lines: [t("lessonStyle.sample.codeNotice")] }), code: "SELECT id, total\nFROM orders\nWHERE status = 'paid';" };
  return { title, titleIndex: indexIn(scenes, title), content, firstContent, code, contentIndex: indexIn(scenes, content), firstContentIndex: indexIn(scenes, firstContent), total: scenes?.length || 6 };
}

