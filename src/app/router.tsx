import type React from "react";
import { createBrowserRouter, Navigate } from "react-router";
import { GuestOnly } from "@/features/auth/pages/GuestOnly";
import { OnboardingPage } from "@/features/auth/pages/OnboardingPage";
import type * as InstructorRoutes from "@/features/instructor/pages/InstructorRoutes";
import { NotFoundPage } from "@/shared/components/NotFoundPage";
import { RouteErrorPage } from "@/shared/components/RouteErrorPage";
import { followNavDirection } from "@/shared/lib/view-transition";
import { RequireAuth } from "./guards/RequireAuth";
import { RequireRole } from "./guards/RequireRole";
import { RequireSession } from "./guards/RequireSession";
import { RootLayout } from "./layouts/RootLayout";
import { LearningPathRedirect, ThankYouRedirect, WatchRedirect } from "./redirects";

/** Route-level code splitting: each screen is its own chunk, loaded on first visit. */
const page = <M,>(load: () => Promise<M>, pick: (m: M) => React.ComponentType) => ({
  lazy: async () => ({ Component: pick(await load()) }),
});

/** The instructor area is one chunk: its screens share most of their code. */
const instructor = (pick: (m: typeof InstructorRoutes) => React.ComponentType) =>
  page(() => import("@/features/instructor/pages/InstructorRoutes"), pick);

export const router = createBrowserRouter([
  // the payment bridge into the mobile app: public, and outside RootLayout so no dock or owl is drawn
  { path: "/payment/app-return", ...page(() => import("@/features/checkout/pages/AppReturnPage"), (m) => m.AppReturnPage), errorElement: <RouteErrorPage /> },
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      // --- public -----------------------------------------------------------
      { path: "/", ...page(() => import("@/features/catalog/pages/HomePage"), (m) => m.HomePage) },
      { path: "/courses", ...page(() => import("@/features/catalog/components/courses/CoursesPage"), (m) => m.CoursesPage) },
      { path: "/courses/:courseId", ...page(() => import("@/features/catalog/pages/CourseDetailRoute"), (m) => m.CourseDetailRoute) },
      { path: "/courses/:courseId/watch", element: <WatchRedirect /> },
      { path: "/instructors/:instructorId", ...page(() => import("@/features/instructors/pages/InstructorPublicRoute"), (m) => m.InstructorPublicRoute) },
      { path: "/paths/:pathId", ...page(() => import("@/features/catalog/pages/PathPage"), (m) => m.PathPage) },
      { path: "/plans", ...page(() => import("@/features/plans/pages/PlansRoute"), (m) => m.PlansRoute) },
      { path: "/teach", ...page(() => import("@/features/teach/pages/TeachRoute"), (m) => m.TeachRoute) },
      { path: "/policies", ...page(() => import("@/features/policies/pages/PoliciesIndexRoute"), (m) => m.PoliciesIndexRoute) },
      { path: "/policies/:slug", ...page(() => import("@/features/policies/pages/PolicyDetailRoute"), (m) => m.PolicyDetailRoute) },

      // --- auth (the app's own screens; /forgot-password also serves a signed-in "Đặt mật khẩu") -----------
      {
        element: <GuestOnly />,
        children: [
          { path: "/login", ...page(() => import("@/features/auth/pages/LoginPage"), (m) => m.LoginPage) },
          { path: "/login/mfa", ...page(() => import("@/features/auth/pages/MfaPage"), (m) => m.MfaPage) },
          { path: "/register", ...page(() => import("@/features/auth/pages/RegisterPage"), (m) => m.RegisterPage) },
          { path: "/verify-email", ...page(() => import("@/features/auth/pages/VerifyEmailPage"), (m) => m.VerifyEmailPage) },
        ],
      },
      { path: "/forgot-password", ...page(() => import("@/features/auth/pages/ForgotPasswordPage"), (m) => m.ForgotPasswordPage) },
      { element: <RequireSession />, children: [{ path: "/onboarding", element: <OnboardingPage /> }] },

      // --- signed in ---------------------------------------------------------
      {
        element: <RequireAuth />,
        children: [
          { path: "/cart", ...page(() => import("@/features/cart/pages/CartPage"), (m) => m.CartPage) },
          { path: "/checkout", ...page(() => import("@/features/checkout/pages/CheckoutPage"), (m) => m.CheckoutPage) },
          { path: "/orders/:orderId", ...page(() => import("@/features/checkout/pages/OrderPage"), (m) => m.OrderPage) },
          { path: "/payment/cancel", ...page(() => import("@/features/checkout/pages/PaymentCancelPage"), (m) => m.PaymentCancelPage) },
          { path: "/checkouts/thank-you/:orderId", element: <ThankYouRedirect /> },
          { path: "/week", ...page(() => import("@/features/catalog/pages/HomePage"), (m) => m.WeekHome) },
          { path: "/review", ...page(() => import("@/features/review/pages/ReviewPage"), (m) => m.ReviewPage) },
          { path: "/my-learning", ...page(() => import("@/features/my-learning/pages/MyLearningPage"), (m) => m.MyLearningPage) },
          { path: "/learning/:courseId", ...page(() => import("@/features/learning/pages/LearningRoute"), (m) => m.LearningRoute) },
          { path: "/learning-paths", ...page(() => import("@/features/paths/pages/LearningPathsPage"), (m) => m.LearningPathsPage) },
          { path: "/learning-paths/new", ...page(() => import("@/features/paths/pages/NewPathRoute"), (m) => m.NewPathRoute) },
          { path: "/learning-paths/workspace/:sessionId", ...page(() => import("@/features/paths/pages/PathWorkspacePage"), (m) => m.PathWorkspacePage) },
          { path: "/learning-paths/create", element: <Navigate to="/learning-paths/new?start=ai" replace /> },
          { path: "/learning-paths/:id", element: <LearningPathRedirect /> },
          // the assistant is part of the path workspace now ("Gộp vào workspace")
          { path: "/ai-assistant", element: <Navigate to="/learning-paths/new?start=ai" replace /> },
          { path: "/user-profile", ...page(() => import("@/features/profile/pages/ProfilePage"), (m) => m.ProfilePage) },
          { path: "/campus", ...page(() => import("@/features/campus/pages/CampusRoute"), (m) => m.CampusRoute) },

          // --- instructor -----------------------------------------------------
          {
            path: "/instructor",
            element: <RequireRole anyOf={["INSTRUCTOR"]} />,
            children: [
              {
                ...instructor((m) => m.StudioLayoutRoute),
                children: [
                  { index: true, element: <Navigate to="/instructor/dashboard" replace /> },
                  { path: "dashboard", ...instructor((m) => m.InstructorDashboardRoute) },
                  { path: "inbox", ...instructor((m) => m.InstructorInboxRoute) },
                  { path: "inbox/done", ...instructor((m) => m.InstructorInboxDoneRoute) },
                  { path: "courses", ...instructor((m) => m.InstructorCoursesRoute) },
                  { path: "courses/create", ...instructor((m) => m.InstructorCourseCreateRoute) },
                  { path: "courses/edit/:courseId", ...instructor((m) => m.InstructorCourseEditRoute) },
                  {
                    path: "courses/:courseId",
                    ...instructor((m) => m.InstructorCourseLayoutRoute),
                    children: [
                      { index: true, ...instructor((m) => m.InstructorCourseOverviewRoute) },
                      { path: "work", ...instructor((m) => m.InstructorCourseWorkRoute) },
                      { path: "learners", ...instructor((m) => m.InstructorCourseLearnersRoute) },
                      { path: "quizzes", ...instructor((m) => m.InstructorCourseQuizzesRoute) },
                      { path: "team", ...instructor((m) => m.InstructorCourseTeamRoute) },
                      { path: "settings", ...instructor((m) => m.InstructorCourseSettingsRoute) },
                      { path: "edit", ...instructor((m) => m.InstructorCourseEditorRoute) },
                    ],
                  },
                  { path: "certificates", ...instructor((m) => m.InstructorCertificatesRoute) },
                  { path: "campus", ...instructor((m) => m.InstructorCampusRoute) },
                  { path: "notifications", ...instructor((m) => m.InstructorNotificationsRoute) },
                  { path: "profile", ...instructor((m) => m.InstructorProfileRoute) },
                ],
              },
            ],
          },
        ],
      },

      // the component gallery and the route preview exist only in dev builds; production drops the chunks
      ...(import.meta.env.DEV
        ? [
            { path: "/dev/components", ...page(() => import("@/dev/gallery/GalleryPage"), (m) => m.GalleryPage) },
            { path: "/dev/preview", ...page(() => import("@/dev/preview/PreviewHost"), (m) => m.PreviewHost) },
            { path: "/dev/review", ...page(() => import("@/dev/review/ReviewPage"), (m) => m.ReviewPage) },
            { path: "/dev/campus/ghibli", ...page(() => import("@/dev/campus/CampusProto"), (m) => m.GhibliProto) },
            { path: "/dev/campus/iso", ...page(() => import("@/dev/campus/CampusProto"), (m) => m.IsoProto) },
          ]
        : []),
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

followNavDirection(router);
