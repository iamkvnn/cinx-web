import { Navigate, Outlet, useSearchParams } from "react-router";
import { useAuthStore } from "../auth-store";
import { isCompletingSignIn } from "../complete-sign-in";
import { safeReturnUrl } from "../session";

/** The sign-in screens are for visitors: someone already signed in goes on to where they were headed. */
export function GuestOnly() {
  const status = useAuthStore((s) => s.status);
  const [params] = useSearchParams();
  // while a sign-in finishes it decides where to go itself (onboarding or the page asked for)
  if (status === "authenticated" && !isCompletingSignIn()) return <Navigate to={safeReturnUrl(params.get("returnUrl"))} replace />;
  return <Outlet />;
}
