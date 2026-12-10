import { create } from "zustand";
import type { CampusPerson } from "../lib/people";

/** How a person's menu asks them into a private session; null when the viewer cannot invite (already in a session). */
export const useSessionInviter = create<{ invite: ((person: CampusPerson) => void) | null }>(() => ({ invite: null }));
