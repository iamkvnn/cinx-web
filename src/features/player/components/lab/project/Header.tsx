import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, CircleCheck, Target } from "lucide-react";
import type { JourneyLesson } from "@/features/catalog/components/course/course-model";
import type { LabProjectView } from "@/shared/types/lab-project";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { Eyebrow } from "../a/shared";
import { score1 } from "../a/format";

interface HeaderProps {
  lesson: JourneyLesson;
  chapterSize: number;
  view: Pick<LabProjectView, "passed" | "bestScore" | "passScore">;
  slim: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  nextTitle?: string;
}

/** The lesson head above the workspace, as phase A's: where you are, the goal or the pass, previous and next. */
export function ProjectHeader({ lesson, chapterSize, view, slim, onPrev, onNext, nextTitle }: HeaderProps) {
  const { t } = useTranslation("player");
  return (
    <header className={cn("flex items-end gap-4 transition-[padding] duration-slow ease-standard motion-reduce:transition-none", slim && "pl-8")}>
      <div className="min-w-0 flex-1">
        <Eyebrow lesson={lesson} chapterSize={chapterSize} />
        <h1 className="m-0 mt-1 truncate text-2xl font-extrabold leading-tight tracking-tight text-fg">{lesson.title}</h1>
      </div>
      {view.passed ? (
        <Badge tone="ok" className="h-7 px-2.5 text-sm"><CircleCheck aria-hidden />{t("lab.workspace.passedScore", { score: score1(view.bestScore ?? 10) })}</Badge>
      ) : (
        <span className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-fg-muted"><Target aria-hidden className="size-4 text-brand" />{t("lab.workspace.goal", { score: view.passScore })}</span>
      )}
      <div className="flex items-center gap-1.5">
        <Tooltip content={t("lab.nav.prev")}><Button variant="secondary" size="iconSm" aria-label={t("lab.nav.prev")} onClick={onPrev} disabled={!onPrev}><ChevronLeft aria-hidden /></Button></Tooltip>
        <Tooltip content={nextTitle ? t("lab.nav.nextTitled", { title: nextTitle }) : t("lab.nav.next")}><Button variant="secondary" size="iconSm" aria-label={t("lab.nav.next")} onClick={onNext} disabled={!onNext}><ChevronRight aria-hidden /></Button></Tooltip>
      </div>
    </header>
  );
}
