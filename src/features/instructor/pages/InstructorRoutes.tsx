import { useLayoutEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { CertificatesPage } from "@/features/instructor/certificates/CertificatesPage";
import { CourseLayoutRoute } from "@/features/instructor/course/CourseLayoutRoute";
import { CourseLearnersPage } from "@/features/instructor/course/learners/CourseLearnersPage";
import { CourseOverviewPage } from "@/features/instructor/course/overview/CourseOverviewPage";
import { CourseQuizzesPage } from "@/features/instructor/course/quizzes/CourseQuizzesPage";
import { CourseSettingsPage } from "@/features/instructor/course/settings/CourseSettingsPage";
import { CourseTeamPage } from "@/features/instructor/course/team/CourseTeamPage";
import { CourseWorkPage } from "@/features/instructor/course/work/CourseWorkPage";
import { CoursesPage } from "@/features/instructor/courses/CoursesPage";
import { EditorPage } from "@/features/instructor/editor/EditorPage";
import { CreateCourseGate, CreateCourseRedirect, EditCourseRedirect } from "@/features/instructor/editor/EditorRoutes";
import { InboxDonePage } from "@/features/instructor/inbox/InboxDonePage";
import { InboxPage } from "@/features/instructor/inbox/InboxPage";
import { NotificationsPage } from "@/features/instructor/notifications/NotificationsPage";
import { ProfileEditPage } from "@/features/instructor/profile/ProfileEditPage";
import { useInboxSummary } from "@/features/instructor/lib/studio-keys";
import { StudioOverviewPage } from "@/features/instructor/overview/StudioOverviewPage";
import { StudioShell, type StudioTab } from "@/features/instructor/shell/StudioShell";
import { CampusStudioPage } from "@/features/instructor/campus/CampusStudioPage";

function studioTab(pathname: string): StudioTab | null {
  if (pathname.startsWith("/instructor/dashboard")) return "overview";
  if (pathname.startsWith("/instructor/courses")) return "courses";
  if (pathname.startsWith("/instructor/inbox")) return "inbox";
  if (pathname.startsWith("/instructor/certificates")) return "certificates";
  if (pathname.startsWith("/instructor/campus")) return "campus";
  return null;
}

/**
 * Layout for /instructor/** (role-guarded by RequireRole in the router): the studio's two-tier nav, full width.
 * Tổng quan, Hộp việc, Khoá học (the course editor included), Chứng chỉ, Thông báo and Hồ sơ are built for it; the pages not redesigned
 * yet keep their old look inside a padded frame.
 */
export function StudioLayoutRoute() {
  const { pathname } = useLocation();
  // on <html>, not on the shell, so dialogs and toasts portaled to <body> get the studio scope too
  useLayoutEffect(() => {
    document.documentElement.dataset.area = "studio";
    return () => {
      delete document.documentElement.dataset.area;
    };
  }, []);
  const summary = useInboxSummary();
  const s = summary.data;
  const active = studioTab(pathname);
  const bare = active === "overview" || active === "inbox" || active === "courses" || active === "certificates" || active === "campus" || pathname.startsWith("/instructor/profile") || pathname.startsWith("/instructor/notifications");
  return (
    <StudioShell active={active} counts={s ? { courses: s.courses, waiting: s.waiting, overdue: s.overdue, certificates: s.pendingCertificates } : undefined}>
      {bare ? <Outlet /> : <div className="instructor-shell px-4 py-5 font-sans text-fg antialiased sm:px-6 md:px-7 md:py-6"><Outlet /></div>}
    </StudioShell>
  );
}

// ── Tổng quan, Hộp việc ─────────────────────────────────────────────────

export function InstructorDashboardRoute() {
  return <StudioOverviewPage />;
}

export function InstructorInboxRoute() {
  return <InboxPage />;
}

export function InstructorInboxDoneRoute() {
  return <InboxDonePage />;
}

// ── courses ──────────────────────────────────────────────────────────────

/** The list, and "Tạo khoá học mới" over it while the URL says ?new=1. */
export function InstructorCoursesRoute() {
  return (
    <>
      <CoursesPage />
      <CreateCourseGate />
    </>
  );
}

/** The old create and edit links: they only redirect (the editor replaced the wizard). */
export function InstructorCourseCreateRoute() {
  return <CreateCourseRedirect />;
}

export function InstructorCourseEditRoute() {
  return <EditCourseRedirect />;
}

/** /instructor/courses/:courseId/edit: the workspace, inside the course layout with its menu folded. */
export function InstructorCourseEditorRoute() {
  return <EditorPage />;
}

// ── one course (/instructor/courses/:courseId/*) ─────────────────────────

export function InstructorCourseLayoutRoute() {
  return <CourseLayoutRoute />;
}

export function InstructorCourseOverviewRoute() {
  return <CourseOverviewPage />;
}

export function InstructorCourseWorkRoute() {
  return <CourseWorkPage />;
}

export function InstructorCourseLearnersRoute() {
  return <CourseLearnersPage />;
}

export function InstructorCourseQuizzesRoute() {
  return <CourseQuizzesPage />;
}

export function InstructorCourseTeamRoute() {
  return <CourseTeamPage />;
}

export function InstructorCourseSettingsRoute() {
  return <CourseSettingsPage />;
}

// ── certificates, notifications, profile ────────────────────────────────

export function InstructorCertificatesRoute() {
  return <CertificatesPage />;
}

export function InstructorCampusRoute() {
  return <CampusStudioPage />;
}

export function InstructorNotificationsRoute() {
  return <NotificationsPage />;
}

export function InstructorProfileRoute() {
  return <ProfileEditPage />;
}
