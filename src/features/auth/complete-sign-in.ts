import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import type { LoginResponse, TokenResponse } from "@/shared/api/auth-types";
import { currentProfileQuery } from "./profile-status";
import { startSession } from "./session";

/** True from the moment a sign-in stores its tokens until the page has navigated on, so the screens do not bounce away first. */
let completing = false;
export const isCompletingSignIn = () => completing;

/**
 * What every way of signing in ends with: keep the tokens, drop what a guest cached, and open the app, or the
 * onboarding screen when the account has no profile yet (a failed lookup lets the app open; its guards ask again).
 */
export function useCompleteSignIn() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return async (tokens: TokenResponse, returnUrl: string) => {
    completing = true;
    try {
      startSession(tokens);
      queryClient.clear();
      const profile = await queryClient.fetchQuery({ ...currentProfileQuery, staleTime: 0 }).catch(() => undefined);
      void navigate(profile === null ? `/onboarding?returnUrl=${encodeURIComponent(returnUrl)}` : returnUrl, { replace: true });
    } finally {
      // the navigation commits on the next tick; the screens it leaves must still see the flag until then
      window.setTimeout(() => { completing = false; }, 500);
    }
  };
}

/**
 * What a sign-in answer leads to: tokens finish the sign-in, a challenge opens the second-factor screen (a code to
 * type, or the forced setup of one). The challenge token travels in router state, never in the address.
 */
export function useLoginOutcome(returnUrl: string) {
  const navigate = useNavigate();
  const complete = useCompleteSignIn();
  return async (response: LoginResponse) => {
    if (response.status === "AUTHENTICATED") return complete(response, returnUrl);
    void navigate("/login/mfa", { state: { challengeToken: response.challengeToken, setup: response.status === "MFA_SETUP_REQUIRED", returnUrl } satisfies MfaState });
  };
}

/** Router state of /login/mfa. */
export type MfaState = { challengeToken: string; setup: boolean; returnUrl: string };
