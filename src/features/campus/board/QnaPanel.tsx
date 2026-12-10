import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { BookOpen, GraduationCap, Lock, WifiOff } from "lucide-react";
import { CourseQnA } from "@/features/community";
import { cn } from "@/shared/lib/utils";
import type { QuestionDto } from "@/shared/types";
import type { ZoneCourse } from "@/shared/types/campus-board";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { useUnansweredCounts, useZoneCourses } from "../api/board";
import { useBoard } from "./board-store";

interface QnaPanelProps {
  zoneId: string;
  /** The zone's owner: every course is theirs to answer, and each shows what waits for them. */
  host: boolean;
  currentUserId: string | null;
  onAsked: (course: ZoneCourse, question: QuestionDto) => void;
}

/** The zone's courses as a switcher, and the picked course's Q&A, or why the viewer cannot read it yet. */
export function QnaPanel({ zoneId, host, currentUserId, onAsked }: QnaPanelProps) {
  const { t } = useTranslation("campus");
  const courses = useZoneCourses(zoneId);
  const picked = useBoard((s) => s.courseId);
  const setCourse = useBoard((s) => s.setCourse);
  const list = courses.data ?? [];
  const waiting = useUnansweredCounts(list.map((c) => c.courseId), host && courses.isSuccess);
  const open = (c: ZoneCourse) => host || c.enrolled;
  const course = list.find((c) => c.courseId === picked) ?? list.find(open) ?? list[0];
  const chips = useRef<HTMLDivElement>(null);
  // a course picked from a toast may sit past the row's edge on a phone
  const pickedId = course?.courseId;
  useEffect(() => {
    chips.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pickedId]);

  if (courses.isPending) {
    return (
      <div className="grid gap-4" aria-busy="true">
        <div className="flex gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-44 rounded-full" />)}</div>
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-md" />)}
      </div>
    );
  }
  if (courses.isError) {
    return (
      <StateCard tone="error" icon={<WifiOff aria-hidden />} title={t("board.qna.error")} text={t("board.qna.errorText")}
        actions={<Button variant="secondary" onClick={() => void courses.refetch()}>{t("board.qna.retry")}</Button>} />
    );
  }
  if (!course) {
    return <StateCard icon={<GraduationCap aria-hidden />} title={t("board.qna.empty")} text={t("board.qna.emptyText")} />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {list.length > 1 && (
        <div ref={chips} role="group" aria-label={t("board.qna.courses")} className="-mx-1 flex shrink-0 gap-2 overflow-x-auto px-1 pb-1">
          {list.map((c) => {
            const on = c.courseId === course.courseId;
            const count = waiting.get(c.courseId);
            return (
              <Button
                key={c.courseId}
                variant="secondary"
                aria-pressed={on}
                onClick={() => setCourse(c.courseId)}
                className={cn("h-11 max-w-64 shrink-0 gap-2.5 rounded-full py-1 pl-1 pr-3.5 ring-1 ring-line", on && "bg-brand-subtle text-brand ring-2 ring-brand hover:bg-brand-subtle")}
              >
                <Thumb course={c} className="size-9 rounded-full" />
                <span className="truncate text-sm font-bold">{c.title}</span>
                {!open(c) && <><Lock aria-hidden className="text-fg-subtle" /><span className="sr-only">({t("board.qna.notEnrolled")})</span></>}
                {host && !!count && (
                  <Badge tone="warn" size="sm" title={t("board.qna.waiting", { count })}>
                    <span aria-hidden>{count}</span><span className="sr-only">{t("board.qna.waiting", { count })}</span>
                  </Badge>
                )}
              </Button>
            );
          })}
        </div>
      )}
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
        {open(course) ? (
          <CourseQnA key={course.courseId} courseId={course.courseId} currentUserId={currentUserId} compact onAsked={(q) => onAsked(course, q)} />
        ) : (
          <LockedCourse course={course} />
        )}
      </div>
    </div>
  );
}

function Thumb({ course, className }: { course: ZoneCourse; className?: string }) {
  return course.thumbnailUrl ? (
    <img src={course.thumbnailUrl} alt="" loading="lazy" className={cn("shrink-0 bg-soft object-cover", className)} />
  ) : (
    <span aria-hidden className={cn("campus-cover campus-emblem-1 relative grid shrink-0 place-items-center text-white", className)}><BookOpen className="relative" /></span>
  );
}

/** A course the viewer has not enrolled in: its cover, why its Q&A is closed, and the way to the course. */
function LockedCourse({ course }: { course: ZoneCourse }) {
  const { t } = useTranslation("campus");
  return (
    <div className="mx-auto grid max-w-md justify-items-center gap-3 rounded-lg bg-canvas px-6 py-8 text-center">
      <span className="relative">
        <Thumb course={course} className="aspect-video w-56 rounded-md shadow-sm" />
        <span className="absolute -bottom-3 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full bg-ink text-white ring-4 ring-canvas"><Lock aria-hidden className="size-4" /></span>
      </span>
      <h3 className="m-0 mt-3 text-lg font-extrabold leading-snug">{t("board.qna.lockedTitle")}</h3>
      <p className="m-0 text-sm text-fg-muted">{t("board.qna.lockedText", { title: course.title })}</p>
      <Button asChild variant="tactile"><Link to={`/courses/${course.courseId}`}>{t("board.qna.lockedAction")}</Link></Button>
    </div>
  );
}
