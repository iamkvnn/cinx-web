import type { Scene } from "@/shared/api/endpoints/lesson-draft-api";
import { SceneView } from "@/features/instructor/lesson-ai/SceneView";
import { printable } from "@/features/instructor/lesson-ai/style/looks";
import { DEFAULT_STYLE, type LayoutSet, type LessonStyle } from "@/features/instructor/lesson-ai/style/spec";

/** "reading": A4 portrait, the picture over the narration. "slides": one 16:9 landscape page per scene, no narration. */
export type PrintMode = "reading" | "slides";

/** What the render worker hands the page before it loads: the draft's scenes as they are at export. */
export interface PrintLesson {
  lessonTitle: string;
  language: string;
  scenes: Scene[];
  /** defaults to "reading" */
  mode?: PrintMode;
  /** the course's style at export, image keys replaced by URLs the worker serves; absent draws the Cinx default */
  style?: LessonStyle | null;
  /** the lesson's own layout set when the worker does not fold it into `style.layoutSet` (BR-AIS-29); a scene's `page` rides on the scene */
  layoutSet?: LayoutSet | null;
}

declare global {
  interface Window {
    __CINX_LESSON__?: PrintLesson;
  }
}

export function PrintPages({ lesson }: { lesson: PrintLesson }) {
  const style = lesson.style ?? DEFAULT_STYLE;
  if (lesson.mode === "slides") {
    return (
      <main>
        {lesson.scenes.map((scene, index) => (
          <section key={scene.id} className="overflow-hidden bg-white break-after-page last:break-after-auto" style={{ width: "1280px", height: "720px" }}>
            <SceneView scene={scene} style={style} lessonSet={lesson.layoutSet} still page={{ index, total: lesson.scenes.length, lessonTitle: lesson.lessonTitle, agenda: index === 0 ? lesson.scenes.slice(1).map((s) => s.heading) : undefined }} />
          </section>
        ))}
      </main>
    );
  }
  return (
    <main>
      {lesson.scenes.map((scene, index) => (
        <section key={scene.id} className="flex flex-col overflow-hidden bg-white break-after-page last:break-after-auto" style={{ width: "210mm", height: "297mm", padding: "12mm 14mm", gap: "8mm" }}>
          <header className="flex items-baseline justify-between text-fg-subtle" style={{ fontSize: "9pt", gap: "6mm" }}>
            <span className="min-w-0 truncate font-semibold">{lesson.lessonTitle}</span>
            <span className="shrink-0 tabular-nums">{index + 1} / {lesson.scenes.length}</span>
          </header>
          <div className="overflow-hidden rounded-lg ring-1 ring-line">
            <SceneView scene={scene} style={printable(style)} lessonSet={lesson.layoutSet} still />
          </div>
          <p className="m-0 whitespace-pre-line text-fg" style={{ fontSize: "12pt", lineHeight: 1.7 }}>{scene.narration}</p>
        </section>
      ))}
    </main>
  );
}
