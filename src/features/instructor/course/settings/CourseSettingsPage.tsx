import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, LoaderCircle, Pencil, RefreshCw, Send, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CertificateApi } from "@/shared/api/endpoints/learning-api";
import type { CertificateConditionsRequest, InstructorCourseRow } from "@/shared/types";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { useCertificateConditions } from "../../inbox/inbox-data";
import { CertificateConditionsDialog } from "../../inbox/tools/CertificateConditionsDialog";
import { studioKeys, useStudioRefresh } from "../../lib/studio-keys";
import { agoLabel, integer, score } from "../../lib/studio-format";
import { useNow } from "../../lib/use-now";
import { btn } from "../../ui/classes";
import { useCourseActions, type LifecycleAction } from "../../courses/course-actions";
import { deleteBlock, fullDate, useReviewNotesWhen } from "../../courses/courses-data";
import { useCourse } from "../course-context";
import { AutomationSection } from "./AutomationSection";
import { LessonStyleSection } from "./lesson-style/LessonStyleSection";
import { selectCanUseInstructorAssistant, useAuthStore } from "@/features/auth";

const section = "border-b border-line py-5";
const h2 = "m-0 mb-1 text-base font-semibold leading-snug";
const lead = "m-0 mb-3.5 text-[13px] font-normal leading-normal text-fg-subtle";

/** One action and the sentence that explains it (kz-course .sa). */
function ActionRow({ children, text }: { children: ReactNode; text: ReactNode }) {
  return (
    <div className="grid grid-cols-[200px_minmax(0,1fr)] items-center gap-5 py-2.5 max-sm:grid-cols-1 max-sm:gap-2">
      {children}
      <p className="m-0 text-[13px] font-normal leading-relaxed text-fg-muted">{text}</p>
    </div>
  );
}

/** The lifecycle action of Trạng thái khoá and its sentence, by lifecycle; null when there is none (LIVE, ARCHIVED). */
function lifecycleAction(course: InstructorCourseRow): { action: LifecycleAction; label: string; text: string; icon: ReactNode } | null {
  return course.lifecycle === "DRAFT"
    ? { action: "submit", label: "course.status.submit", text: "course.status.draftText", icon: <Send aria-hidden /> }
    : course.lifecycle === "LIVE" && course.hasPendingChanges
      ? { action: "submit", label: "course.status.liveSubmit", text: "course.status.liveText", icon: <Send aria-hidden /> }
      : course.lifecycle === "IN_REVIEW"
        ? { action: "withdraw", label: "course.status.withdraw", text: "course.status.waitText", icon: <Undo2 aria-hidden /> }
        : course.lifecycle === "NEEDS_FIX"
          ? { action: "submit", label: "course.status.resubmit", text: "course.status.backText", icon: <Send aria-hidden /> }
          : null;
}

/**
 * Cài đặt of one course (kz-course ?set): the status actions (each with one sentence), the certificate conditions with
 * the built dialog, and the way into the editor. Archive and delete are the owner's; a MANAGER sees why not.
 */
export function CourseSettingsPage() {
  const canAskAssistant = useAuthStore(selectCanUseInstructorAssistant);
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const course = useCourse();
  const now = useNow();
  const owner = course.myRole === "OWNER";
  const navigate = useNavigate();
  const actions = useCourseActions({ onDeleted: () => navigate("/instructor/courses", { replace: true }) });
  const conditions = useCertificateConditions(course.id);
  const queryClient = useQueryClient();
  const studioRefresh = useStudioRefresh();
  const addToast = useToastStore((s) => s.addToast);
  const [editing, setEditing] = useState(false);

  const notes = useReviewNotesWhen(course.id, course.lifecycle === "NEEDS_FIX");
  const step = lifecycleAction(course);
  const block = deleteBlock(course);
  const busy = actions.submitting === course.id;
  const sentAt = notes.data?.notes.find((n) => n.sentAt)?.sentAt;
  const stepText = step
    ? t(step.text, {
        ready: course.readyLessonCount,
        total: course.lessonCount,
        when: course.lifecycle === "NEEDS_FIX" ? (sentAt ? agoLabel(sentAt, now, t) : "—") : agoLabel(course.updatedAt, now, t),
        date: fullDate(course.submittedAt) ?? "—",
      })
    : "";

  async function saveConditions(v: CertificateConditionsRequest) {
    const res = (await CertificateApi.saveConditions(course.id, v)).data;
    if (res) queryClient.setQueryData(studioKeys.certConditions(course.id), res.conditions);
    setEditing(false);
    if (res?.autoApproved) addToast(t("cond.autoApproved", { n: res.autoApproved }), "success");
    await queryClient.invalidateQueries({ queryKey: studioKeys.certRequests(course.id) });
    void studioRefresh();
  }

  const c = conditions.data;
  const tiles = c
    ? [
        [t("cond.completion"), `${integer(c.minCompletionPercent, lang)}%`],
        [t("cond.assignment"), `${score(c.minAssignmentScore, lang)}/10`],
        [t("cond.quiz"), `${score(c.minQuizScore, lang)}/10`],
        [t("cond.lab"), `${score(c.minLabScore, lang)}/10`],
        [t("cond.auto"), c.autoApprove ? t("course.settings.on") : t("course.settings.off")],
      ]
    : [];

  return (
    <div className="px-7 pb-10 pt-[18px] max-md:px-4">
      <h1 className="m-0 mb-[18px] text-[22px] font-bold leading-tight">{t("course.settings.title")}</h1>
      <div className="mx-auto max-w-[880px]">
        <section className={section}>
          <h2 className={h2}>{t("course.settings.state")}</h2>
          {course.lifecycle === "LIVE" && course.publishedAt ? (
            <p className={lead}>{t("course.settings.liveSince", { date: fullDate(course.publishedAt), n: integer(course.learners ?? 0, lang) })}</p>
          ) : null}
          {step ? (
            <ActionRow text={stepText}>
              <button type="button" disabled={busy} onClick={() => actions.start(step.action, course)} className={btn("ghost")}>
                {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : step.icon}
                {t(step.label)}
              </button>
            </ActionRow>
          ) : null}
          {course.lifecycle === "LIVE" || course.lifecycle === "ARCHIVED" ? (
            <ActionRow text={owner ? t(course.lifecycle === "LIVE" ? "course.settings.archiveText" : "course.settings.unarchiveText") : t("course.settings.ownerOnly")}>
              <button
                type="button"
                disabled={!owner}
                onClick={() => actions.start(course.lifecycle === "LIVE" ? "archive" : "unarchive", course)}
                className={btn("ghost")}
              >
                {course.lifecycle === "LIVE" ? <Archive aria-hidden /> : <ArchiveRestore aria-hidden />}
                {t(course.lifecycle === "LIVE" ? "course.settings.archive" : "course.settings.unarchive")}
              </button>
            </ActionRow>
          ) : null}
          <ActionRow
            text={
              !owner
                ? t("course.settings.ownerOnly")
                : block
                  ? `${t(`courses.del.refused.${block}`)} ${t("course.settings.deleteOnly")}`
                  : t("courses.del.text")
            }
          >
            <button type="button" disabled={!owner || Boolean(block)} onClick={() => actions.start("delete", course)} className={btn("bad")}>
              <Trash2 aria-hidden />
              {t("course.settings.delete")}
            </button>
          </ActionRow>
        </section>
        <section className={section}>
          <h2 className={h2}>{t("course.settings.certificate")}</h2>
          <p className={lead}>{t("course.settings.certificateText")}</p>
          {conditions.isPending ? (
            <div className="mb-3 grid grid-cols-5 gap-3 max-md:grid-cols-3 max-sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[62px] rounded-[10px]" />)}</div>
          ) : conditions.isError ? (
            <p role="alert" className="m-0 mb-3 flex flex-wrap items-center gap-2.5 text-[13px] font-semibold text-fg-muted">
              {t("course.settings.error")}
              <button type="button" onClick={() => void conditions.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
            </p>
          ) : (
            <dl className="m-0 mb-3 grid grid-cols-4 gap-3 max-sm:grid-cols-2">
              {tiles.map(([label, value]) => (
                <div key={label} className="rounded-[10px] bg-canvas px-3.5 py-3">
                  <dt className="text-xs font-normal leading-tight text-fg-subtle">{label}</dt>
                  <dd className="m-0 mt-1.5 text-base font-semibold leading-none tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          <button type="button" disabled={!c} onClick={() => setEditing(true)} className={btn("ghost")}><Pencil aria-hidden />{t("course.settings.editConditions")}</button>
        </section>
        {canAskAssistant ? <AutomationSection courseId={course.id} /> : null}
        {canAskAssistant ? <LessonStyleSection course={course} /> : null}
        <section className={section}>
          <h2 className={h2}>{t("course.settings.content")}</h2>
          <p className={lead}>{t("course.settings.contentText")}</p>
          <Link to={`/instructor/courses/edit/${course.id}`} className={btn("ghost")}><Pencil aria-hidden />{t("course.settings.openEditor")}</Link>
        </section>
      </div>
      {editing && c ? (
        <CertificateConditionsDialog courseId={course.id} courseTitle={course.title} value={c} onSave={saveConditions} onClose={() => setEditing(false)} />
      ) : null}
      {actions.dialogs}
    </div>
  );
}
