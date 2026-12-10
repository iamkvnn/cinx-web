import { Navigate, Outlet, useLocation } from "react-router";
import { useAuthStore, useOnboardingStatus } from "@/features/auth";
import { FullPageSpinner } from "@/shared/components/FullPageSpinner";

/** Signed in and onboarded, or sent to the sign-in / onboarding screen first. */
export function RequireAuth() {
  const status = useAuthStore((s) => s.status);
  const onboarding = useOnboardingStatus();
  const location = useLocation();
  const returnUrl = `${location.pathname}${location.search}`;

  if (status === "anonymous") return <Navigate to={`/login?returnUrl=${encodeURIComponent(returnUrl)}`} replace />;
  if (status !== "authenticated" || onboarding === "loading") return <FullPageSpinner label="Checking your session…" />;
  if (onboarding === "required") return <Navigate to={`/onboarding?returnUrl=${encodeURIComponent(returnUrl)}`} replace />;
  return <Outlet />;
}
