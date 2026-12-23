import { CourseSourceNote } from "./CourseSourceNote";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, FileText, ListChecks, PlayCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { serverDate } from "@/shared/lib/server-date";
import type { ProposedAction } from "@/shared/types";
import { applyAgentChanges } from "../agent/changes";
import { PlanCard } from "../agent/cards/AgentCards";
import { assistantKeys, usePendingAction } from "../queries";
import { localeOf } from "@/shared/i18n";

const hhmm = (iso: string | null | undefined, language: string) =>
  iso ? serverDate(iso).toLocaleTimeString(localeOf(language), { hour: "2-digit", minute: "2-digit", hour12: false }) : "";

const LESSON_ICON: Record<string, typeof FileText> = { VIDEO: PlayCircle, ARTICLE: FileText, QUIZ: ListChecks, ASSIGNMENT: ClipboardList };

/**
 * A `course.add_outline` proposal as a plan card: approve creates the chapters and lessons through the pending-action
 * API (as `InstructorActionCard` does), "Nhờ sửa" hands the plan back to the composer. Nothing exists until approved.
 */
export function OutlinePlanCard({ action, onRevise }: { action: ProposedAction; onRevise: (title: string) => void }) {
  const { t, i18n } = useTranslation("assistant");
  const queryClient = useQueryClient();
  const current = usePendingAction(action.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = (current.data?.preview ?? action.preview) as { sections?: { title: string; lessons: string[]; lessonTypes?: string[] }[]; lessonCount?: number };
  const sections = preview.sections ?? [];
  const status = current.data?.status;
  const version = current.data?.version ?? action.version;
  const lessons = Number(preview.lessonCount ?? sections.reduce((n, s) => n + s.lessons.length, 0));
  const title = sections.length === 1 ? sections[0].title : t(status === "EXECUTED" ? "instructor.kindDone.course.add_outline" : "instructor.kind.course.add_outline");

  async function approve() {
    setBusy(true);
    setError(null);
    try {
      const done = await AssistantApi.approve(action.id, version);
      if (done.changed) applyAgentChanges(queryClient, done.changed);
      if (done.status !== "EXECUTED") setError(t(`instructor.errors.${done.errorCode}`, { defaultValue: done.errorDetail ?? t("instructor.ended") }));
      await queryClient.invalidateQueries({ queryKey: assistantKeys.pendingAction(action.id) });
    } catch (e) {
      setError(toApiError(e)?.body?.detail ?? t("instructor.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <CourseSourceNote preview={preview} />
      <PlanCard
        title={title}
        meta={t("instructor.lessonCount", { count: lessons })}
        groups={sections.map((section) => ({ title: sections.length > 1 ? section.title : undefined, items: section.lessons.map((lesson, i) => ({ icon: LESSON_ICON[section.lessonTypes?.[i] ?? ""] ?? FileText, title: lesson, fresh: true })) }))}
        approvedAt={status === "EXECUTED" ? hhmm(current.data?.decidedAt, i18n.language) : undefined}
        declined={status === "REJECTED" || status === "EXPIRED" || status === "FAILED"}
        busy={busy || status === "APPROVED" || status === "EXECUTING"}
        onApprove={() => void approve()}
        onRevise={() => onRevise(title)}
      />
      {error ? <small role="alert" className="text-xs font-bold text-bad">{error}</small> : null}
    </div>
  );
}
