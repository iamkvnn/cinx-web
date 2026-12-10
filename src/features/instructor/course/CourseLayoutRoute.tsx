import { Link, Navigate, Outlet, useLocation, useParams, useSearchParams } from "react-router";
import { CloudOff, RefreshCw, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { canTeach, useCourseTeam, useInstructorCourse } from "../courses/courses-data";
import { clockTime } from "../lib/studio-format";
import { useNow } from "../lib/use-now";
import { btn } from "../ui/classes";
import { coursePageOf, coursePath, type CourseOutlet } from "./course-context";
import { CourseMenu } from "./CourseMenu";
import { CoursePhoneBar } from "./CoursePhoneBar";

/** Where the old detail page's ?tab= goes now (ui-spec § Routes). */
function oldTabTarget(courseId: string, tab: string) {
  if (tab === "learners") return coursePath(courseId, "learners");
  if (tab === "quizzes") return coursePath(courseId, "quizzes");
  if (tab === "assignments") return `${coursePath(courseId, "work")}?kind=g`;
  if (tab === "engagement") return coursePath(courseId, "work");
  return coursePath(courseId);
}

const blank = "grid justify-items-center gap-2.5 px-6 py-20 text-center [&>svg]:size-10 [&>svg]:text-line-strong";

/**
 * /instructor/courses/:courseId/* (kz-course): loads the course row once, then the course's left menu and the page.
 * Old ?tab= links are redirected; an EDITOR only has Tổng quan and the editor, so the other pages send them back to Tổng quan.
 */
export function CourseLayoutRoute() {
  const { t, i18n } = useTranslation("studio");
  const { courseId = "" } = useParams();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const now = useNow();
  const course = useInstructorCourse(courseId);
  const row = course.data ?? undefined;
  const teach = row ? canTeach(row) : false;
  const team = useCourseTeam(courseId, teach);
  const page = coursePageOf(pathname, courseId);
  // each tab has its own title, "<Tab> · <course>", as the editor's
  usePageTitle(row ? `${page === "edit" ? t("editor.title") : t(`course.menu.${page}`)} · ${row.title}` : t("courses.title"));
  const tab = params.get("tab");
  if (tab && page === "overview") return <Navigate to={oldTabTarget(courseId, tab)} replace />;
  // an EDITOR has Tổng quan and the editor (their one job: the content); the rest go back to Tổng quan
  if (row && row.myRole === "EDITOR" && page !== "overview" && page !== "edit") return <Navigate to={coursePath(courseId)} replace />;

  const folded = page === "work" || page === "edit";
  // below 900px the other pages show their menu as a tab row on top (CoursePhoneBar) and give the 72px back
  const phoneBar = page !== "edit";
  const members = team.data?.filter((m) => m.status === "ACTIVE").length;
  const counts = row && teach ? { waiting: row.waiting ?? undefined, overdue: row.overdue ?? undefined, learners: row.learners ?? undefined, team: members } : {};

  let main;
  if (course.isPending) {
    main = (
      <div aria-busy="true" className="px-7 pb-10 pt-[18px] max-md:px-4">
        <Skeleton className="mb-[18px] h-6 w-60" />
        <div className="grid grid-cols-[minmax(0,1fr)_330px] gap-5 max-[1100px]:grid-cols-1">
          <div className="grid gap-4"><Skeleton className="h-[90px] rounded-xl" /><Skeleton className="h-60 rounded-xl" /><Skeleton className="h-[200px] rounded-xl" /></div>
          <div className="grid content-start gap-4"><Skeleton className="h-[150px] rounded-xl" /><Skeleton className="h-[220px] rounded-xl" /></div>
        </div>
      </div>
    );
  } else if (course.isError || !row) {
    const e = toApiError(course.error);
    const missing = !course.isError || e?.status === 404 || e?.status === 403;
    main = missing ? (
      <div className={blank}>
        <SearchX aria-hidden strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("course.error.notFound")}</b>
        <Link to="/instructor/courses" className={btn("ghost", "md", "mt-1.5")}>{t("course.error.back")}</Link>
      </div>
    ) : (
      <div role="alert" className={blank}>
        <CloudOff aria-hidden strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("course.error.title")}</b>
        <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("course.error.text")}</p>
        <span className="mt-1.5 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => void course.refetch()} className={btn("ghost")}><RefreshCw aria-hidden />{t("common.retry")}</button>
          <Link to="/instructor/courses" className={btn("plain")}>{t("course.error.back")}</Link>
        </span>
        <small className="text-xs font-normal text-fg-subtle">
          {t("courses.error.code", { code: e?.code ?? (e ? `HTTP_${e.status}` : "NETWORK_ERROR"), time: clockTime(new Date(course.errorUpdatedAt || now).toISOString(), i18n.language) })}
        </small>
      </div>
    );
  } else {
    const context: CourseOutlet = { course: row };
    main = <Outlet context={context} />;
  }

  return (
    <div className={cn("grid font-learn [&_p]:font-learn", folded ? "grid-cols-[84px_minmax(0,1fr)]" : "grid-cols-[272px_minmax(0,1fr)]", "max-ed:grid-cols-1", page === "edit" ? "h-[calc(100dvh-var(--studio-header))]" : "h-[calc(100dvh-var(--studio-header)-var(--bottom-offset))]")}>
      {/* below 900px the menu leaves: the editor opens the course pages in a sheet, the other pages show the tab row */}
      <div className="grid min-h-0 max-ed:hidden">
        <CourseMenu course={row} courseId={courseId} active={page} folded={folded} counts={counts} />
      </div>
      <div className={cn("min-h-0 min-w-0", folded && row ? "overflow-hidden" : "overflow-y-auto", phoneBar && "flex flex-col")}>
        {phoneBar ? <CoursePhoneBar course={row} courseId={courseId} active={page} counts={counts} /> : null}
        {phoneBar ? <div className="min-h-0 flex-1">{main}</div> : main}
      </div>
    </div>
  );
}
