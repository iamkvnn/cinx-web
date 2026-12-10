import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { RefreshCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseLearnerRow } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { usePendingCertificates } from "../../inbox/inbox-data";
import { groupKey } from "../../lib/kinds";
import { agoLabel, integer, score } from "../../lib/studio-format";
import { useNow } from "../../lib/use-now";
import { btn } from "../../ui/classes";
import { Avatar } from "../../ui/StudioBits";
import { fullDate } from "../../courses/courses-data";
import { LifecycleGlyph } from "../../courses/CourseStatusGlyph";
import { coursePath } from "../course-context";
import { shownScore, useLearnerProgress } from "./learners-data";

interface LearnerDrawerProps {
  courseId: string;
  userId: string;
  /** the row already loaded */
  row: CourseLearnerRow;
  onClose: () => void;
}

const sec = "border-b border-line px-5 py-4";
const h4 = "m-0 mb-2.5 text-[12.5px] font-semibold text-fg-subtle";
const srow = "grid h-9 grid-cols-[minmax(0,1fr)_120px_44px] items-center gap-3 text-[13px]";

/**
 * One learner (kz-course ?lrnd): 440px on the right, the row stays highlighted. Progress by section and the scores
 * come from the built progress read mapped onto the readable curriculum; Esc and × close it.
 */
export function LearnerDrawer({ courseId, userId, row, onClose }: LearnerDrawerProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const now = useNow();
  const progress = useLearnerProgress(courseId, userId);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const name = row.name || t("course.learners.anonymous");
  const avg = shownScore(row);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // focus moves into the drawer when it opens and back to the row's opener when it closes; Esc closes it
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector("[role=dialog][aria-modal=true]")) onCloseRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, []);

  const hours = row.activeSeconds / 3600;
  const time = hours >= 1 ? t("course.drawer.hours", { n: score(hours, lang) }) : t("course.drawer.minutes", { n: integer(row.activeSeconds / 60, lang) });
  const items = new Map((progress.data?.items ?? []).map((i) => [i.itemId, i]));
  const sections = progress.data?.sections ?? [];
  const tests = sections.flatMap((s) => (s.lessons ?? []).filter((l) => l.lessonType === "QUIZ" || l.lessonType === "ASSIGNMENT"));

  return (
    <aside
      aria-label={name}
      className="fixed bottom-0 right-0 top-(--studio-header) z-30 w-[440px] max-w-full overflow-y-auto bg-surface font-learn shadow-[-1px_0_0_var(--color-line),-16px_0_40px_rgba(20,19,43,.08)]"
    >
      <div className="flex items-center gap-3 border-b border-line px-5 py-[18px]">
        <Avatar src={row.avatarUrl} name={row.name ?? ""} size={44} />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-base font-semibold">{name}</b>
          <small className="text-[12.5px] font-normal text-fg-subtle">
            {t("course.drawer.meta", { date: fullDate(row.joinedAt) ?? "—", when: row.lastActivityAt ? agoLabel(row.lastActivityAt, now, t) : t("course.learners.notStarted") })}
          </small>
        </span>
        <button ref={closeRef} type="button" onClick={onClose} aria-label={t("common.close")} className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft [&_svg]:size-[18px]">
          <X aria-hidden />
        </button>
      </div>
      <div className={sec}>
        <dl className="m-0 grid grid-cols-3 gap-3">
          {[
            [t("course.drawer.progress"), `${integer(row.progressPercent, lang)}%`],
            [t("course.drawer.score"), avg !== null ? score(avg, lang) : "—"],
            [t("course.drawer.time"), time],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs font-normal text-fg-subtle">{label}</dt>
              <dd className="m-0 mt-1.5 text-lg font-semibold leading-none tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {progress.isPending ? (
        <div className={`${sec} grid gap-2.5`}>{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-6" />)}</div>
      ) : progress.isError ? (
        <p role="alert" className={`${sec} m-0 flex flex-wrap items-center gap-2.5 text-[13px] font-semibold text-fg-muted`}>
          {t("course.drawer.error")}
          <button type="button" onClick={() => void progress.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </p>
      ) : (
        <>
          <section className={sec}>
            <h4 className={h4}>{t("course.drawer.sections")}</h4>
            {sections.map((s, i) => {
              const lessons = s.lessons ?? [];
              const done = lessons.filter((l) => l.id && items.get(l.id)?.isCompleted).length;
              const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
              return (
                <div key={s.id ?? i} className={srow}>
                  <span className="truncate">{`${i + 1}. ${s.title ?? ""}`}</span>
                  <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-soft"><span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></span>
                  <span className="text-right tabular-nums">{pct}%</span>
                </div>
              );
            })}
          </section>
          {tests.length ? (
            <section className={sec}>
              <h4 className={h4}>{t("course.drawer.tests")}</h4>
              {tests.map((l) => {
                const item = l.id ? items.get(l.id) : undefined;
                return (
                  <div key={l.id} className={srow}>
                    <span className="truncate">{l.title}</span>
                    <span />
                    <span className="text-right tabular-nums">{item?.score !== undefined && item.score !== null ? score(item.score, lang) : "—"}</span>
                  </div>
                );
              })}
            </section>
          ) : null}
        </>
      )}
      <section className={sec}>
        <h4 className={h4}>{t("course.drawer.certificate")}</h4>
        {row.certificate === "PENDING" ? (
          <PendingCertificate courseId={courseId} requestId={row.certificateRequestId} now={now} />
        ) : (
          <span className="flex items-center gap-2 text-[13px]">
            {row.certificate === "ISSUED" ? <LifecycleGlyph lifecycle="LIVE" /> : null}
            <span className={row.certificate === "ISSUED" ? undefined : "text-fg-subtle"}>{t(`course.learners.cert.${row.certificate}`)}</span>
          </span>
        )}
      </section>
    </aside>
  );
}

function PendingCertificate({ courseId, requestId, now }: { courseId: string; requestId: string | null; now: number }) {
  const { t } = useTranslation("studio");
  const pending = usePendingCertificates(courseId);
  const at = pending.data?.find((r) => r.id === requestId)?.requestedAt;
  return (
    <div className="flex items-center gap-2.5 text-[13px]">
      <LifecycleGlyph lifecycle="IN_REVIEW" />
      <span className="flex-1">{at ? t("course.drawer.pending", { when: agoLabel(at, now, t) }) : t("course.drawer.pendingBare")}</span>
      <Link
        to={`${coursePath(courseId, "work")}?kind=c&group=${encodeURIComponent(groupKey("CERTIFICATES", courseId, courseId))}`}
        className={btn("ghost", "sm")}
      >
        {t("course.drawer.openWork")}
      </Link>
    </div>
  );
}
