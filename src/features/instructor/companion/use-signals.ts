import { useTranslation } from "react-i18next";
import { usePendingAction, type TurnCard, type TurnView } from "@/features/assistant";
import { serverTime } from "@/shared/lib/server-date";
import { useAiBuilds, useLessonDraft } from "../lesson-ai/queries";
import { useCompanion } from "./store";

export const cards = (turns: TurnView[]) => turns.flatMap((turn) => turn.cards.map((card) => ({ turn, card })));
const last = <T,>(list: T[]) => list[list.length - 1];

/** What the thread says CozX is doing or waits for: the status line and the writing progress. */
export function useSignals(turns: TurnView[], running: boolean, courseId: string, lessonId: string | undefined) {
  const { t } = useTranslation("studio");
  const permit = useCompanion((s) => s.permit);
  const builds = useAiBuilds(courseId, lessonId ?? "", Boolean(lessonId));
  const lastTurn = last(turns);
  const lastAction = lastTurn?.actions.find((a) => a.type === "course.add_outline");
  const actionStatus = usePendingAction(lastAction?.id ?? "", Boolean(lastAction)).data?.status;
  const pending = actionStatus === "PENDING";
  const executing = actionStatus === "APPROVED" || actionStatus === "EXECUTING";

  // CozX writes a first draft: its todo card with a running item, in a turn that also holds the draft being written
  const all = cards(turns);
  const todo = last(all.filter((c) => c.card.kind === "todo"));
  const drafting = Boolean(todo && todo.turn.cards.some((c) => c.kind === "artifact" && c.data.status === "DRAFTING"));
  const items = todo?.card.kind === "todo" ? todo.card.data.items : [];
  // the draft itself says how far the job is (scenes written of scenes planned); a todo card is the fallback
  const draft = useLessonDraft(courseId, lessonId ?? "", Boolean(lessonId)).data;
  const writing = draft?.status === "DRAFTING" && draft.progress
    ? draft.progress
    : !draft && drafting && items.some((i) => i.state === "doing") ? { done: items.filter((i) => i.state === "done").length, total: items.length } : null;

  const build = builds.data?.builds.find((b) => b.status === "QUEUED" || b.status === "RUNNING");
  const asked = lastTurn && lastTurn.phase === "done" ? lastTurn.cards.at(-1) : undefined;
  const answered = turns.length > 0 && turns.at(-1) === lastTurn && lastTurn.phase === "done";
  const waitsQuestion = answered && lastTurn.cards.some((c) => c.kind === "question" || c.kind === "outline" || c.kind === "style_options") && !(asked?.kind === "todo" || asked?.kind === "artifact");
  const permission = lastTurn?.cards.find((c): c is Extract<TurnCard, { kind: "permission" }> => c.kind === "permission");
  const since = lastTurn?.createdAt ? serverTime(lastTurn.createdAt) - 2000 : 0;
  const waitsPermit = answered && Boolean(permission) && !builds.data?.builds.some((b) => b.draftId === permission?.data.draftId && serverTime(b.createdAt) >= since);
  const wait = waitsQuestion || waitsPermit || (answered && pending) || permit !== null;

  const linkedBuild = builds.data?.builds.find((b) => b.draftId === permission?.data.draftId && serverTime(b.createdAt) >= since);
  const linkedDraft = lastTurn?.cards.some((c) => c.kind === "artifact" && c.data.draftId === draft?.id);
  const failed = actionStatus === "FAILED" || linkedBuild?.status === "FAILED" || (linkedDraft && draft?.status === "FAILED");
  const finished = actionStatus === "EXECUTED" || linkedBuild?.status === "READY" || linkedBuild?.status === "ATTACHED"
    || (linkedDraft && draft?.status === "OPEN");
  const status = writing
    ? { text: t("companion.status.writing", { n: Math.min(writing.done + 1, writing.total), total: writing.total }), tone: "work" as const }
    : build ? { text: t("companion.status.building", { percent: build.percent, context: build.kind === "VIDEO" ? undefined : "article" }), tone: "work" as const }
    : running || executing ? { text: t("companion.status.working"), tone: "work" as const }
    : failed ? { text: t("companion.status.jobFailed"), tone: "wait" as const }
    : linkedBuild?.status === "CANCELLED" ? { text: t("companion.status.jobCancelled"), tone: "idle" as const }
    : wait ? { text: t("companion.status.waiting"), tone: "wait" as const }
    : finished ? { text: t("companion.status.jobDone"), tone: "idle" as const }
    : { text: t("companion.status.ready"), tone: "idle" as const };
  const value = writing ? writing.done / Math.max(1, writing.total) : build ? build.percent / 100 : null;
  return { status, writing, value, wait, working: status.tone === "work" };
}
