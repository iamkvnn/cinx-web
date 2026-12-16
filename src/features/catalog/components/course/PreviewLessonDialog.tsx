import { useQuery } from "@tanstack/react-query";
import { CirclePlay, Loader2, Lock, RefreshCw, ShoppingCart, X } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { ArticleLessonApi, VideoLessonApi } from "@/shared/api/endpoints/course-api";
import { formatVnd } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import type { CourseResponse } from "@/shared/types";
import { CourseDialog } from "./CourseDialog";
import type { JourneyLesson } from "./course-model";
import { coursePricing } from "@/shared/lib/course-pricing";

interface PreviewLessonDialogProps {
  course: CourseResponse;
  lessons: JourneyLesson[];
  firstLocked: JourneyLesson | null;
  remaining: number;
  openId: string;
  busy?: boolean;
  /** Hidden when the lesson is already in the cart */
  canAdd: boolean;
  onOpenChange: (lessonId: string | null) => void;
  onAddToCart: () => void;
}

/** Plays a preview lesson without buying (D32); the other previews on the right, buying one tap away. */
export function PreviewLessonDialog({ course, lessons, firstLocked, remaining, openId, busy, canAdd, onOpenChange, onAddToCart }: PreviewLessonDialogProps) {
  const { t } = useTranslation("course");
  const lesson = lessons.find((l) => l.id === openId) ?? lessons[0];
  const courseId = course.id ?? "";
  const content = useQuery({
    queryKey: ["courses", courseId, "preview", lesson?.id],
    enabled: Boolean(lesson),
    queryFn: async ({ signal }) => {
      const target = lesson!;
      if (target.kind === "ARTICLE") {
        const res = await ArticleLessonApi.getArticleByLessonId(courseId, target.id, { auth: "optional", signal });
        return { kind: "article" as const, url: res.data?.articleUrl };
      }
      const res = await VideoLessonApi.getVideoByLessonId(courseId, target.id, { auth: "optional", signal });
      return { kind: "video" as const, url: res.data?.videoUrl };
    },
    retry: 1,
  });
  if (!lesson) return null;
  const pricing = coursePricing(course);

  return (
    <CourseDialog labelledBy="preview-title" onClose={() => onOpenChange(null)} className="w-[1080px] overflow-hidden rounded-[26px] bg-ink text-white shadow-[0_40px_80px_rgba(0,0,0,.5)]">
      <div className="flex items-center gap-3 px-5 py-4">
        <div className="min-w-0">
          <small className="text-[11px] font-extrabold tracking-[.05em] text-pop">{t("preview.eyebrow")}</small>
          <h2 id="preview-title" className="m-0 mt-1.5 text-xl font-extrabold leading-snug">{lesson.title}</h2>
        </div>
        <button type="button" onClick={() => onOpenChange(null)} aria-label={t("preview.close")} className="ml-auto grid size-[38px] shrink-0 place-items-center rounded-[11px] bg-white/10 text-white hover:bg-white/15">
          <X aria-hidden className="size-[18px]" />
        </button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_300px] max-md:grid-cols-1">
        <div className="relative grid aspect-video place-items-center bg-black">
          {content.isPending ? (
            <Loader2 aria-hidden className="size-8 animate-spin text-white/70" />
          ) : content.isError || !content.data?.url ? (
            <div role="alert" className="flex flex-col items-center gap-3 text-center">
              <b className="text-base font-extrabold">{t("preview.failed")}</b>
              <button type="button" onClick={() => content.refetch()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-bold hover:bg-white/15">
                <RefreshCw aria-hidden className="size-4" />{t("common:state.retry")}
              </button>
            </div>
          ) : content.data.kind === "video" ? (
            <video key={lesson.id} src={content.data.url} controls autoPlay playsInline className="size-full bg-black object-contain">
              <track kind="captions" />
            </video>
          ) : (
            <iframe key={lesson.id} src={content.data.url} title={lesson.title} className="size-full border-0 bg-white" />
          )}
        </div>

        <div className="flex flex-col gap-1 border-l border-white/10 p-3 max-md:border-l-0 max-md:border-t">
          <b className="px-2 pb-1 pt-1.5 text-[11.5px] font-extrabold tracking-[.04em] text-white/60">{t("preview.list")}</b>
          {lessons.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenChange(item.id)}
              aria-current={item.id === lesson.id}
              className={cn(
                "flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-bold leading-snug text-white hover:bg-white/10",
                item.id === lesson.id && "shadow-[inset_0_0_0_1.5px_var(--color-pop)]",
              )}
            >
              <CirclePlay aria-hidden className="mt-px size-4 shrink-0 text-pop" />
              <span>{item.title}<small className="block text-xs font-semibold text-white/55">{[item.chapterTitle, item.minutes ? t("journey.minutes", { m: item.minutes }) : null].filter(Boolean).join(" · ")}</small></span>
            </button>
          ))}
          {firstLocked ? (
            <>
              <b className="mt-2 px-2 pb-1 pt-1.5 text-[11.5px] font-extrabold tracking-[.04em] text-white/60">{t("preview.after")}</b>
              <span className="flex items-start gap-2.5 px-2.5 py-2 text-[13px] font-bold leading-snug text-white/60">
                <Lock aria-hidden className="mt-px size-4 shrink-0" />
                <span>{firstLocked.title}<small className="block text-xs font-semibold">{[firstLocked.chapterTitle, firstLocked.minutes ? t("journey.minutes", { m: firstLocked.minutes }) : null].filter(Boolean).join(" · ")}</small></span>
              </span>
            </>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-white/10 px-5 py-4">
        <span className="text-sm font-semibold text-white/75">
          <Trans t={t} i18nKey="preview.footer" values={{ r: remaining }} components={{ b: <b className="text-white" /> }} />
        </span>
        <span className="flex-1" />
        <span className="flex items-baseline gap-2.5">
          <b className="text-[22px] font-extrabold">{formatVnd(pricing.effective)}</b>
          {pricing.original != null ? <s className="text-sm font-semibold text-white/55">{formatVnd(pricing.original)}</s> : null}
        </span>
        {canAdd ? (
          <button
            type="button"
            disabled={busy}
            onClick={onAddToCart}
            className="tactile inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60"
          >
            <ShoppingCart aria-hidden className="size-4" />{t("bar.add")}
          </button>
        ) : null}
      </div>
    </CourseDialog>
  );
}
