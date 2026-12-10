import { create } from "zustand";

/**
 * Who the tracker works for. The app's AnalyticsBridge fills it from the session and the learning profile, so shared
 * code never imports a feature. `consent` is undefined until the profile has loaded: events wait for it.
 */
type AnalyticsContext = {
  signedIn: boolean;
  consent: boolean | undefined;
  set: (next: { signedIn: boolean; consent: boolean | undefined }) => void;
};

export const useAnalyticsContext = create<AnalyticsContext>()((set) => ({
  signedIn: false,
  consent: undefined,
  set: (next) => set(next),
}));
