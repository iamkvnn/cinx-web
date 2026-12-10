import { Link } from "react-router";
import { Archive, ArchiveRestore, ArrowRight, EllipsisVertical, ExternalLink, Pencil, Send, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import type { LifecycleAction } from "./course-actions";
import { canTeach, deleteBlock } from "./courses-data";

interface CourseRowMenuProps {
  course: InstructorCourseRow;
  onAction: (action: LifecycleAction, course: InstructorCourseRow) => void;
  className?: string;
}

const item = "h-[34px] gap-2.5 rounded-[7px] px-2.5 py-0 font-learn text-[13px] font-semibold text-fg focus:bg-soft focus:text-fg [&_svg]:size-[15px] [&_svg]:text-fg-muted";

/**
 * The row's ⋯ (ky-courses ?menu). Radix gives the menu keyboard: arrows, Home/End, Esc, focus back on the trigger.
 * What it offers follows the lifecycle and the caller's role (MANAGER+ submits and withdraws, the owner archives and
 * deletes a draft that was never on sale).
 */
export function CourseRowMenu({ course, onAction, className }: CourseRowMenuProps) {
  const { t } = useTranslation("studio");
  const teach = canTeach(course);
  const owner = course.myRole === "OWNER";
  const l = course.lifecycle;
  const canSubmit = teach && (l === "DRAFT" || l === "NEEDS_FIX" || (l === "LIVE" && course.hasPendingChanges));
  const canDelete = owner && deleteBlock(course) === null;

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={t("courses.hover.more")}
        title={t("courses.hover.more")}
        className={cn("grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 data-[state=open]:bg-soft [&_svg]:size-[17px]", className)}
      >
        <EllipsisVertical aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[240px] rounded-[10px] border-line p-1.5 font-learn">
        <DropdownMenuItem asChild className={item}>
          <Link to={`/instructor/courses/${course.id}`}><ArrowRight aria-hidden />{t("courses.menu.open")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <Link to={`/instructor/courses/edit/${course.id}`}><Pencil aria-hidden />{t("courses.menu.edit")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className={item}>
          <a href={`/courses/${course.id}`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />{t("courses.menu.preview")}</a>
        </DropdownMenuItem>
        {canSubmit ? (
          <DropdownMenuItem className={item} onSelect={() => onAction("submit", course)}><Send aria-hidden />{t("courses.menu.submit")}</DropdownMenuItem>
        ) : null}
        {teach && l === "IN_REVIEW" ? (
          <DropdownMenuItem className={item} onSelect={() => onAction("withdraw", course)}><Undo2 aria-hidden />{t("courses.menu.withdraw")}</DropdownMenuItem>
        ) : null}
        {owner && l === "LIVE" ? (
          <DropdownMenuItem className={item} onSelect={() => onAction("archive", course)}><Archive aria-hidden />{t("courses.menu.archive")}</DropdownMenuItem>
        ) : null}
        {owner && l === "ARCHIVED" ? (
          <DropdownMenuItem className={item} onSelect={() => onAction("unarchive", course)}><ArchiveRestore aria-hidden />{t("courses.menu.unarchive")}</DropdownMenuItem>
        ) : null}
        {canDelete ? (
          <>
            <DropdownMenuSeparator className="mx-0.5 my-1.5 h-px bg-line" />
            <DropdownMenuItem className={cn(item, "text-bad focus:text-bad [&_svg]:text-bad")} onSelect={() => onAction("delete", course)}>
              <Trash2 aria-hidden />
              {t("courses.menu.delete")}
            </DropdownMenuItem>
            <small className="block px-2.5 pb-1.5 pl-[35px] text-[11.5px] font-medium leading-snug text-fg-subtle">{t("courses.menu.deleteHint")}</small>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
