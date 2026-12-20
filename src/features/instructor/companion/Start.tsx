import { ArrowRight, FileText, ListChecks, Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMyOwlOutfit } from "@/features/owl";
import { OwlAvatar as BareOwl, type OwlState } from "@/shared/ui/learn/OwlAvatar";
import { missingIds } from "../editor/editor-model";
import { useCompanionCourse } from "./use-course";

/** The user's owl, dressed as in the chat (`AgentChat`). */
function OwlAvatar({ size, state }: { size: number; state?: OwlState }) {
  const outfit = useMyOwlOutfit();
  return <BareOwl size={size} state={state} outfit={outfit} />;
}

/** The thread's empty state: what CozX does, and three things to start with, drawn from this course. */
export function Start({ courseId, onAsk }: { courseId: string; onAsk: (text: string, lessonId?: string) => void }) {
  const { t } = useTranslation("studio");
  const { lessons, readiness, openLesson } = useCompanionCourse(courseId);
  const missing = missingIds(readiness);
  const video = lessons.find((l) => l.type === "VIDEO" && missing.has(l.id));
  const reading = lessons.find((l) => l.type === "ARTICLE" && missing.has(l.id));
  const asks: { icon: typeof Video; title: string; text: string; go: () => void }[] = [
    ...(video ? [{ icon: Video, title: t("companion.start.video"), text: t("companion.start.videoText", { title: video.title, chapter: video.sectionTitle }), go: () => { openLesson(video.id); onAsk(t("companion.ask.video", { title: video.title }), video.id); } }] : []),
    { icon: ListChecks, title: t("companion.start.chapter"), text: t("companion.start.chapterText"), go: () => onAsk(t("companion.ask.chapter")) },
    ...(reading ? [{ icon: FileText, title: t("companion.start.reading"), text: t("companion.start.readingText", { title: reading.title }), go: () => { openLesson(reading.id); onAsk(t("companion.ask.reading", { title: reading.title }), reading.id); } }] : []),
  ];
  return (
    <div className="my-auto flex flex-col items-center gap-2 py-4 text-center">
      <OwlAvatar size={56} />
      <b className="mt-1 text-lg font-extrabold">{t("companion.start.title")}</b>
      <p className="m-0 max-w-80 text-sm leading-relaxed text-fg-muted">{t("companion.start.text")}</p>
      <div className="mt-3 flex w-full flex-col gap-2 text-left">
        {asks.map((ask) => (
          <button key={ask.title} type="button" onClick={ask.go} className="group flex items-start gap-3 text-left rounded-xl bg-surface px-3.5 py-3 shadow-xs ring-1 ring-line transition-[box-shadow,background-color] duration-fast hover:bg-canvas hover:ring-brand/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-ai-subtle text-ai [&_svg]:size-4"><ask.icon /></span>
            <span className="min-w-0 flex-1">
              <b className="block text-sm font-bold text-fg">{ask.title}</b>
              <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-fg-muted">{ask.text}</span>
            </span>
            <ArrowRight aria-hidden className="mt-1 size-4 shrink-0 text-fg-subtle transition-transform duration-fast group-hover:translate-x-0.5 group-hover:text-brand" />
          </button>
        ))}
      </div>
    </div>
  );
}
