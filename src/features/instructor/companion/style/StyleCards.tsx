import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleChangedCard, StyleOptionsCard } from "@/features/assistant";
import { toApiError } from "@/shared/api/errors";
import type { SaveLessonStyle } from "@/shared/api/endpoints/lesson-style-api";
import type { AssistantStyleChanged, AssistantStyleOptions } from "@/shared/types";
import type { DraftPatch } from "@/shared/api/endpoints/lesson-draft-api";
import type { LayoutSet, LayoutVariant, LessonStyle } from "../../lesson-ai/style/spec";
import { useCompanionCourse } from "../use-course";
import { useDraftById, useLessonDraft, usePatchDraftLayout } from "../../lesson-ai/queries";
import { isSpec, layoutsChanged, useFrameScenes, type ShownStyle } from "./frames";
import { StyleFrame, StyleFramePair } from "./StyleFrames";
import { canChangeStyle, useCourseStyle, useSaveCourseStyle } from "./queries";
import { isUndone } from "../same";

/** The lesson being edited: its draft's scenes when CozX holds one, and its title for the page frame. */
function useEditedLesson(courseId: string) {
  const { selection, lessons, row } = useCompanionCourse(courseId);
  const lessonId = selection?.kind === "lesson" ? selection.lessonId : undefined;
  const draft = useLessonDraft(courseId, lessonId ?? "", Boolean(lessonId)).data;
  const scenes = draft && draft.scenes.length ? draft.scenes : undefined;
  return { scenes: useFrameScenes(scenes), lessonTitle: lessons.find((lesson) => lesson.id === lessonId)?.title ?? row?.title ?? "" };
}

const bodyOf = (style: ShownStyle): SaveLessonStyle => (isSpec(style) ? { source: "COZX", spec: style } : { source: "TEMPLATE", templateId: style.templateId });

/** Why a save did not go through, in words: the role is checked on the server too. */
function useFailure() {
  const { t } = useTranslation("assistant");
  const [failure, setFailure] = useState<string>();
  return [failure, (error: unknown) => setFailure(t(toApiError(error)?.status === 403 ? "lessonStyle.forbidden" : "lessonStyle.saveFailed")), () => setFailure(undefined)] as const;
}

/**
 * CozX offering three looks (UC-AIS-03). Choosing saves the course style, folds the card and answers CozX in chat, as a question
 * card does; skipping saves the default. An editor sees the options and why the buttons are off.
 */
export function StyleOptions({ courseId, data, later, busy, onAnswer }: { courseId: string; data: AssistantStyleOptions; later: { message: string }[]; busy: boolean; onAnswer: (text: string) => void }) {
  const { t } = useTranslation("assistant");
  const { row } = useCompanionCourse(courseId);
  const current = useCourseStyle(courseId).data;
  const { scenes, lessonTitle } = useEditedLesson(courseId);
  const save = useSaveCourseStyle(courseId);
  const [pending, setPending] = useState<number | "skip" | null>(null);
  const [chosen, setChosen] = useState<string>();
  const [failure, fail, clear] = useFailure();
  const allowed = canChangeStyle(row?.myRole);

  const skipMessage = t("lessonStyle.options.skipMessage");
  const next = later[0]?.message;
  const replayed = next === undefined ? undefined
    : data.options.find((option) => next === t("lessonStyle.options.pickedMessage", { label: option.label }))?.label
      ?? (next === skipMessage ? t("lessonStyle.options.skipped") : next);

  const answer = async (which: number | "skip") => {
    clear();
    setPending(which);
    const option = which === "skip" ? null : data.options[which];
    try {
      await save.mutateAsync(option ? bodyOf(option.style) : { source: "DEFAULT" });
      setChosen(option ? option.label : t("lessonStyle.options.skipped"));
      onAnswer(option ? t("lessonStyle.options.pickedMessage", { label: option.label }) : skipMessage);
    } catch (error) {
      fail(error);
    } finally {
      setPending(null);
    }
  };

  return (
    <StyleOptionsCard
      title={t("lessonStyle.options.title")}
      answer={chosen ?? replayed}
      options={data.options.map((option) => ({ label: option.label, mood: option.mood, preview: <StyleFramePair style={option.style} assets={current?.assets} scenes={scenes} lessonTitle={lessonTitle} /> }))}
      locked={allowed ? undefined : t("lessonStyle.locked")}
      disabled={busy}
      pending={pending}
      failure={failure}
      onPick={(index) => void answer(index)}
      onSkip={() => void answer("skip")}
    />
  );
}

/**
 * CozX changed the look by words (UC-AIS-04), the course's layout set (UC-AIS-07), the lesson's own layout set or one scene's
 * page (BR-AIS-29): the page before and after, and "Hoàn tác", which writes the earlier state back.
 */
export function StyleChanged({ courseId, data, onAnswer }: { courseId: string; data: AssistantStyleChanged; onAnswer: (text: string) => void }) {
  if (data.kind === "lessonLayouts") return <LessonLayoutsChanged courseId={courseId} data={data} />;
  if (data.kind === "scenePage") return <ScenePageChanged courseId={courseId} data={data} />;
  return <CourseStyleChanged courseId={courseId} data={data} onAnswer={onAnswer} />;
}

/**
 * The course's look, layout set or art direction: undo saves the earlier look as a new version. A layout change shows the draft's
 * first content scene in both sets, an art-direction change its title page with the concept and a "Thử ý khác" button, which asks CozX in chat.
 */
function CourseStyleChanged({ courseId, data, onAnswer }: { courseId: string; data: Extract<AssistantStyleChanged, { before: LessonStyle }>; onAnswer: (text: string) => void }) {
  const { t } = useTranslation("assistant");
  const { row } = useCompanionCourse(courseId);
  const current = useCourseStyle(courseId).data;
  const { scenes, lessonTitle } = useEditedLesson(courseId);
  const save = useSaveCourseStyle(courseId);
  const undone = isUndone(current?.style, data.before, data.after);
  const [failure, fail, clear] = useFailure();

  const flip = async () => {
    clear();
    try {
      await save.mutateAsync({ source: "COZX", spec: undone ? data.after : data.before });
    } catch (error) {
      fail(error);
    }
  };
  const art = data.kind === "artDirection";
  const parts = data.kind === "components";
  const layouts = layoutsChanged(data.before, data.after);
  const frame = (style: LessonStyle) => art ? (
    <StyleFrame scene={scenes.title} style={style} assets={current?.assets} label={t("lessonStyle.frames.title")} index={scenes.titleIndex} total={scenes.total} lessonTitle={lessonTitle} />
  ) : (
    <StyleFrame scene={layouts ? scenes.firstContent : scenes.content} style={style} assets={current?.assets} label={t("lessonStyle.frames.content")} index={layouts ? scenes.firstContentIndex : scenes.contentIndex} total={scenes.total} lessonTitle={lessonTitle} />
  );
  return (
    <StyleChangedCard
      title={art ? t("lessonStyle.changed.artTitle") : parts ? t("lessonStyle.changed.componentsTitle") : undefined}
      undoneTitle={art ? t("lessonStyle.changed.artUndone") : parts ? t("lessonStyle.changed.componentsUndone") : undefined}
      concept={art ? data.concept : undefined}
      onRetry={art ? () => onAnswer(t("lessonStyle.changed.retryMessage")) : undefined}
      before={frame(data.before)}
      after={frame(data.after)}
      undone={undone}
      busy={save.isPending}
      locked={canChangeStyle(row?.myRole) ? undefined : t("lessonStyle.locked")}
      failure={failure}
      onUndo={() => void flip()}
    />
  );
}

/**
 * What a change to one draft shows: the draft the card names, read by its id, in the course's look. Undo writes `before` to the
 * draft at its current version (the card's `version` is the one the change made, which a later edit may have passed).
 */
function useDraftChange(courseId: string, draftId: string, data: { version: number }) {
  const { t } = useTranslation("assistant");
  const draft = useDraftById(draftId).data;
  const style = useCourseStyle(courseId).data;
  const patch = usePatchDraftLayout();
  const { lessons, row } = useCompanionCourse(courseId);
  const [failed, setFailed] = useState(false);
  const flip = async (to: Omit<DraftPatch, "version">) => {
    if (!draft) return;
    setFailed(false);
    try {
      await patch.mutateAsync({ draft: { ...draft, version: Math.max(draft.version, data.version) }, patch: to });
    } catch {
      setFailed(true);
    }
  };
  const lessonTitle = lessons.find((lesson) => lesson.id === draft?.lessonId)?.title ?? row?.title ?? "";
  return { t, draft, style, patch, flip, lessonTitle, failure: failed ? t("lessonStyle.changed.draftFailed") : undefined };
}

/** The lesson's own layout set: the first content scene of the draft in the set before and after; null is the course's set. */
function LessonLayoutsChanged({ courseId, data }: { courseId: string; data: Extract<AssistantStyleChanged, { kind: "lessonLayouts" }> }) {
  const { t, draft, style, patch, flip, lessonTitle, failure } = useDraftChange(courseId, data.draftId, data);
  const undone = isUndone(draft?.layoutSet ?? null, data.before, data.after);
  const scenes = useFrameScenes(draft?.scenes.length ? draft.scenes : undefined);
  const frame = (lessonSet: LayoutSet | null) => style ? (
    <StyleFrame scene={scenes.firstContent} style={style.style} lessonSet={lessonSet} assets={style.assets} label={t("lessonStyle.frames.content")} index={scenes.firstContentIndex} total={scenes.total} lessonTitle={lessonTitle} />
  ) : <div className="aspect-video animate-pulse rounded-md bg-soft motion-reduce:animate-none" />;
  return (
    <StyleChangedCard
      title={t("lessonStyle.changed.lessonTitle")}
      undoneTitle={t("lessonStyle.changed.lessonUndone")}
      before={frame(data.before)}
      after={frame(data.after)}
      undone={undone}
      busy={patch.isPending || !draft}
      failure={failure}
      onUndo={() => void flip({ ops: [], layoutSet: undone ? data.after : data.before })}
    />
  );
}

/** One scene's own page: that scene drawn with the page before and after; null is the set's variant. */
function ScenePageChanged({ courseId, data }: { courseId: string; data: Extract<AssistantStyleChanged, { kind: "scenePage" }> }) {
  const { t, draft, style, patch, flip, lessonTitle, failure } = useDraftChange(courseId, data.draftId, data);
  const at = draft?.scenes.findIndex((scene) => scene.id === data.sceneId) ?? -1;
  const scene = draft && at >= 0 ? draft.scenes[at] : undefined;
  const undone = isUndone(scene?.page ?? null, data.before, data.after);
  const frame = (page: LayoutVariant | null) => style && scene ? (
    <StyleFrame scene={{ ...scene, page }} style={style.style} lessonSet={draft?.layoutSet} assets={style.assets} label={t("lessonStyle.frames.content")} index={at} total={draft?.scenes.length ?? 1} lessonTitle={lessonTitle} />
  ) : <div className="aspect-video animate-pulse rounded-md bg-soft motion-reduce:animate-none" />;
  return (
    <StyleChangedCard
      title={t("lessonStyle.changed.pageTitle")}
      undoneTitle={t("lessonStyle.changed.pageUndone")}
      before={frame(data.before)}
      after={frame(data.after)}
      undone={undone}
      busy={patch.isPending || !scene}
      failure={failure}
      onUndo={() => void flip({ ops: [{ op: "update", sceneId: data.sceneId, page: undone ? data.after : data.before }] })}
    />
  );
}
