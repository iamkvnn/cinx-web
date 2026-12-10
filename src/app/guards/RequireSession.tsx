import { Navigate, Outlet, useLocation } from "react-router";
import { useAuthStore } from "@/features/auth";
import { FullPageSpinner } from "@/shared/components/FullPageSpinner";

/** Signed in, onboarded or not: for /onboarding itself. */
export function RequireSession() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();

  if (status === "anonymous") return <Navigate to={`/login?returnUrl=${encodeURIComponent(`${location.pathname}${location.search}`)}`} replace />;
  return status === "authenticated" ? <Outlet /> : <FullPageSpinner label="Checking your session…" />;
}
