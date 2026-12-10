import { Navigate } from "react-router";
import { useTranslation } from "react-i18next";
import { selectRoles, useAuthStore, useOnboardingStatus } from "@/features/auth";
import { LandingPage } from "@/features/catalog/components/landing/LandingPage";
import { LearnerHomePage } from "@/features/home/pages/LearnerHomePage";
import { MyLearningPage } from "@/features/my-learning/pages/MyLearningPage";
import { FullPageSpinner } from "@/shared/components/FullPageSpinner";
import { usePageTitle } from "@/shared/components/PageTitle";

/** "/" — the landing page for visitors, the home for learners, and instructors go to their courses. */
export function HomePage() {
  const onboarding = useOnboardingStatus();
  const roles = useAuthStore(selectRoles);

  if (onboarding === "loading") return <FullPageSpinner />;
  if (onboarding === "required") return <Navigate to="/onboarding" replace />;
  if (onboarding === "anonymous") return <Landing />;
  if (roles.includes("INSTRUCTOR")) return <Navigate to="/instructor/courses" replace />;
  return <LearnerHomePage />;
}

/** The landing page with its own title; WeekPage sets the learner's, so HomePage sets none. */
function Landing() {
  const { t } = useTranslation("home");
  usePageTitle(t("pageTitle"));
  return <LandingPage />;
}

/** "/week": "Học tập của tôi", which holds the week since UI v2. */
export function WeekHome() {
  const onboarding = useOnboardingStatus();
  if (onboarding === "loading") return <FullPageSpinner />;
  if (onboarding !== "done") return <Navigate to="/onboarding" replace />;
  return <MyLearningPage />;
}
