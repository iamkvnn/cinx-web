import { Link } from "react-router";
import { ExternalLink, PenLine, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { agoLabel } from "../../lib/studio-format";
import { useNow } from "../../lib/use-now";
import { btn } from "../../ui/classes";
import { lessonsLabel } from "../../courses/course-format";

/** An EDITOR's Tổng quan (kz-course ?editor): what the role does, and the way into the editor. */
export function EditorOverview({ course }: { course: InstructorCourseRow }) {
  const { t } = useTranslation("studio");
  const now = useNow();
  return (
    <div className="px-7 pb-10 pt-[18px] max-md:px-4">
      <h1 className="m-0 mb-[18px] text-[22px] font-bold leading-tight">{t("course.menu.overview")}</h1>
      <div className="grid justify-items-center gap-2.5 px-6 pb-20 pt-10 text-center">
        <PenLine aria-hidden className="size-10 text-line-strong" strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("course.editor.title")}</b>
        <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("course.editor.text", { owner: course.ownerName ?? "—" })}</p>
        <span className="mt-1.5 flex flex-wrap justify-center gap-2">
          <Link to={`/instructor/courses/edit/${course.id}`} className={btn("primary")}><Pencil aria-hidden />{t("course.editor.edit")}</Link>
          <a href={`/courses/${course.id}`} target="_blank" rel="noreferrer" className={btn("ghost")}><ExternalLink aria-hidden />{t("course.overview.preview")}</a>
        </span>
        <small className="text-xs font-normal text-fg-subtle">{t("course.editor.meta", { lessons: lessonsLabel(course, t), when: agoLabel(course.updatedAt, now, t) })}</small>
      </div>
    </div>
  );
}
