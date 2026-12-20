import { useState } from "react";
import { ChevronDown, Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChangeCard, CardAction, PermissionCard, PlanCard, QuestionCard, ResultCard, TodoCard, type TurnCard, type TurnView } from "@/features/assistant";
import { toApiError } from "@/shared/api/errors";
import { serverTime } from "@/shared/lib/server-date";
import type { AssistantCardReply, AssistantDraftChange, AssistantOutline, AssistantPermission, AssistantQuestion, AssistantTodo } from "@/shared/types";
import { useCompanionCourse } from "./use-course";
import { StudioDialog } from "../ui/StudioDialog";
import { clock, DEFAULT_VOICE, knownVoice, planOf, videoBuildView } from "../lesson-ai/model";
import { KIND_ICON } from "../lesson-ai/parts";
import { SceneView } from "../lesson-ai/SceneView";
import { VoiceDialog } from "../lesson-ai/VoiceDialog";
import { VoicePicker } from "../lesson-ai/VoicePicker";
import { useAiBuilds, useBuildActions, useLessonDraft } from "../lesson-ai/queries";
import { useInstructorVoice } from "../lesson-ai/voice-queries";
import { ArtifactCard } from "./ArtifactPanel";
import { useCourseStyle } from "./style/queries";
import { StyleChanged, StyleOptions } from "./style/StyleCards";
import { hhmm } from "./time";
import { useRestoreDraft } from "./restore";
import { useCompanion } from "./store";
import { useAttachBuild } from "./use-build";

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
    case "outline": return <Outline data={card.data} later={later} busy={turn.phase === "streaming"} onAnswer={onAnswer} />;
    case "todo": return <Todo data={card.data} onStop={onStop} />;
    case "artifact": return <><Writing courseId={courseId} lessonId={card.data.lessonId} /><ArtifactCard courseId={courseId} data={card.data} /></>;
    case "draft_change": return <Change courseId={courseId} data={card.data} all={all} />;
    case "permission": return <BuildFlow courseId={courseId} permission={card.data} since={turn.createdAt} />;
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

function Outline({ data, later, busy, onAnswer }: { data: AssistantOutline; later: TurnView[]; busy: boolean; onAnswer: (text: string, card?: AssistantCardReply) => void }) {
  const { t, i18n } = useTranslation("studio");
  const ask = useCompanion((s) => s.ask);
  const approve = t("companion.approveMessage");
  const next = later[0];
  const approved = next && (next.answered?.outlines.includes(data.id) || next.message === approve);
  const seconds = data.items.reduce((sum, item) => sum + item.seconds, 0);
  return (
    <PlanCard
      title={data.title}
      meta={t("companion.outlineMeta", { scenes: data.items.length, length: clock(seconds) })}
      groups={[{ items: data.items.map((item) => ({ icon: KIND_ICON[item.kind] ?? KIND_ICON.bullets, title: item.title, meta: clock(item.seconds) })) }]}
      approvedAt={approved ? hhmm(next.createdAt, i18n.language) : undefined}
      busy={busy}
      onApprove={() => onAnswer(approve, { approve: data.id })}
      onRevise={() => ask(t("companion.reviseQuote", { title: data.title }))}
    />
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
      items={draft.planned.map((scene, index) => ({ label: scene.heading, state: !scene.pending ? "done" : index === next ? "doing" : "todo", note: clock(scene.seconds) }))}
    />
  );
}

function Todo({ data, onStop }: { data: AssistantTodo; onStop?: () => void }) {
  return <TodoCard title={data.title} percent={data.percent} items={data.items} onStop={onStop} />;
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

/** "Giọng đọc" in the permission card: its name, and a dialog with the presets and the instructor's own voice. */
function VoiceFact({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const own = useInstructorVoice(open);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-6 items-center gap-1 rounded-sm font-semibold text-fg hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5">
        {t(`lessonAi.voice.names.${value}`)}<ChevronDown aria-hidden />
      </button>
      {open ? (
        <StudioDialog title={t("lessonAi.voice.label")} closeLabel={t("lessonAi.voice.close")} onClose={() => setOpen(false)} className="w-135" initialFocus="[role=radio]">
          <div className="p-5">
            <VoicePicker value={value} onChange={(id) => { onChange(id); setOpen(false); }} own={own.data ?? null} loading={own.isPending} onManage={() => setRecording(true)} />
          </div>
          {recording && own.data ? <VoiceDialog voice={own.data} onUse={() => { onChange("own"); setRecording(false); setOpen(false); }} onClose={() => setRecording(false)} /> : null}
        </StudioDialog>
      ) : null}
    </>
  );
}

/**
 * CozX asking leave to build the video, and what follows: only this card's button starts the build (BR-AIC-28), then a todo
 * card follows it, and a result card closes it. Nothing is read from the card but the draft and the minutes it names.
 */
export function BuildFlow({ courseId, permission, since, local }: { courseId: string; permission: Pick<AssistantPermission, "draftId" | "lessonId" | "seconds" | "voice">; since?: string; local?: boolean }) {
  const { t, i18n } = useTranslation("studio");
  const { openLesson, row } = useCompanionCourse(courseId);
  const builds = useAiBuilds(courseId, permission.lessonId);
  const actions = useBuildActions(courseId, permission.lessonId);
  const draft = useLessonDraft(courseId, permission.lessonId).data;
  const courseStyle = useCourseStyle(courseId).data;
  const { attach, state: attaching } = useAttachBuild(courseId, permission.lessonId);
  const [voice, setVoice] = useState(() => (knownVoice(permission.voice) ? permission.voice : DEFAULT_VOICE));
  const [started, setStarted] = useState<string | null>(null);
  const [folded, setFolded] = useState(false);
  const [failure, setFailure] = useState<"busy" | "minutes" | "failed" | null>(null);
  const plan = planOf(builds.data?.allowance);
  const need = Math.ceil(permission.seconds / 60);
  const limit = limitOf(plan, permission.seconds);
  const from = since ? serverTime(since) - 2000 : 0;
  const build = builds.data?.builds.find((b) => b.kind === "VIDEO" && b.draftId === permission.draftId && serverTime(b.createdAt) >= from);
  const view = videoBuildView(build ? [build] : [], draft ?? undefined);
  const allowedAt = build ? hhmm(build.createdAt, i18n.language) : started;
  const scenes = draft?.scenes.length ?? 0;
  const first = draft?.scenes[0];

  const allow = async () => {
    setFailure(null);
    try {
      await actions.start.mutateAsync({ kind: "VIDEO", draftId: permission.draftId, voice });
      setStarted(hhmm(new Date().toISOString(), i18n.language));
      if (local) useCompanion.getState().clearPermit();
    } catch (error) {
      const status = toApiError(error)?.status;
      setFailure(status === 409 ? "busy" : status === 429 ? "minutes" : "failed");
    }
  };
  const later = () => {
    if (local) useCompanion.getState().clearPermit();
    else setFolded(true);
  };
  const note = failure ? <span role="alert" className="font-semibold text-bad-strong">{t(`companion.permit.${failure}`)}</span>
    : limit ? <span role="alert" className="font-semibold text-warn-strong">{t(`companion.permit.limit.${limit}`, { left: plan.minutesLeft, need, cap: plan.maxVideoMinutes })}</span>
    : row?.lifecycle === "LIVE" ? t("companion.permitNoteLive") : t("companion.permitNote");

  if (folded && !allowedAt) return <p className="m-0 rounded-xl bg-canvas px-3.5 py-2.5 text-sm text-fg-muted">{t("companion.permitLater")}</p>;
  const length = clock(build?.durationSeconds ?? build?.estimatedSeconds ?? permission.seconds);
  const minutes = build?.chargedMinutes ?? build?.heldMinutes ?? need;
  const percent = build?.percent ?? 0;
  return (
    <>
      <PermissionCard
        title={t("companion.permitTitle")}
        facts={[
          { label: t("companion.factLength"), value: clock(permission.seconds) },
          { label: t("companion.factVoice"), value: allowedAt ? t(`lessonAi.voice.names.${voice}`) : <VoiceFact value={voice} onChange={setVoice} /> },
          { label: t("companion.factHold"), value: plan.known ? t("companion.factHoldValue", { hold: need, left: plan.minutesLeft }) : t("companion.factHoldShort", { hold: need }) },
          { label: t("companion.factAttach"), value: t("companion.factAttachValue") },
        ]}
        note={note}
        allowLabel={t("companion.permitAllow", { minutes: need })}
        allowedAt={allowedAt || undefined}
        allowDisabled={Boolean(limit) || actions.start.isPending}
        onAllow={() => void allow()}
        onLater={later}
      />
      {view?.state === "running" ? (
        <TodoCard
          title={t("companion.building")}
          percent={percent}
          items={[
            { label: t("companion.buildVoice", { voice: t(`lessonAi.voice.names.${voice}`) }), state: percent >= 40 ? "done" : "doing" },
            { label: t("companion.buildFrames", { count: scenes }), state: percent >= 80 ? "done" : percent >= 40 ? "doing" : "todo" },
            { label: t("companion.buildSubs"), state: percent >= 80 ? "doing" : "todo" },
          ]}
          onStop={() => build && actions.cancel.mutate(build.id)}
        />
      ) : null}
      {view?.state === "failed" ? (
        <TodoCard title={t("companion.buildFailed")} percent={percent} items={[{ label: t("lessonAi.buildFailedText", { minutes: build?.heldMinutes ?? need }), state: "failed" }]} />
      ) : null}
      {build?.status === "READY" || build?.status === "ATTACHED" ? (
        <ResultCard
          title={build.status === "ATTACHED" ? t("companion.resultTitle") : view?.state === "stale" ? t("lessonAi.buildStale") : t("companion.resultReady")}
          meta={t("companion.resultMeta", { length, minutes })}
          preview={first ? <SceneView scene={first} style={courseStyle?.style} lessonSet={draft?.layoutSet} assets={courseStyle?.assets} still /> : undefined}
          actions={
            build.status === "ATTACHED" ? (
              <CardAction variant="ghost" icon={Video} onClick={() => openLesson(permission.lessonId)}>{t("companion.resultOpen")}</CardAction>
            ) : (
              <>
                <CardAction variant="primary" icon={Video} disabled={attaching === "running"} onClick={() => void attach(build)}>{t("lessonAi.attach")}</CardAction>
                {attaching === "failed" ? <span role="alert" className="text-xs font-bold text-bad-strong">{t("lessonAi.attachFailed")}</span> : null}
              </>
            )
          }
        />
      ) : null}
    </>
  );
}
