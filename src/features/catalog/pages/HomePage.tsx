import { Navigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useOnboardingStatus } from "@/features/auth";
import { LandingPage } from "@/features/catalog/components/landing/LandingPage";
import { LearnerHomePage } from "@/features/home/pages/LearnerHomePage";
import { MyLearningPage } from "@/features/my-learning/pages/MyLearningPage";
import { FullPageSpinner } from "@/shared/components/FullPageSpinner";
import { usePageTitle } from "@/shared/components/PageTitle";

/** "/" — the landing page for visitors and the home for every signed-in account; an instructor reaches Studio from the menu. */
export function HomePage() {
  const onboarding = useOnboardingStatus();

  if (onboarding === "loading") return <FullPageSpinner />;
  if (onboarding === "required") return <Navigate to="/onboarding" replace />;
  if (onboarding === "anonymous") return <Landing />;
  return <LearnerHomePage />;
}

/** The landing page with its own title; the learner home sets its own, so HomePage sets none. */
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
