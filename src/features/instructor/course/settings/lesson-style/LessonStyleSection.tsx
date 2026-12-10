import { Link, useNavigate } from "react-router";
import { ChevronRight, History, LoaderCircle, Palette, RefreshCw, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { useFrameScenes } from "../../../companion/style/frames";
import { StyleFramePair } from "../../../companion/style/StyleFrames";
import { canChangeStyle, useCourseStyle, useSaveCourseStyle } from "../../../companion/style/queries";
import { btn } from "../../../ui/classes";
import { coursePath } from "../../course-context";
import { PartsPicker } from "./PartsPicker";

/**
 * "Giao diện bài giảng" of the course settings (UC-AIS-03, 06): how the course's lessons look now, where that came from,
 * and the lessons built on an older version. OWNER and MANAGER change it; an EDITOR only reads (BR-AIS-04).
 */
export function LessonStyleSection({ course }: { course: Pick<InstructorCourseRow, "id" | "title" | "myRole"> }) {
  const { t } = useTranslation("assistant");
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.addToast);
  const query = useCourseStyle(course.id);
  const save = useSaveCourseStyle(course.id);
  const scenes = useFrameScenes(undefined);
  const data = query.data;
  const may = canChangeStyle(course.myRole);

  const change = () => {
    // the editor's column types the request into its composer, ready to send
    void navigate(coursePath(course.id, "edit"), { state: { ask: t("lessonStyle.settings.askChange") } });
  };
  const useDefault = () =>
    save.mutate({ source: "DEFAULT" }, {
      onSuccess: () => addToast(t("lessonStyle.settings.defaultSaved"), "success"),
      onError: () => addToast(t("lessonStyle.saveFailed"), "error"),
    });

  return (
    <section className="border-b border-line py-5">
      <h2 className="m-0 mb-1 text-base font-semibold leading-snug">{t("lessonStyle.settings.title")}</h2>
      <p className="m-0 mb-3.5 text-sm font-normal leading-normal text-fg-subtle">{t("lessonStyle.settings.lead")}</p>
      {query.isPending ? (
        <div aria-busy className="grid max-w-xl grid-cols-2 gap-3"><Skeleton className="aspect-video rounded-md" /><Skeleton className="aspect-video rounded-md" /></div>
      ) : query.isError || !data ? (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2.5 text-sm font-semibold text-fg-muted">
          {t("lessonStyle.settings.error")}
          <button type="button" onClick={() => void query.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("lessonStyle.settings.retry")}</button>
        </p>
      ) : (
        <div className="grid gap-3.5">
          <div className="grid max-w-xl grid-cols-2 gap-3">
            <StyleFramePair style={data.style} assets={data.assets} scenes={scenes} lessonTitle={course.title} />
          </div>
          <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted [&_svg]:size-3.5 [&_svg]:text-fg-subtle">
            <Palette aria-hidden />
            <b className="font-semibold text-fg">{t(`lessonStyle.settings.source.${data.source}`)}</b>
            <span aria-hidden>·</span>
            <span className="tabular-nums">{t("lessonStyle.settings.version", { n: data.version })}</span>
          </p>
          {data.source !== "TEMPLATE" && "palette" in data.style ? (
            <PartsPicker courseId={course.id} style={data.style} assets={data.assets} scenes={scenes} lessonTitle={course.title} may={may} />
          ) : null}
          {may ? (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={change} className={btn("ghost")}><Palette aria-hidden />{t("lessonStyle.settings.change")}</button>
              {data.source !== "DEFAULT" ? (
                <button type="button" disabled={save.isPending} onClick={useDefault} className={btn("plain")}>
                  {save.isPending ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <RotateCcw aria-hidden />}
                  {t("lessonStyle.settings.useDefault")}
                </button>
              ) : null}
            </div>
          ) : (
            <p className="m-0 text-sm leading-relaxed text-fg-muted">{t("lessonStyle.locked")}</p>
          )}
          {data.outdatedLessons.length > 0 ? (
            <div>
              <p className="m-0 mb-2 flex items-center gap-1.5 text-sm font-semibold text-fg [&_svg]:size-3.5 [&_svg]:text-warn-strong"><History aria-hidden />{t("lessonStyle.settings.outdated", { count: data.outdatedLessons.length })}</p>
              <ul className="m-0 flex max-w-xl list-none flex-col overflow-hidden rounded-lg bg-canvas p-0 divide-inset-3 [--divide-end:0.75rem]">
                {data.outdatedLessons.map((lesson) => (
                  <li key={lesson.lessonId}>
                    <Link to={`${coursePath(course.id, "edit")}?lesson=${lesson.lessonId}`} className="flex min-h-10 items-center gap-2 px-3 text-sm text-fg hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 [&_svg]:size-3.5 [&_svg]:text-fg-subtle">
                      <span className="min-w-0 flex-1 truncate">{lesson.title}</span>
                      <ChevronRight aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
