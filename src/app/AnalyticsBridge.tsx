import { useEffect } from "react";
import { useAuthStore } from "@/features/auth";
import { useLearningProfile } from "@/features/profile/api/queries";
import { useAnalyticsContext } from "@/shared/analytics";

/**
 * Tells the product-event tracker who is signed in and whether their "Thống kê sử dụng" switch is on. A profile that
 * cannot load counts as on: reporting checks the switch again and drops what it must not keep.
 */
export function AnalyticsBridge() {
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  const profile = useLearningProfile();
  const consent = profile.data ? profile.data.usageAnalyticsConsent !== false : profile.isError ? true : undefined;
  const set = useAnalyticsContext((s) => s.set);

  useEffect(() => {
    set({ signedIn, consent: signedIn ? consent : undefined });
  }, [set, signedIn, consent]);

  return null;
}
