import { memo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Brain, CalendarDays, Check, ChevronDown, CirclePlay, Loader, PencilRuler, Route, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { withoutCardUrls } from "@/shared/api/assistant-stream";
import { Markdown } from "@/shared/ui/Markdown";
import type { AgentLink, LessonSuggestion, PendingActionStatus, ProposedAction, StudyPlanChangePreview, StudyPlanSide } from "@/shared/types";
import { clock, splitCheckQuestion, TIMESTAMP, timestampSeconds } from "../lib";
import { InstructorActionCard } from "../instructor/InstructorActionCard";
import { INSTRUCTOR_ACTIONS } from "../instructor/instructor-actions";
import { applyAgentChanges } from "../agent/changes";
import { assistantKeys, usePendingAction, usePendingActionStatus } from "../queries";
import type { TurnStep, TurnView } from "../useAssistantTurn";
import type { PanelVariant } from "../agent/asks";
import { ReportAnswer } from "./ReportAnswer";
import { TimestampChip } from "./TimestampChip";

interface AssistantAnswerProps {
  turn: TurnView;
  variant: PanelVariant;
  sessionId: string | null;
  onSeek?: (seconds: number) => void;
  /** A page draws some proposals itself (the course editor's outline as a plan card); `undefined` leaves the default card. */
  renderAction?: (action: ProposedAction) => ReactNode | undefined;
}

/** The assistant's side of one turn, without a bubble: the work as one line, the answer, the check question, proposals. */
/** Memoised: while one turn streams, the earlier turns keep their props and are not rendered again. */
export const AssistantAnswer = memo(function AssistantAnswer({ turn, variant, sessionId, onSeek, renderAction }: AssistantAnswerProps) {
  const { t } = useTranslation("assistant");
  const [open, setOpen] = useState(false);
  const streaming = turn.phase === "streaming";
  const position = turn.positionMs !== undefined ? clock(turn.positionMs) : null;
  const label = (step: TurnStep | undefined, state: "run" | "done") =>
    // context "at" picks the `run_at`/`done_at` wording when the turn was asked at a video moment
    step ? t(`tools.${step.name}.${state}`, { time: position ?? "", context: position ? "at" : undefined, defaultValue: t(`tools.default.${state}`) }) : t(`tools.default.${state}`);
  const running = [...turn.steps].reverse().find((step) => step.status === "run");
  const lastDone = [...turn.steps].reverse().find((step) => step.status === "done");
  const { body, check } = variant === "tutor" && turn.phase === "done" ? splitCheckQuestion(turn.text) : { body: turn.text, check: null };
  const inline = (text: string): ReactNode[] => withTimestamps(text, onSeek);
  const folded = turn.plan.length > 0 || turn.steps.length > 0;
  // the draft card already opens the workspace: one card for one draft
  const hasDraft = turn.actions.some((action) => action.type.startsWith("learning_path."));
  const links = hasDraft ? turn.links.filter((link) => link.kind !== "workspace") : turn.links;
  // while it works, the plan and every step show as they arrive; between two steps the line says the model is thinking
  const live = streaming && folded;
  const waiting = (live ? undefined : turn.plan[0]) ?? t(body ? `status.${variant}` : "agent.composing");

  return (
    <div aria-busy={streaming || undefined} className="flex min-w-0 max-w-full flex-col gap-2 text-sm leading-relaxed text-fg">
      {streaming ? (
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg-subtle">
          <Loader aria-hidden className="size-3.5 animate-spin text-ai motion-reduce:animate-none" />
          {running ? label(running, "run") : waiting}
        </div>
      ) : folded && turn.phase === "done" ? (
        <Button variant="ghost" size="sm" onClick={() => setOpen(!open)} aria-expanded={open} className="-ml-2 h-7 gap-1.5 self-start px-2 text-xs font-semibold text-fg-subtle">
          <Check aria-hidden className="text-ok-strong" />
          {turn.steps.length > 1 ? t("agent.stepsDone", { count: turn.steps.length }) : lastDone ? label(lastDone, "done") : t("tools.default.done")}
          <ChevronDown aria-hidden className={cn("transition-transform duration-fast motion-reduce:transition-none", open && "rotate-180")} />
        </Button>
      ) : null}

      {open || live ? (
        <ol className="m-0 ml-1.5 flex list-none flex-col gap-2 border-l border-line py-0.5 pl-4 text-xs">
          {turn.plan.map((step, i) => <li key={`p${i}`} className="text-fg-muted">{i + 1}. {step}</li>)}
          {turn.steps.map((step) => (
            <li key={step.callId} className="relative font-semibold text-fg">
              <span aria-hidden className={cn("absolute -left-6 top-0 grid size-4 place-items-center rounded-full", step.status === "error" ? "bg-bad-subtle text-bad" : "bg-ai-subtle text-ai")}>
                {step.status === "error" ? <TriangleAlert className="size-2.5" /> : step.status === "run" ? <Loader className="size-2.5 animate-spin motion-reduce:animate-none" /> : <Check className="size-2.5" />}
              </span>
              {label(step, step.status === "run" ? "run" : "done")}
            </li>
          ))}
        </ol>
      ) : null}

      {body ? <div><Markdown text={withoutCardUrls(body, turn.links)} inline={inline} /></div> : null}
      {streaming ? (
        <span aria-hidden className="inline-flex gap-1 py-1">
          {[0, 1, 2].map((i) => <i key={i} className="size-[7px] animate-pulse rounded-full bg-fg-subtle/45 motion-reduce:animate-none" style={{ animationDelay: `${i * 150}ms` }} />)}
        </span>
      ) : null}
      {turn.phase === "stopped" ? <small className="block text-xs font-semibold text-fg-subtle">{t("stopped")}</small> : null}
      {check ? <div className="rounded-xl bg-pop-subtle px-3 py-2 text-sm font-bold leading-snug text-on-pop"><Markdown text={check} inline={inline} /></div> : null}
      {turn.lesson ? <NextLessonLink lesson={turn.lesson} /> : null}
      {links.length ? <AgentLinks links={links} /> : null}
      {turn.phase === "done" && turn.turnId && (turn.text || turn.cards.length === 0) ? <ReportAnswer turnId={turn.turnId} /> : null}
      {turn.actions.map((action) =>
        renderAction?.(action) ?? (action.type === "memory.save"
          ? <MemoryCard key={action.id} action={action} />
          : action.type === "study_plan.replace"
            ? <StudyPlanCard key={action.id} action={action} />
            : INSTRUCTOR_ACTIONS.has(action.type)
              ? <InstructorActionCard key={action.id} action={action} />
              : <ProposedCard key={action.id} action={action} sessionId={sessionId} />))}
    </div>
  );
});

/** The coach's recommended lesson, opened in the player at that lesson. */
function NextLessonLink({ lesson }: { lesson: LessonSuggestion }) {
  const { t } = useTranslation("assistant");
  const href = `/learning/${encodeURIComponent(lesson.courseId)}?lessonId=${encodeURIComponent(lesson.lessonId)}`;
  return (
    <Link to={href} className="flex items-center gap-3 rounded-xl bg-canvas p-2.5 ring-1 ring-line hover:ring-brand/50">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-subtle text-brand"><CirclePlay aria-hidden className="size-5" /></span>
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-sm font-bold leading-snug">{lesson.lessonTitle ?? t("nextLesson.fallback")}</b>
        {lesson.courseTitle ? <small className="truncate text-xs text-fg-subtle">{lesson.courseTitle}</small> : null}
      </span>
      <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-brand px-3 text-xs font-extrabold text-on-brand">{t("agent.study")}<ArrowRight aria-hidden className="size-3.5" /></span>
    </Link>
  );
}

const LINK_ICON = { path: Route, workspace: PencilRuler, lesson: CirclePlay } as const;

function hrefOf(link: AgentLink) {
  if (link.kind === "course") return `/${link.enrolled ? "learning" : "courses"}/${encodeURIComponent(link.courseId ?? "")}`;
  if (link.kind === "path") return `/learning-paths?path=${encodeURIComponent(link.pathId ?? "")}`;
  if (link.kind === "workspace") return `/learning-paths/workspace/${encodeURIComponent(link.sessionId ?? "")}`;
  const at = link.seconds ? `&t=${Math.floor(link.seconds)}` : "";
  return `/learning/${encodeURIComponent(link.courseId ?? "")}?lessonId=${encodeURIComponent(link.lessonId ?? "")}${at}`;
}

/** The places the agent offers to open, as cards; the agent never moves the page itself. */
function CourseLink({ link }: { link: AgentLink }) {
  const { t, i18n } = useTranslation("assistant");
  const [broken, setBroken] = useState(false);
  const facts = [
    link.rating != null && link.rating > 0 && `★ ${Number(link.rating).toFixed(1)}`,
    link.durationMin != null && link.durationMin > 0 && t("link.courseDuration", { minutes: link.durationMin }),
    link.enrolled ? t("link.courseEnrolled") : link.price != null && Number(link.price).toLocaleString(i18n.language, { style: "currency", currency: "VND" }),
  ].filter(Boolean).join(" · ");
  return (
    <Link to={hrefOf(link)} className="group flex min-w-0 items-center gap-3 rounded-xl bg-canvas p-2.5 ring-1 ring-line hover:ring-brand/50 focus-visible:ring-2 focus-visible:ring-brand">
      {link.thumbnail && !broken ? (
        <img src={link.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-16 w-20 shrink-0 rounded-lg object-cover" />
      ) : <span className="grid h-16 w-20 shrink-0 place-items-center rounded-lg bg-brand-subtle text-brand"><CirclePlay aria-hidden /></span>}
      <span className="flex min-w-0 flex-col gap-1">
        <b className="line-clamp-2 text-sm leading-snug">{link.title}</b>
        {facts && <small className="text-xs text-fg-muted">{facts}</small>}
        <span className="inline-flex items-center gap-1 text-xs font-bold text-brand group-hover:underline">
          {t(link.enrolled ? "link.resumeCourse" : "link.viewCourse")}<ArrowRight aria-hidden className="size-3.5" />
        </span>
      </span>
    </Link>
  );
}

function AgentLinks({ links }: { links: AgentLink[] }) {
  const { t } = useTranslation("assistant");
  const action = (link: AgentLink) =>
    link.kind === "lesson"
      ? link.seconds ? t("link.studyAt", { time: clock(link.seconds * 1000) }) : t("agent.study")
      : t(link.kind === "path" ? "link.openPath" : "link.openDraft");
  return (
    <div className="flex flex-col gap-1.5">
      {links.map((link, i) => {
        if (link.kind === "course") return <CourseLink key={link.courseId} link={link} />;
        const Icon = LINK_ICON[link.kind];
        return (
          <Link key={i} to={hrefOf(link)} className="flex items-center gap-3 rounded-xl bg-canvas p-2.5 ring-1 ring-line hover:ring-brand/50">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-subtle text-brand"><Icon aria-hidden className="size-5" /></span>
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-sm font-bold leading-snug">{link.title}</b>
              {link.subtitle ? <small className="truncate text-xs text-fg-subtle">{link.subtitle}</small> : null}
            </span>
            <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-brand px-3 text-xs font-extrabold text-on-brand">{action(link)}<ArrowRight aria-hidden className="size-3.5" /></span>
          </Link>
        );
      })}
    </div>
  );
}

type CardState = "open" | "busy" | "saved" | "dismissed" | "failed" | "expired" | "closed";

function fromStatus(status: PendingActionStatus | undefined, loading: boolean): CardState {
  if (loading || status === "APPROVED" || status === "EXECUTING") return "busy";
  if (status === "EXECUTED") return "saved";
  if (status === "REJECTED") return "dismissed";
  if (status === "EXPIRED") return "expired";
  return status === "FAILED" ? "closed" : "open";
}

/** Approve or reject a proposal in place; a card replayed from history starts from the action's current status. */
function useDecision(action: ProposedAction, onSaved: () => void) {
  const queryClient = useQueryClient();
  const key = assistantKeys.pendingAction(action.id);
  const { data: status, isPending } = usePendingActionStatus(action.id);
  const [local, setLocal] = useState<CardState | null>(null);
  const settled = fromStatus(status, isPending);
  const [version, setVersion] = useState(action.version);

  async function decide(save: boolean) {
    setLocal("busy");
    try {
      const done = save ? await AssistantApi.approve(action.id, version) : await AssistantApi.reject(action.id, version);
      queryClient.setQueryData(key, done);
      if (done.status === "PENDING") {
        setVersion(done.version);
        setLocal("failed");
        return;
      }
      // what the approved write changed: refreshed and marked on the page behind
      applyAgentChanges(queryClient, done.changed ?? []);
      setLocal(!save ? "dismissed" : done.status === "EXECUTED" ? "saved" : "closed");
      if (save && done.status === "EXECUTED") onSaved();
    } catch {
      setLocal("failed");
      // decided elsewhere meanwhile (409): show what it became instead of offering the buttons again
      void queryClient.invalidateQueries({ queryKey: key });
    }
  }

  const state = local === "failed" && settled !== "open" && settled !== "busy" ? settled : local ?? settled;
  return { state, decide };
}

/** What a closed card says instead of its buttons, or null while it can still be decided. */
function ClosedNote({ state }: { state: CardState }) {
  const { t } = useTranslation("assistant");
  if (state === "expired") return <small role="status" className="text-xs font-bold text-fg-subtle">{t("decided.expired")}</small>;
  if (state === "closed") return <small role="status" className="text-xs font-bold text-bad">{t("decided.failed")}</small>;
  return null;
}

/** A new study plan, approved or dismissed right here; approving replaces the current plan (study_plan.replace). */
function StudyPlanCard({ action }: { action: ProposedAction }) {
  const { t } = useTranslation("assistant");
  const queryClient = useQueryClient();
  // the week page reads the plan under this key
  const { state, decide } = useDecision(action, () => void queryClient.invalidateQueries({ queryKey: ["study-plan"] }));
  const preview = action.preview as unknown as StudyPlanChangePreview;

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface p-3.5 ring-1 ring-ai/30">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ai"><CalendarDays aria-hidden className="size-3.5" />{t("studyPlan.kicker")}</span>
      {preview.current ? <PlanSide label={t("studyPlan.current")} side={preview.current} muted /> : null}
      <PlanSide label={preview.current ? t("studyPlan.proposed") : t("studyPlan.first")} side={preview.proposed} />
      {preview.resetsBaseline ? (
        <small className="flex items-start gap-1.5 rounded-lg bg-warn-subtle px-2 py-1.5 text-xs font-bold leading-snug text-warn-strong">
          <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0" />{t("studyPlan.resets")}
        </small>
      ) : null}
      {state === "saved" ? (
        <small role="status" className="text-xs font-bold text-ok-strong">
          {t("studyPlan.saved")} <Link to="/week" className="text-brand hover:underline">{t("studyPlan.openWeek")}</Link>
        </small>
      ) : state === "dismissed" ? (
        <small role="status" className="text-xs font-bold text-fg-subtle">{t("studyPlan.dismissed")}</small>
      ) : state === "expired" || state === "closed" ? (
        <ClosedNote state={state} />
      ) : (
        <div className="flex items-center gap-2">
          <Button size="sm" loading={state === "busy"} onClick={() => void decide(true)}><Check />{t("studyPlan.approve")}</Button>
          <Button size="sm" variant="ghost" disabled={state === "busy"} onClick={() => void decide(false)}>{t("studyPlan.dismiss")}</Button>
          {state === "failed" ? <small role="alert" className="text-xs font-bold text-bad">{t("studyPlan.failed")}</small> : null}
        </div>
      )}
    </div>
  );
}

function PlanSide({ label, side, muted }: { label: string; side: StudyPlanSide; muted?: boolean }) {
  const { t } = useTranslation("assistant");
  const days = t("studyPlan.days", { returnObjects: true }) as string[];
  const what = side.source === "PATH"
    ? side.pathTitle ? t("studyPlan.path", { title: side.pathTitle }) : t("studyPlan.activePath")
    : side.courses.map((c) => c.title ?? c.courseId).join(" · ");
  const when = [
    side.freeDays.map((d) => days[d - 1] ?? d).join(", "),
    side.minutesPerDay !== null ? t("studyPlan.minutes", { count: side.minutesPerDay }) : null,
  ].filter(Boolean).join(" · ");
  return (
    <div className={cn("flex flex-col gap-0.5 rounded-lg px-2.5 py-2", muted ? "bg-soft text-fg-muted" : "bg-surface")}>
      <small className="text-[11px] font-bold uppercase tracking-wide text-fg-subtle">{label}</small>
      {what ? <b className="text-[13px] font-extrabold leading-snug">{what}</b> : null}
      {when ? <span className="text-xs font-semibold">{when}</span> : null}
      {side.finishDate ? <span className="text-xs font-semibold">{t("studyPlan.finish", { date: dayMonthYear(side.finishDate) })}</span> : null}
    </div>
  );
}

/** "2026-10-30" -> "30/10/2026"; plan dates are calendar dates, not instants. */
function dayMonthYear(date: string) {
  const [y, m, d] = date.split("-");
  return d && m && y ? `${d}/${m}/${y}` : date;
}

/** Nothing is saved yet: the learner reviews and approves the draft in the path workspace (decision 13). */
function ProposedCard({ action, sessionId }: { action: ProposedAction; sessionId: string | null }) {
  const { t } = useTranslation("assistant");
  const title = typeof action.preview.title === "string" ? action.preview.title : t("proposal.untitled");
  // the card is older than the draft: it fills, is saved or is dropped after this turn
  const now = usePendingAction(action.id).data;
  const preview = now?.preview ?? action.preview;
  const saved = now?.status === "EXECUTED" && typeof now.result?.learningPathId === "string" ? now.result.learningPathId : null;
  const gone = now?.status === "REJECTED" || now?.status === "EXPIRED";
  const lessons = typeof preview.lessonCount === "number" ? preview.lessonCount : null;
  const phases = Array.isArray(preview.outline) ? preview.outline.length : null;
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface p-3.5 ring-1 ring-ai/30">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ai"><Route aria-hidden className="size-3.5" />{t(saved ? "proposal.saved" : gone ? "proposal.gone" : "proposal.kicker")}</span>
      <b className="text-sm font-extrabold leading-snug">{title}</b>
      {phases !== null ? (
        <small className="text-xs font-semibold text-fg-muted">{t("proposal.building", { count: phases })}</small>
      ) : lessons !== null ? (
        <small className="text-xs font-semibold text-fg-muted">{t("proposal.lessons", { count: lessons })}</small>
      ) : null}
      {saved ? (
        <Link to={`/learning-paths?path=${encodeURIComponent(saved)}`} className="self-start text-sm font-extrabold text-brand hover:underline">{t("link.openPath")}</Link>
      ) : sessionId && !gone ? (
        <Link to={`/learning-paths/workspace/${sessionId}`} className="self-start text-sm font-extrabold text-brand hover:underline">{t("proposal.open")}</Link>
      ) : null}
    </div>
  );
}

/** "Ghi nhớ điều này?": approving stores the memory (memory.save), dismissing rejects it. Decided in the chat. */
function MemoryCard({ action }: { action: ProposedAction }) {
  const { t } = useTranslation("assistant");
  const queryClient = useQueryClient();
  const { state, decide } = useDecision(action, () => void queryClient.invalidateQueries({ queryKey: assistantKeys.memories }));
  const text = typeof action.preview.text === "string" ? action.preview.text : "";

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface p-3.5 ring-1 ring-ai/30">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ai"><Brain aria-hidden className="size-3.5" />{t("memory.kicker")}</span>
      <b className="text-sm font-bold leading-snug">{text}</b>
      {state === "saved" ? (
        <small role="status" className="text-xs font-bold text-ok-strong">{t("memory.saved")}</small>
      ) : state === "dismissed" ? (
        <small role="status" className="text-xs font-bold text-fg-subtle">{t("memory.dismissed")}</small>
      ) : state === "expired" || state === "closed" ? (
        <ClosedNote state={state} />
      ) : (
        <div className="flex items-center gap-2">
          <Button size="sm" loading={state === "busy"} onClick={() => void decide(true)}><Check />{t("memory.save")}</Button>
          <Button size="sm" variant="ghost" disabled={state === "busy"} onClick={() => void decide(false)}>{t("memory.dismiss")}</Button>
          {state === "failed" ? <small role="alert" className="text-xs font-bold text-bad">{t("memory.failed")}</small> : null}
        </div>
      )}
    </div>
  );
}

function withTimestamps(text: string, onSeek?: (seconds: number) => void): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TIMESTAMP)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    out.push(<TimestampChip key={`ts-${at}`} seconds={timestampSeconds(match)} onSeek={onSeek} />);
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
