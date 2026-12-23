import { useEffect } from "react";
import { Outlet, ScrollRestoration, useLocation, type Location } from "react-router";
import { AgentDock, useAgentStore } from "@/features/assistant";
import { WelcomeScene } from "@/features/auth";
import { CourseCardActions } from "@/features/catalog/components/CourseCardActions";
import { ExportJobs } from "@/features/instructor/companion/ExportJobs";
import { OwlCelebration, OwlPop } from "@/features/owl";
import { useCurrentUser } from "@/features/profile/api/queries";
import { isEmbedded } from "@/shared/config/embed";
import { useEffectsStore } from "@/shared/stores/effects-store";
import { AnalyticsBridge } from "../AnalyticsBridge";

// every first load shares the key "default", so key those by URL or one page would inherit another's position
const scrollKey = (location: Location) => (location.key === "default" ? location.pathname + location.search : location.key);

/** The corner owl steps aside while the tutor panel is open; its own component, so the panel toggle re-renders only it. */
function CornerOwl() {
  return <OwlPop panelOpen={useAgentStore((s) => s.open)} />;
}

/** Copies the account's effects switch into the shared store that the owl and the moments read. */
function EffectsSync() {
  const enabled = useCurrentUser().data?.effectsEnabled ?? true;
  const setEnabled = useEffectsStore((s) => s.setEnabled);
  useEffect(() => setEnabled(enabled), [enabled, setEnabled]);
  return null;
}

/**
 * Every route renders inside this. Pages bring their own header and footer, as in the old app. Inside the campus
 * lesson frame only the page renders: the tutor dock, the owl and the welcome scene belong to the tab around it.
 */
export function RootLayout() {
  // course cards' cart and wishlist actions on learner pages; Studio shows no course cards
  const learner = !useLocation().pathname.startsWith("/instructor");
  // the router's scroll handling: a new page (path or query) starts at the top, Back and Forward return to where the reader was
  if (isEmbedded()) return <Outlet />;
  return (
    <>
      <ScrollRestoration getKey={scrollKey} />
      <AgentDock>{learner ? <CourseCardActions><Outlet /></CourseCardActions> : <Outlet />}</AgentDock>
      <ExportJobs />
      <OwlCelebration />
      <WelcomeScene />
      <CornerOwl />
      <AnalyticsBridge />
      <EffectsSync />
    </>
  );
}
