import { create } from "zustand";
import { decodeAccessToken, rolesOf, userIdOf, type AccessClaims, type Role } from "./claims";
import type { Session, SessionUser } from "./session-storage";

type Status = "loading" | "authenticated" | "anonymous";

type AuthState = {
  status: Status;
  session: Session | null;
  user: SessionUser | null;
  claims: AccessClaims | undefined;
  setSession: (session: Session | null) => void;
};

export const useAuthStore = create<AuthState>()((set) => ({
  status: "loading",
  session: null,
  user: null,
  claims: undefined,
  setSession: (session) =>
    set({
      session,
      user: session?.user ?? null,
      claims: session ? decodeAccessToken(session.accessToken) : undefined,
      status: session ? "authenticated" : "anonymous",
    }),
}));

export const selectRoles = (s: AuthState): Role[] => rolesOf(s.claims);
export const selectUserId = (s: AuthState) => userIdOf(s.claims);
/** The learner assistant needs this entitlement (cinx-authorization.yaml); without it no panel is drawn. */
export const selectCanUseAssistant = (s: AuthState) => s.claims?.entitlements?.includes("assistant.agent.use.learner") ?? false;
/** The instructor copilot in /instructor needs its own entitlement. */
export const selectCanUseInstructorAssistant = (s: AuthState) => s.claims?.entitlements?.includes("assistant.agent.use.instructor") ?? false;
