import { useEffect, useRef, useState } from "react";
import { CloudOff, Hourglass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { toApiError } from "@/shared/api/errors";
import type { LabLessonProps } from "./props";
import { useLab } from "./use-lab";
import { PhoneLab } from "./a/PhoneLab";
import { Eyebrow } from "./a/shared";
import { Workspace } from "./a/Workspace";
import "./a/lab-a.css";

/**
 * The LAB lesson screen, "IDE gọn": the statement, the editor and a console that shows each attempt as a run
 * (queued → running → done) whose cases settle one by one. Wide screens only write code; below `lg` it reads.
 */
export function LabA(props: LabLessonProps) {
  const { t } = useTranslation("player");
  const { lessonId, onPassed, wide, slim, setSlim } = props;
  const lab = useLab(lessonId, onPassed);
  const [now] = useState(() => Date.now());

  // the IDE wants the room: fold the outline once when the lab opens (never unfold it)
  const folded = useRef(false);
  useEffect(() => {
    if (folded.current || !wide) return;
    folded.current = true;
    if (!slim) setSlim(true);
  }, [wide, slim, setSlim]);

  const view = lab.view.data;
  if (lab.view.isPending) return <LabSkeleton wide={wide} />;
  // a 404 is a lab the instructor has not released yet
  if (lab.view.isError && toApiError(lab.view.error)?.status === 404) {
    return (
      <div className="flex flex-col gap-4 pt-4">
        <header className="flex flex-col gap-1">
          <Eyebrow lesson={props.lesson} chapterSize={props.chapterSize} />
          <h1 className="m-0 text-2xl font-extrabold leading-tight tracking-tight text-fg">{props.lesson.title}</h1>
        </header>
        <StateCard
          framed
          icon={<Hourglass aria-hidden />}
          title={t("lab.state.notReleased.title")}
          text={t("lab.state.notReleased.text")}
        />
      </div>
    );
  }
  if (lab.view.isError || !view) {
    return (
      <StateCard
        framed
        tone="error"
        icon={<CloudOff aria-hidden />}
        title={t("lab.state.loadError.title")}
        text={t("lab.state.loadError.text")}
        actions={<Button variant="secondary" onClick={() => void lab.view.refetch()} loading={lab.view.isFetching}>{t("lab.retry")}</Button>}
        className={wide ? "mt-10" : "mt-4"}
      />
    );
  }
  if (!wide) return <PhoneLab view={view} history={lab.attempts.data ?? []} lesson={props.lesson} chapterSize={props.chapterSize} now={now} />;
  return <Workspace {...props} lab={lab} view={view} now={now} />;
}

export function LabSkeleton({ wide }: { wide: boolean }) {
  if (!wide) {
    return (
      <div aria-busy className="flex flex-col gap-3 pt-4">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-7 w-4/5" />
        <Skeleton className="h-28 rounded-lg" />
        <Skeleton className="h-80 rounded-lg" />
      </div>
    );
  }
  return (
    <div aria-busy className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 pl-8"><Skeleton className="h-3 w-48" /><Skeleton className="h-7 w-96" /></div>
      <div className="flex gap-2" style={{ height: "max(34rem, calc(100dvh - 13.75rem))" }}>
        <div className="flex w-2/5 flex-col gap-3 rounded-lg bg-surface p-5 shadow-sm">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-11/12" /><Skeleton className="h-3 w-4/5" />
          <Skeleton className="mt-3 h-3 w-full" /><Skeleton className="h-3 w-3/4" />
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-1 flex-col gap-2.5 rounded-lg bg-surface p-4 shadow-sm">
            {[70, 55, 82, 40, 64, 30, 76].map((w, i) => <Skeleton key={i} className="h-3" style={{ width: `${w}%` }} />)}
          </div>
          <div className="h-2/5 rounded-lg bg-surface shadow-sm" />
        </div>
      </div>
    </div>
  );
}
