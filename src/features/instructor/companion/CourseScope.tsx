import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { AGENT_SESSION_KEY, OutlinePlanCard, useAgentStore, type AgentChatCompanion, type useAssistantTurn } from "@/features/assistant";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";
import type { AssistantCardReply, AssistantContextRef } from "@/shared/types";
import { ArtifactLayer } from "./ArtifactPanel";
import { BuildFlow, TurnCards } from "./Cards";
import { ChangesTray } from "./ChangesTray";
import { Start } from "./Start";
import { useCompanion } from "./store";
import { useAskFromRoute } from "./style/use-ask-from-route";
import { useCompanionCourse } from "./use-course";
import { useSignals } from "./use-signals";

/** What a preview frame's flags say the conversation looks like: its fixture session (`dev/fixtures/assistant-companion.ts`). */
function previewSession(): string | null {
  if (!import.meta.env.DEV || !isPreviewFrame()) return null;
  const state = ["style-options", "style-changed", "done", "building", "permit", "draft", "writing", "course", "plan", "q2", "ask"].find((s) => previewProposal(`co-${s}`));
  return state ? `s-co-${state}` : null;
}

function hasStoredSession(): boolean {
  try {
    return Boolean(window.sessionStorage.getItem(AGENT_SESSION_KEY));
  } catch {
    return false;
  }
}

/** What the dock swaps into `AgentChat` while a course is in context. */
export interface CourseExtras {
  companion: AgentChatCompanion;
  attachable: AssistantContextRef[];
  pageName: string;
  ask: { id: number; text: string } | null;
  prefill: { id: number; text: string } | null;
}

interface CourseScopeProps {
  turn: ReturnType<typeof useAssistantTurn>;
  /** the course in context; undefined outside a course, where the scope does nothing */
  courseId: string | undefined;
  lessonId: string | undefined;
  /** a question sent from the page (the dock's own `pendingAsk`) */
  pendingAsk: { id: number; text: string } | null;
  phone: boolean;
  /** x from the right edge where the dock's panel begins, so the draft panel stops short of it */
  columnRight: number;
  children: (extras: CourseExtras | null) => ReactNode;
}

/**
 * CozX's course extras on the one dock: the course's cards, status, "@" lessons and draft panel. It stays mounted on
 * every page, so the dock's tree never changes shape; with no course it renders its children alone.
 */
export function CourseScope({ turn, courseId, lessonId, pendingAsk, phone, columnRight, children }: CourseScopeProps) {
  const { t } = useTranslation("studio");
  const on = Boolean(courseId);
  const id = courseId ?? "";
  const { lessons, row } = useCompanionCourse(id);
  const signals = useSignals(turn.turns, turn.running, id, lessonId);
  const prefill = useCompanion((s) => s.prefill);
  const permit = useCompanion((s) => s.permit);
  const artLeft = useCompanion((s) => s.artLeft);
  const [asked, setAsked] = useState<{ id: number; text: string; lessonId: string | undefined } | null>(null);
  useAskFromRoute(on);

  // a question about a lesson just opened is sent once the page context names it
  const local = asked && (!asked.lessonId || asked.lessonId === lessonId) ? asked : null;

  // the conversation the dock holds goes on; with none, the course's latest one lives on the server
  const { openSession, sessionId } = turn;
  useEffect(() => {
    if (!on) return;
    const fixture = previewSession();
    if (import.meta.env.DEV && isPreviewFrame()) {
      if (fixture) openSession(fixture).catch(() => undefined);
      return;
    }
    if (sessionId || hasStoredSession()) return;
    const controller = new AbortController();
    AssistantApi.sessions({ placement: "instructor_course", courseId: id, limit: 1, signal: controller.signal })
      .then(({ items }) => (items[0] ? openSession(items[0].id) : undefined))
      .catch(() => undefined);
    return () => controller.abort();
    // only on entering a course: a later session id must not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, id, openSession]);

  // one writing progress for the panel, the banner and the cards: the draft's own count
  const done = on ? signals.writing?.done : undefined;
  const total = on ? signals.writing?.total : undefined;
  useEffect(() => {
    useCompanion.setState({ writing: done === undefined || total === undefined ? null : { done, total } });
  }, [done, total]);

  // "]" folds and unfolds the panel
  useEffect(() => {
    if (!on) return;
    const fold = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || el?.closest("input, textarea, [contenteditable=true], [role=dialog]")) return;
      if (event.code === "BracketRight") useAgentStore.getState().toggle();
    };
    window.addEventListener("keydown", fold);
    return () => window.removeEventListener("keydown", fold);
  }, [on]);

  const attachable = useMemo(() => lessons.map((l): AssistantContextRef => ({ kind: "lesson", id: l.id, label: l.title })), [lessons]);
  const lessonTitle = lessons.find((l) => l.id === lessonId)?.title;
  const send = (text: string, card?: AssistantCardReply) => void turn.send(text, undefined, undefined, true, card);

  const extras: CourseExtras | null = on
    ? {
        attachable,
        pageName: lessonTitle ?? row?.title ?? "",
        prefill,
        ask: local && (!pendingAsk || local.id > pendingAsk.id) ? { id: local.id, text: local.text } : pendingAsk,
        companion: {
          status: signals.status,
          empty: <Start courseId={id} onAsk={(text, lesson) => setAsked({ id: Date.now(), text, lessonId: lesson })} />,
          workingPlaceholder: t("companion.composerWorking"),
          turnCards: (item, index) => (
            <TurnCards courseId={id} turn={item} later={turn.turns.slice(index + 1)} all={turn.turns} running={turn.running} onAnswer={send} onStop={turn.stop} />
          ),
          renderAction: (action) =>
            action.type === "course.add_outline" ? <OutlinePlanCard key={action.id} action={action} onRevise={(title) => useCompanion.getState().ask(t("companion.reviseQuote", { title }))} /> : undefined,
          tail: permit ? <BuildFlow key={permit.id} courseId={id} permission={permit} since={new Date(permit.id).toISOString()} local /> : null,
          aboveComposer: <ChangesTray turns={turn.turns} lessonId={lessonId} courseId={id} />,
        },
      }
    : null;

  return (
    <>
      {children(extras)}
      {on ? <ArtifactLayer courseId={id} lessonId={lessonId} title={lessonTitle ?? row?.title ?? ""} phone={phone} columnRight={columnRight} left={artLeft} /> : null}
    </>
  );
}
