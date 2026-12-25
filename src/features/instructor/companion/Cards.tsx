import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { studioKeys } from "../lib/studio-keys";
import { BuildFailure } from "./BuildFailure";
import { Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChangeCard, CardAction, PermissionCard, PlanCard, QuestionCard, ResultCard, TodoCard, type TurnCard, type TurnView } from "@/features/assistant";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { toApiError } from "@/shared/api/errors";
import type { AssistantCardReply, AssistantDraftChange, AssistantOutline, AssistantPermission, AssistantQuestion, AssistantTodo } from "@/shared/types";
import { useCompanionCourse } from "./use-course";
import { clock, DEFAULT_VOICE, knownVoice, planOf, totalSeconds, videoBuildView } from "../lesson-ai/model";
import { KIND_ICON } from "../lesson-ai/parts";
import { SceneView } from "../lesson-ai/SceneView";
import { useAiBuilds, useBuildActions, useLessonDraft } from "../lesson-ai/queries";
import { ArtifactCard } from "./ArtifactPanel";
import { useCourseStyle } from "./style/queries";
import { StyleChanged, StyleOptions } from "./style/StyleCards";
import { hhmm } from "./time";
import { useRestoreDraft } from "./restore";
import { showLessonVideo } from "./show-lesson-video";
import { useCompanion, type LocalPermit } from "./store";
import { useAttachBuild } from "./use-build";
import { settleTodo } from "./todo";
import { VoiceFact } from "../lesson-ai/VoiceFact";

interface CardsProps {
  courseId: string;
  turn: TurnView;
  /** the turns after this one: an answer, an approval or a request for changes shows there */
  later: TurnView[];
  running: boolean;
  /** every card of the thread, to find the lesson a draft belongs to */
  all: TurnView[];
  onAnswer: (text: string, card?: AssistantCardReply) => void;
  onStop: () => void;
}

/** The cards one turn drew, in the order they arrived, on the card kit. */
export function TurnCards({ courseId, turn, later, running, all, onAnswer, onStop }: CardsProps) {
  const last = turn.phase === "streaming";
  return (
    <>
      {turn.cards.map((card) => (
        <Card key={`${card.kind}:${cardId(card)}`} card={card} courseId={courseId} turn={turn} later={later} all={all} onAnswer={onAnswer} onStop={last && running ? onStop : undefined} />
      ))}
    </>
  );
}

function cardId(card: TurnCard) {
  return card.kind === "artifact" ? card.data.draftId : card.kind === "permission" ? card.data.draftId : card.kind === "draft_change" ? `${card.data.draftId}:${card.data.version}` : card.kind === "style_changed" ? (card.data.kind === "lessonLayouts" ? `lessonLayouts:${card.data.draftId}` : card.data.kind === "scenePage" ? `scenePage:${card.data.draftId}:${card.data.sceneId}` : card.data.kind === "artDirection" ? `artDirection:${card.data.concept}` : "style") : card.data.id;
}

function Card({ card, courseId, turn, later, all, onAnswer, onStop }: { card: TurnCard; courseId: string; turn: TurnView; later: TurnView[]; all: TurnView[]; onAnswer: (text: string, card?: AssistantCardReply) => void; onStop?: () => void }) {
  switch (card.kind) {
    case "question": return <Question data={card.data} later={later} busy={turn.phase === "streaming"} onAnswer={onAnswer} />;
    case "outline": return <Outline courseId={courseId} data={card.data} later={later} busy={turn.phase === "streaming"} onAnswer={onAnswer} />;
    case "todo": return <Todo data={card.data} turn={turn} onStop={onStop} />;
    case "artifact": return <><Writing courseId={courseId} lessonId={card.data.lessonId} /><ArtifactCard courseId={courseId} data={card.data} /></>;
    case "draft_change": return <Change courseId={courseId} data={card.data} all={all} />;
    case "permission": return <BuildFlow courseId={courseId} permission={card.data} chatTurnId={turn.turnId} />;
    case "style_options": return <StyleOptions courseId={courseId} data={card.data} later={later} busy={turn.phase === "streaming"} onAnswer={onAnswer} />;
    case "style_changed": return <StyleChanged courseId={courseId} data={card.data} onAnswer={onAnswer} />;
  }
}

function Question({ data, later, busy, onAnswer }: { data: AssistantQuestion; later: TurnView[]; busy: boolean; onAnswer: (text: string, card?: AssistantCardReply) => void }) {
  const { t } = useTranslation("studio");
  const answer = later[0]?.message;
  // the server's record of the picked option wins; a typed answer is matched by its text
  const recorded = later[0]?.answered?.questions[data.id];
  const known = recorded !== undefined && recorded < data.options.length ? recorded : answer ? data.options.findIndex((option) => option.label === answer) : -1;
  // a typed answer folds the card too, as one more option
  const options = answer && known < 0 ? [...data.options, { label: answer }] : data.options;
  return (
    <QuestionCard
      step={data.step ? t("companion.qStep", { n: data.step.n, total: data.step.total }) : undefined}
      question={data.question}
      options={options}
      picked={answer ? (known < 0 ? options.length - 1 : known) : undefined}
      onPick={busy ? undefined : (index) => onAnswer(data.options[index].label, { answer: { questionId: data.id, option: index } })}
    />
  );
}

function Outline({ courseId, data, later, busy, onAnswer }: { courseId: string; data: AssistantOutline; later: TurnView[]; busy: boolean; onAnswer: (text: string, card?: AssistantCardReply) => void }) {
  const { t, i18n } = useTranslation("studio");
  const ask = useCompanion((s) => s.ask);
  const { openLesson, lessons } = useCompanionCourse(courseId);
  // a reading has no running time
  const timed = lessons.find((lesson) => lesson.id === data.lessonId)?.type !== "ARTICLE";
  const approve = t("companion.approveMessage");
  const next = later[0];
  const approved = next && (next.answered?.outlines.includes(data.id) || next.message === approve);
  const seconds = totalSeconds(data.items);
  return (
    <div className="flex flex-col gap-2">
      <small className="text-xs leading-5 text-fg-muted">{t(data.materialsOnly ? "companion.outlineStrict" : "companion.outlineAI")}</small>
      <PlanCard
        title={data.title}
        meta={t("companion.outlineMeta", { scenes: data.items.length, length: clock(seconds), context: timed ? undefined : "article" })}
        groups={[{ items: data.items.map((item) => ({ icon: KIND_ICON[item.kind] ?? KIND_ICON.bullets, title: item.title, meta: timed ? t("companion.sceneSeconds", { seconds: item.seconds }) : undefined })) }]}
        approvedAt={approved ? hhmm(next.createdAt, i18n.language) : undefined}
        busy={busy}
        onApprove={() => {
          onAnswer(approve, { approve: data.id });
          if (data.lessonId) openLesson(data.lessonId);
        }}
        onRevise={() => ask(t("companion.reviseQuote", { title: data.title }))}
      />
    </div>
  );
}

/** The first draft being written in the background: its outline as a checklist, read from the draft itself (the job sends no events). */
function Writing({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const { t } = useTranslation("studio");
  const draft = useLessonDraft(courseId, lessonId).data;
  if (draft?.status !== "DRAFTING" || !draft.planned) return null;
  const next = draft.planned.findIndex((scene) => scene.pending);
  return (
    <TodoCard
      title={t("companion.writingTitle")}
      items={draft.planned.map((scene, index) => ({ label: scene.heading, state: !scene.pending ? "done" : index === next ? "doing" : "todo", note: draft.lessonType === "ARTICLE" ? undefined : t("companion.sceneSeconds", { seconds: scene.seconds }) }))}
    />
  );
}

function Todo({ data, turn, onStop }: { data: AssistantTodo; turn: TurnView; onStop?: () => void }) {
  const shown = settleTodo(data, turn);
  return <TodoCard title={shown.title} percent={shown.percent} items={shown.items} onStop={onStop} />;
}

function Change({ courseId, data, all }: { courseId: string; data: AssistantDraftChange; all: TurnView[] }) {
  const { t } = useTranslation("studio");
  const { openLesson } = useCompanionCourse(courseId);
  const restore = useRestoreDraft();
  const [undone, setUndone] = useState(false);
  const [busy, setBusy] = useState(false);
  const first = data.scenes[0];
  const lessonId = all.flatMap((turn) => turn.cards).find((card): card is Extract<TurnCard, { kind: "artifact" }> => card.kind === "artifact" && card.data.draftId === data.draftId)?.data.lessonId;

  // undo writes the version before this change back as a new one; redo writes this change's version back
  const flip = async () => {
    if (busy) return;
    setBusy(true);
    if (await restore(data.draftId, undone ? data.version : data.version - 1)) setUndone(!undone);
    setBusy(false);
  };
  const open = () => {
    if (lessonId) openLesson(lessonId);
    // the scene's place is the panel's to find once the draft is read
    useCompanion.getState().set({ artTab: "preview" });
    useCompanion.getState().openDraft(first?.sceneId);
  };
  return (
    <ChangeCard
      title={data.summary}
      target={first ? (data.scenes.length > 1 ? t("companion.changeTargetMany", { heading: first.heading, count: data.scenes.length - 1 }) : first.heading) : t("companion.changeTargetNone")}
      before={first?.before}
      after={first?.after ?? data.summary}
      undone={undone}
      onOpen={open}
      onUndo={() => void flip()}
    />
  );
}

/** Whether the plan lets this build start, and why not. */
function limitOf(plan: ReturnType<typeof planOf>, seconds: number): "plan" | "short" | "cap" | null {
  if (!plan.known) return null;
  if (!plan.video) return "plan";
  if (plan.maxVideoMinutes > 0 && seconds > plan.maxVideoMinutes * 60) return "cap";
  return Math.ceil(seconds / 60) > plan.minutesLeft ? "short" : null;
}

/** Brings a card that has just arrived into view and gives it the focus; a restored one stays put. */
function useCardInView(local?: LocalPermit) {
  const card = useRef<HTMLDivElement>(null);
  const permitId = local?.id;
  const restored = local?.restored;
  useEffect(() => {
    if (!permitId || restored) return;
    const frame = requestAnimationFrame(() => {
      card.current?.focus({ preventScroll: true });
      card.current?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [permitId, restored]);
  return card;
}

/** The server attached the video while this card was open: the lesson's media is read again. */
function useRefreshOnAttach(attached: boolean, courseId: string, refresh: () => Promise<unknown>) {
  const queryClient = useQueryClient();
  const wasAttached = useRef(attached);
  useEffect(() => {
    if (!attached || wasAttached.current) return;
    wasAttached.current = true;
    void queryClient.invalidateQueries({ queryKey: studioKeys.editor(courseId) }).then(refresh);
  }, [attached, courseId, queryClient, refresh]);
}

/** Why the build did not start, why it cannot, or what allowing it does. */
function PermitNote({ failure, limit, left, need, cap, live }: {
  failure: "busy" | "minutes" | "failed" | null; limit: ReturnType<typeof limitOf>; left: number; need: number; cap: number; live: boolean;
}) {
  const { t } = useTranslation("studio");
  if (failure) return <span role="alert" className="font-semibold text-bad-strong">{t(`companion.permit.${failure}`)}</span>;
  if (limit) return <span role="alert" className="font-semibold text-warn-strong">{t(`companion.permit.limit.${limit}`, { left, need, cap })}</span>;
  return t(live ? "companion.permitNoteLive" : "companion.permitNote");
}

/** The build this card started: the one it tracks, else the one of its chat turn. */
function permittedBuild(builds: NonNullable<ReturnType<typeof useAiBuilds>["data"]>["builds"] | undefined, draftId: string, tracked?: string, chatTurnId?: string) {
  return builds?.find((b) => b.kind === "VIDEO" && b.draftId === draftId &&
    (tracked ? b.id === tracked : Boolean(chatTurnId) && b.chatTurnId === chatTurnId));
}

/** Allow is off while another build runs, the card cannot start one, or the draft has moved on. */
function permitBlocked({ others, asked, allowed, started, draft, draftId }: {
  others?: { status: string }[]; asked: boolean; allowed: boolean; started: boolean;
  draft: ReturnType<typeof useLessonDraft>["data"]; draftId: string;
}) {
  if (others?.some((b) => b.status === "RUNNING" || b.status === "QUEUED")) return true;
  if (!asked || !allowed || started) return true;
  return draft?.id !== draftId || draft.status !== "OPEN";
}

function BuildRetry({ build, courseId, lessonId, draft, voice }: {
  build: ComponentProps<typeof BuildFailure>["build"]; courseId: string; lessonId: string;
  draft: ReturnType<typeof useLessonDraft>["data"]; voice: string;
}) {
  const { t } = useTranslation("studio");
  const again = () => {
    if (draft) useCompanion.getState().requestBuild({ courseId, lessonId, draftId: draft.id, seconds: draft.seconds, voice });
  };
  return (
    <>
      <BuildFailure build={build} />
      <CardAction icon={Video} disabled={!draft || draft.status !== "OPEN"} onClick={again}>{t("lessonAi.buildAgain")}</CardAction>
    </>
  );
}

type Build = NonNullable<ReturnType<typeof permittedBuild>>;

/** What follows the card: the steps while it builds, then the video, or why there is none. */
function BuildOutcome({ builds, build, view, tracked, courseId, lessonId, draft, voice, courseStyle, minutes, length, onStop, onWatch, attaching, onAttach, onDismiss }: {
  builds: ReturnType<typeof useAiBuilds>; build?: Build; view: ReturnType<typeof videoBuildView>; tracked?: string; courseId: string; lessonId: string;
  draft: ReturnType<typeof useLessonDraft>["data"]; voice: string; courseStyle: ReturnType<typeof useCourseStyle>["data"]; minutes: number; length: string;
  onStop: (id: string) => void; onWatch: () => void; attaching: ReturnType<typeof useAttachBuild>["state"]; onAttach: (build: Build) => void; onDismiss?: () => void;
}) {
  const { t } = useTranslation("studio");
  return (
    <>
      {builds.isError ? <CardAction onClick={() => void builds.refetch()}>{t("lessonAi.buildLoadError")}</CardAction> : null}
      {tracked && !build ? <span role="status">{t("lessonAi.buildSync")}</span> : null}
      {view?.state === "running" ? <BuildSteps percent={build?.percent ?? 0} voice={voice} scenes={draft?.scenes.length ?? 0}
        seconds={build?.estimatedSeconds ?? 0} held={build?.heldMinutes ?? minutes} onStop={() => build && onStop(build.id)} /> : null}
      {view?.state === "failed" ? <BuildRetry build={view.build} courseId={courseId} lessonId={lessonId} draft={draft} voice={voice} /> : null}
      {build?.status === "READY" || build?.status === "ATTACHED" ? (
        <BuildResult attached={build.status === "ATTACHED"} stale={view?.state === "stale"} meta={t("companion.resultMeta", { length, minutes })}
          preview={firstScene(draft, courseStyle)} onWatch={onWatch} attaching={attaching} onAttach={() => onAttach(build)} />
      ) : null}
      {build?.status === "CANCELLED" ? <p role="status">{t("lessonAi.buildCancelDone")}</p> : null}
      {onDismiss && build && view?.state !== "running" ? <CardAction onClick={onDismiss}>{t("lessonAi.buildDismiss")}</CardAction> : null}
    </>
  );
}

function firstScene(draft: ReturnType<typeof useLessonDraft>["data"], courseStyle: ReturnType<typeof useCourseStyle>["data"]) {
  const first = draft?.scenes[0];
  if (!first) return undefined;
  return <SceneView scene={first} style={courseStyle?.style} lessonSet={draft?.layoutSet} assets={courseStyle?.assets} still />;
}

function BuildPermit({ plan, need, length, exact, voice, onVoice, note, allowedAt, blocked, onAllow, onLater }: {
  plan: ReturnType<typeof planOf>; need: number; length: string; exact: boolean; voice: string; onVoice: (voice: string) => void;
  note: ReactNode; allowedAt?: string; blocked?: boolean; onAllow: () => void; onLater: () => void;
}) {
  const { t } = useTranslation("studio");
  const hold = plan.known ? t("companion.factHoldValue", { hold: need, left: plan.minutesLeft }) : t("companion.factHoldShort", { hold: need });
  return (
    <PermissionCard
      title={t("companion.permitTitle")}
      facts={[
        { label: t(exact ? "companion.factLength" : "lessonAi.estimated"), value: length },
        { label: t("companion.factVoice"), value: allowedAt ? t(`lessonAi.voice.names.${voice}`) : <VoiceFact value={voice} onChange={onVoice} /> },
        { label: t("companion.factHold"), value: hold },
        { label: t("companion.factAttach"), value: t("companion.factAttachValue") },
      ]}
      note={note}
      allowLabel={t("companion.permitAllow", { minutes: need })}
      allowedAt={allowedAt || undefined}
      allowDisabled={blocked}
      onAllow={onAllow}
      onLater={onLater}
    />
  );
}

// the worker reports this share for the voice; frames, and so charged minutes, start after it
const SPEECH_PERCENT = 10;

/** The minutes stopping now would cost, estimated from the build's progress: only rendered frames are charged. */
function chargeOnStop(percent: number, seconds: number, held: number) {
  if (percent <= SPEECH_PERCENT) return 0;
  const rendered = (seconds * (percent - SPEECH_PERCENT)) / (99 - SPEECH_PERCENT);
  return Math.min(held, Math.max(1, Math.ceil(rendered / 60)));
}

function BuildSteps({ percent, voice, scenes, seconds, held, onStop }: { percent: number; voice: string; scenes: number; seconds: number; held: number; onStop: () => void }) {
  const { t } = useTranslation("studio");
  const confirm = useConfirmStore((s) => s.confirm);
  const stop = async () => {
    const minutes = chargeOnStop(percent, seconds, held);
    const ok = await confirm({
      title: t("lessonAi.cancelBuild"), message: minutes ? t("lessonAi.cancelCharge", { minutes }) : t("lessonAi.cancelFree"),
      confirmText: t("lessonAi.cancelBuild"), cancelText: t("lessonAi.cancelKeep"), type: "warning",
    });
    if (ok) onStop();
  };
  const after = (done: number, from: number) => (percent >= done ? "done" : percent >= from ? "doing" : "todo");
  return (
    <TodoCard
      title={t("companion.building")}
      percent={percent}
      items={[
        { label: t("companion.buildVoice", { voice: t(`lessonAi.voice.names.${voice}`) }), state: percent >= 40 ? "done" : "doing" },
        { label: t("companion.buildFrames", { count: scenes }), state: after(80, 40) },
        { label: t("companion.buildSubs"), state: percent >= 80 ? "doing" : "todo" },
      ]}
      onStop={() => void stop()}
    />
  );
}

function BuildResult({ attached, stale, meta, preview, onWatch, attaching, onAttach }: {
  attached: boolean; stale: boolean; meta: string; preview?: ReactNode; onWatch: () => void;
  attaching: ReturnType<typeof useAttachBuild>["state"]; onAttach: () => void;
}) {
  const { t } = useTranslation("studio");
  const title = attached ? "companion.resultTitle" : stale ? "lessonAi.buildStale" : "companion.resultReady";
  return (
    <ResultCard
      title={t(title)}
      meta={meta}
      preview={attached && preview ? (
        <button type="button" onClick={onWatch} aria-label={t("companion.resultOpen")} className="block w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60">
          {preview}
        </button>
      ) : preview}
      actions={attached ? (
        <CardAction variant="ghost" icon={Video} onClick={onWatch}>{t("companion.resultOpen")}</CardAction>
      ) : (
        <>
          <CardAction variant="primary" icon={Video} disabled={attaching === "running"} onClick={onAttach}>{t("lessonAi.attach")}</CardAction>
          {attaching === "failed" ? <span role="alert" className="text-xs font-bold text-bad-strong">{t("lessonAi.attachFailed")}</span> : null}
        </>
      )}
    />
  );
}

/**
 * CozX asking leave to build the video, and what follows: only this card's button starts the build (BR-AIC-28), then a todo
 * card follows it, and a result card closes it. Nothing is read from the card but the draft and the minutes it names.
 */
export function BuildFlow({ courseId, permission, chatTurnId, local }: { courseId: string; permission: Pick<AssistantPermission, "draftId" | "lessonId" | "seconds" | "voice">; chatTurnId?: string; local?: LocalPermit }) {
  const { t, i18n } = useTranslation("studio");
  const { openLesson, row, refreshCurriculum, refreshReadiness } = useCompanionCourse(courseId);
  const actions = useBuildActions(courseId, permission.lessonId);
  const tracked = local?.buildId ?? actions.start.data?.id;
  const builds = useAiBuilds(courseId, permission.lessonId, true, tracked);
  const draft = useLessonDraft(courseId, permission.lessonId).data;
  const courseStyle = useCourseStyle(courseId).data;
  const { attach, state: attaching } = useAttachBuild(courseId, permission.lessonId);
  const [selectedVoice, setVoice] = useState(() => (knownVoice(permission.voice) ? permission.voice : DEFAULT_VOICE));
  const card = useCardInView(local);
  const [folded, setFolded] = useState(false);
  const [failure, setFailure] = useState<"busy" | "minutes" | "failed" | null>(null);
  const plan = planOf(builds.data?.allowance);
  const build = permittedBuild(builds.data?.builds, permission.draftId, tracked, chatTurnId) ?? actions.start.data;
  const exportedVoice = build?.voice;
  const seconds = build?.estimatedSeconds ?? (draft?.id === permission.draftId ? draft.seconds : permission.seconds);
  const need = build?.heldMinutes ?? Math.ceil(seconds / 60);
  const limit = limitOf(plan, seconds);
  const voice = knownVoice(exportedVoice) ? exportedVoice : selectedVoice;
  const view = videoBuildView(build ? [build] : [], draft ?? undefined);
  const allowedAt = build ? hhmm(build.createdAt, i18n.language) : undefined;

  const watch = () => {
    useCompanion.getState().set({ art: "closed" });
    openLesson(permission.lessonId);
    showLessonVideo(permission.lessonId);
  };

  useRefreshOnAttach(build?.status === "ATTACHED", courseId, () => refreshCurriculum().then(refreshReadiness));

  const allow = async () => {
    setFailure(null);
    try {
      const accepted = await actions.start.mutateAsync({ kind: "VIDEO", draftId: permission.draftId, voice, chatTurnId, attachWhenReady: true });
      if (accepted && local) useCompanion.getState().trackBuild(local.id, accepted.id);
    } catch (error) {
      const status = toApiError(error)?.status;
      setFailure(status === 409 ? "busy" : status === 429 ? "minutes" : "failed");
    }
  };
  const later = () => {
    if (local) useCompanion.getState().clearPermit();
    else setFolded(true);
  };
  const note = build ? null : <PermitNote failure={failure} limit={limit} left={plan.minutesLeft} need={need} cap={plan.known ? plan.maxVideoMinutes : 0} live={row?.lifecycle === "LIVE"} />;

  if (folded && !allowedAt) return <p className="m-0 rounded-xl bg-canvas px-3.5 py-2.5 text-sm text-fg-muted">{t("companion.permitLater")}</p>;
  const blocked = permitBlocked({
    others: builds.data?.builds, asked: Boolean(local) || Boolean(chatTurnId), allowed: plan.known && !limit && !builds.isError,
    started: actions.start.isPending || Boolean(tracked), draft, draftId: permission.draftId,
  });
  return (
    <div ref={card} tabIndex={local ? -1 : undefined} className="flex flex-col gap-3 rounded-xl outline-none focus:ring-2 focus:ring-brand/60">
      <BuildPermit
        plan={plan} need={need} length={clock(build?.durationSeconds ?? seconds)} exact={build?.durationSeconds != null}
        voice={voice} onVoice={setVoice} note={note} allowedAt={allowedAt}
        blocked={blocked}
        onAllow={() => void allow()} onLater={later}
      />
      <BuildOutcome builds={builds} build={build} view={view} tracked={tracked} courseId={courseId} lessonId={permission.lessonId} draft={draft} voice={voice}
        courseStyle={courseStyle} minutes={build?.chargedMinutes ?? build?.heldMinutes ?? need} length={clock(build?.durationSeconds ?? seconds)}
        onStop={(id) => actions.cancel.mutate(id)} onWatch={watch} attaching={attaching} onAttach={(made) => void attach(made)} onDismiss={local ? later : undefined} />
    </div>
  );
}
