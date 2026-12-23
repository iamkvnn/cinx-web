import { ArrowRight, LoaderCircle, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { btn } from "../ui/classes";
import type { Scene } from "../lesson-ai/model";
import { OverflowMark } from "../lesson-ai/OverflowMark";
import { KIND_ICON, Provenance } from "../lesson-ai/parts";
import { SceneView } from "../lesson-ai/SceneView";
import type { LayoutSet, LessonStyle } from "../lesson-ai/style/spec";
import type { LessonDraft } from "../lesson-ai/model";
import { useLessonAiStatus } from "./ai-status";
import { useCompanion } from "./store";
import { ReattachMark } from "./style/ReattachMark";
import { useCourseStyle } from "./style/queries";

/** A scene's words, edited in place: what is typed goes to the draft's editor, which saves it with the draft's version. */
export function Narration({ scene, readOnly, onChange, className }: { scene: Scene; readOnly: boolean; onChange: (id: string, text: string) => void; className?: string }) {
  const { t } = useTranslation("studio");
  return (
    <textarea
      aria-label={`${t("lessonAi.narration")} · ${scene.heading}`}
      value={scene.narration}
      readOnly={readOnly}
      maxLength={1500}
      spellCheck={false}
      onChange={(event) => onChange(scene.id, event.target.value)}
      className={cn("m-0 block w-full resize-none rounded-sm border-0 bg-transparent p-0 text-sm leading-relaxed text-fg shadow-none outline-none ring-0 field-sizing-content focus:ring-0 focus-visible:bg-surface/60", className)}
    />
  );
}

/** One scene as a paragraph of the script: its frame, its words, where they come from. */
function SceneBlock({ scene, style, lessonSet, assets, index, active, changed, readOnly, timed, onNarration, onSelect }: { timed: boolean; scene: Scene; style?: LessonStyle; lessonSet?: LayoutSet | null; assets?: Record<string, string>; index: number; active: boolean; changed: boolean; readOnly: boolean; onNarration: (id: string, text: string) => void; onSelect: () => void }) {
  const { t } = useTranslation("studio");
  const Icon = KIND_ICON[scene.kind];
  const [overflowing, setOverflowing] = useState(false);
  return (
    <article
      onClick={onSelect}
      className={cn(
        "group relative grid cursor-text grid-cols-[72px_minmax(0,1fr)] gap-3 rounded-lg px-3 py-3 transition-[background-color,box-shadow] duration-fast hover:bg-canvas",
        active && "bg-canvas ring-1 ring-brand/30",
        changed && "before:absolute before:inset-y-2 before:-left-1 before:w-[3px] before:rounded-full before:bg-ai",
      )}
    >
      <div className="relative self-start overflow-hidden rounded-md ring-1 ring-line">
        <SceneView scene={scene} style={style} lessonSet={lessonSet} assets={assets} still onOverflowChange={setOverflowing} />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-xs text-fg-subtle">
          <span className="font-bold tabular-nums text-fg-muted">{index + 1}</span>
          <Icon aria-hidden className="size-3.5" />
          <b className="min-w-0 flex-1 truncate font-bold text-fg">{scene.heading}</b>
          {changed ? <span className="inline-flex shrink-0 items-center gap-1 font-bold text-ai"><Sparkles aria-hidden className="size-3" />{t("companion.draft.justEdited")}</span> : null}
          <ReattachMark scene={scene} />
          {overflowing ? <OverflowMark /> : null}
          {timed ? <span className="shrink-0 tabular-nums">{t("companion.sceneSeconds", { seconds: scene.seconds })}</span> : null}
        </div>
        <Narration scene={scene} readOnly={readOnly} onChange={onNarration} className="mt-1.5" />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Provenance scene={scene} />
        </div>
      </div>
    </article>
  );
}

function SkeletonBlock() {
  return (
    <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-3 px-3 py-3">
      <div className="aspect-video animate-pulse rounded-md bg-soft motion-reduce:animate-none" />
      <div className="flex flex-col gap-2 pt-1">
        <div className="h-3 w-2/5 animate-pulse rounded bg-soft motion-reduce:animate-none" />
        <div className="h-3 w-full animate-pulse rounded bg-soft motion-reduce:animate-none" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-soft motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/** The draft as a script document, Descript's reading order: each scene's frame and words, editable in place. */
export function DraftScript({ draft, scenes, readOnly, changed, onNarration }: { draft: LessonDraft; scenes: Scene[]; readOnly: boolean; changed: Set<string>; onNarration: (id: string, text: string) => void }) {
  const { t } = useTranslation("studio");
  const picked = useCompanion((s) => s.scene);
  const set = useCompanion((s) => s.set);
  const writingNow = useCompanion((s) => s.writing);
  const writing = draft.status === "DRAFTING";
  const courseStyle = useCourseStyle(draft.courseId).data;
  const total = writing ? Math.max(writingNow?.total ?? scenes.length, scenes.length) : scenes.length;
  // the stage follows the newest scene while CozX writes
  const active = writing ? Math.max(0, scenes.length - 1) : picked;
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col">
        {scenes.map((scene, index) => (
          <SceneBlock timed={draft.lessonType !== "ARTICLE"} key={scene.id} scene={scene} style={courseStyle?.style} lessonSet={draft.layoutSet} assets={courseStyle?.assets} index={index} active={index === active} changed={changed.has(scene.id) && !writing} readOnly={readOnly} onNarration={onNarration} onSelect={() => set({ scene: index })} />
        ))}
        {writing ? (
          <>
            <p className="m-0 flex items-center gap-2 px-3 pt-2 text-xs font-semibold text-ai"><LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />{t("companion.draft.writingNext", { n: scenes.length + 1 })}</p>
            {Array.from({ length: Math.min(2, Math.max(0, total - scenes.length)) }, (_, i) => <SkeletonBlock key={i} />)}
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Above the lesson: a line that says CozX holds a draft for it (or is writing, or built the video), and opens it. */
export function DraftBanner({ lessonId }: { lessonId: string }) {
  const { t } = useTranslation("studio");
  const status = useLessonAiStatus(lessonId);
  if (!status) return null;
  const busy = status.kind === "writing" || status.kind === "building";
  const context = status.lessonType === "ARTICLE" ? "article" : undefined;
  const label =
    status.kind === "writing" ? (status.progress ? t("companion.banner.writing", { n: Math.max(1, status.progress.done), total: status.progress.total, context }) : t("companion.banner.writingShort", { context }))
    : status.kind === "building" ? t("companion.banner.building", { percent: status.percent ?? 0, context })
    : status.kind === "attached" ? t("companion.banner.attached", { context })
    : t("companion.banner.draft", { scenes: status.scenes, context });
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-ai-subtle/60 px-4 py-3 ring-1 ring-ai/20">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ai shadow-xs [&_svg]:size-4">{busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <Sparkles />}</span>
      <span className="min-w-0 flex-1 basis-48 text-sm font-semibold text-fg">{label}</span>
      <button type="button" className={btn("ghost", "sm")} onClick={() => useCompanion.getState().openDraft()}>{t(status.kind === "attached" ? "companion.attached.openScript" : "companion.banner.open")}<ArrowRight aria-hidden /></button>
    </div>
  );
}
