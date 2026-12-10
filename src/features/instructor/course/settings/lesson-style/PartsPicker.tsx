import { useState } from "react";
import { useNavigate } from "react-router";
import { ChevronDown, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LessonStyle, StyleComponents } from "@/shared/types/lesson-style";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { SceneView } from "../../../lesson-ai/SceneView";
import library from "../../../lesson-ai/composed/data/components.json";
import { partsOf } from "../../../lesson-ai/style/components";
import type { useFrameScenes } from "../../../companion/style/frames";
import { useSaveCourseStyle } from "../../../companion/style/queries";
import { btn } from "../../../ui/classes";
import { coursePath } from "../../course-context";

type Part = "frame" | "background" | "code" | "card" | "list" | "heading";
const PARTS: Part[] = ["frame", "background", "code", "card", "list", "heading"];

/** The style with one part changed: the background is the style's backdrop, the other parts live in its art direction. */
function withPart(style: LessonStyle, part: Part, id: string): LessonStyle {
  if (part === "background") return { ...style, backdrop: id as LessonStyle["backdrop"] };
  const art = style.artDirection!;
  return { ...style, artDirection: { ...art, components: { ...(art.components ?? {}), [part]: id } as StyleComponents } };
}

const currentOf = (style: LessonStyle, part: Part) => (part === "background" ? style.backdrop : partsOf(style)[part]);

/**
 * "Kiểu từng phần" (UC-AIS-11 `1b`, BR-AIS-41): one row per page part with its current style; opening a row shows every style
 * of the library drawn on the course's own pages. Picking one saves a new version, with undo on the toast. An EDITOR only reads.
 */
export function PartsPicker({ courseId, style, assets, scenes, lessonTitle, may }: {
  courseId: string;
  style: LessonStyle;
  assets?: Record<string, string>;
  scenes: ReturnType<typeof useFrameScenes>;
  lessonTitle: string;
  may: boolean;
}) {
  const { t } = useTranslation("assistant");
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.addToast);
  const save = useSaveCourseStyle(courseId);
  const [open, setOpen] = useState<Part | null>(null);

  if (!style.artDirection) {
    return (
      <div className="grid max-w-xl gap-2">
        <h3 className="m-0 text-sm font-semibold text-fg">{t("lessonStyle.parts.title")}</h3>
        <p className="m-0 text-sm leading-relaxed text-fg-muted">{t("lessonStyle.parts.needIdea")}</p>
        {may ? (
          <div>
            <button type="button" onClick={() => navigate(coursePath(courseId, "edit"), { state: { ask: t("lessonStyle.parts.askIdea") } })} className={btn("ghost", "sm")}>
              <Sparkles aria-hidden />{t("lessonStyle.parts.ask")}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  const pick = (part: Part, id: string) => {
    if (id === currentOf(style, part) || save.isPending) return;
    const before = style;
    save.mutate({ source: "COZX", spec: withPart(style, part, id) }, {
      onSuccess: () => addToast(t("lessonStyle.parts.saved", { part: t(`lessonStyle.parts.names.${part}`) }), "success", undefined, undefined, {
        label: t("lessonStyle.parts.undo"),
        onClick: () => save.mutate({ source: "COZX", spec: before }, { onSuccess: () => addToast(t("lessonStyle.parts.undone"), "success"), onError: () => addToast(t("lessonStyle.saveFailed"), "error") }),
      }),
      onError: () => addToast(t("lessonStyle.saveFailed"), "error"),
    });
  };
  const sceneFor = (part: Part) => (part === "code" ? scenes.code : part === "background" ? scenes.title : scenes.content);

  return (
    <div className="grid max-w-xl gap-2">
      <h3 className="m-0 text-sm font-semibold text-fg">{t("lessonStyle.parts.title")}</h3>
      <ul className="m-0 flex list-none flex-col overflow-hidden rounded-lg bg-canvas p-0 divide-inset-3 [--divide-end:0.75rem]">
        {PARTS.map((part) => {
          const current = currentOf(style, part);
          const expanded = open === part;
          const styles = library[part].styles;
          return (
            <li key={part}>
              <button
                type="button"
                aria-expanded={may ? expanded : undefined}
                disabled={!may}
                onClick={() => setOpen(expanded ? null : part)}
                className="flex min-h-10 w-full items-center gap-2 px-3 text-left text-sm text-fg enabled:hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 disabled:cursor-default [&_svg]:size-3.5 [&_svg]:text-fg-subtle"
              >
                <span className="min-w-0 flex-1 truncate">{t(`lessonStyle.parts.names.${part}`)}</span>
                <span className="text-fg-muted">{t(`lessonStyle.parts.styles.${part}.${current}`)}</span>
                {may ? <ChevronDown aria-hidden className={cn("transition-transform duration-150 motion-reduce:transition-none", expanded && "rotate-180")} /> : null}
              </button>
              {expanded ? (
                <div role="radiogroup" aria-label={t(`lessonStyle.parts.names.${part}`)} className="grid grid-cols-2 gap-2.5 px-3 pt-1 pb-3 sm:grid-cols-3">
                  {styles.map((entry) => {
                    const chosen = entry.id === current;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        role="radio"
                        aria-checked={chosen}
                        disabled={save.isPending}
                        onClick={() => pick(part, entry.id)}
                        className="grid gap-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-60"
                      >
                        <span className={cn("block overflow-hidden rounded-md ring-1", chosen ? "ring-2 ring-brand" : "ring-line")}>
                          <SceneView scene={sceneFor(part)} style={withPart(style, part, entry.id)} assets={assets} still page={{ index: 1, total: scenes.total, lessonTitle }} />
                        </span>
                        <span className={cn("truncate text-xs", chosen ? "font-semibold text-fg" : "text-fg-muted")}>{t(`lessonStyle.parts.styles.${part}.${entry.id}`)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
