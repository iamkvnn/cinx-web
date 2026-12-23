import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useMatch, useSearchParams } from "react-router";
import { AgentPage, AssistantFab, ResizeHandle, useAgentStore } from "@/features/assistant";
import { useLauncherStore } from "@/features/assistant/lib/launcher-store";
import { Award, Ellipsis, Inbox, LayoutDashboard, Library, Sparkles, type LucideIcon, Tent } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/features/profile/api/queries";
import { BottomNav, type BottomNavItem } from "@/shared/ui/BottomNav";
import { useCommandPalette } from "@/shared/ui/command-palette-store";
import { useHotkey } from "@/shared/ui/use-hotkey";
import { useInstructorCourse } from "../courses/courses-data";
import { useCompanionAvailable } from "../companion/available";
import { useMediaQuery } from "../course/course-context";
import { StudioBar } from "./StudioBar";
import { StudioMoreSheet, type MorePlace } from "./StudioMoreSheet";
import { StudioPalette } from "./StudioPalette";

export type StudioTab = "overview" | "courses" | "inbox" | "certificates" | "campus";

export interface StudioCounts {
  courses?: number;
  waiting?: number;
  overdue?: number;
  certificates?: number;
}

interface StudioShellProps {
  /** The highlighted tab; null on pages outside the four (notifications, profile). */
  active: StudioTab | null;
  /** Counters are hidden while undefined (loading, error) or zero. */
  counts?: StudioCounts;
  children: ReactNode;
}

/** "Trang học viên": the catalog, since "/" sends instructors back to /instructor/courses (HomePage.tsx:19). */
const LEARNER_SITE = "/";

const TABS: { tab: StudioTab; href: string; icon: LucideIcon }[] = [
  { tab: "overview", href: "/instructor/dashboard", icon: LayoutDashboard },
  { tab: "courses", href: "/instructor/courses", icon: Library },
  { tab: "inbox", href: "/instructor/inbox", icon: Inbox },
  { tab: "certificates", href: "/instructor/certificates", icon: Award },
  { tab: "campus", href: "/instructor/campus", icon: Tent },
];

/** The copilot on every studio page; on a course page it works on that course (plan GĐ2-a, 2.6). */
function StudioAssistant() {
  const { t } = useTranslation("studio");
  // the shell is the parent route, so the course id comes from matching the URL, not from useParams
  const courseId = useMatch("/instructor/courses/:courseId/*")?.params.courseId;
  const onCourse = Boolean(courseId && !["create", "edit"].includes(courseId));
  const course = useInstructorCourse(onCourse ? courseId! : "");
  // in the lesson editor the copilot also knows the open lesson ("bài này"); "first" is resolved by the editor
  const inEditor = Boolean(useMatch("/instructor/courses/:courseId/edit"));
  const [params] = useSearchParams();
  const lesson = params.get("lesson");
  const lessonId = inEditor && lesson && lesson !== "first" ? lesson : undefined;
  return onCourse ? (
    <AgentPage placement="instructor_course" context={{ courseId, lessonId }} pageName={course.data?.title ?? t("nav.courses")} />
  ) : (
    <AgentPage placement="instructor_studio" pageName={t("nav.role")} />
  );
}

/**
 * The instructor studio: one top bar (`StudioBar`: mark, instructor, sections with an underline, search, actions),
 * pages full width under it, the copilot, and the tab bar on a phone (not in the editor).
 */
export function StudioShell({ active, counts = {}, children }: StudioShellProps) {
  const { t } = useTranslation("studio");
  const { data: user } = useCurrentUser();
  const name = user?.name || t("nav.role");
  const { pathname } = useLocation();
  const openAssistant = useLauncherStore((s) => s.open);
  const [moreOpen, setMoreOpen] = useState(false);

  const paletteOpen = useCommandPalette((s) => s.open);
  const setPaletteOpen = useCommandPalette((s) => s.setOpen);

  // the phone bar holds five: the first three tabs, "Thêm" for the rest, and CozX
  const more: MorePlace[] = TABS.slice(3).map(({ tab, href, icon }) => ({ key: tab, href, icon, badge: tab === "certificates" ? counts.certificates : undefined }));
  const tabs: BottomNavItem[] = [
    ...TABS.slice(0, 3).map(({ tab, href, icon }) => ({ key: tab, label: t(`nav.${tab}`), icon, to: href, badge: tab === "inbox" ? counts.waiting : undefined })),
    { key: "more", label: t("nav.more"), icon: Ellipsis, onClick: () => setMoreOpen(true), badge: counts.certificates },
    ...(openAssistant ? [{ key: "assistant", label: t("nav.tabAssistant"), icon: Sparkles, onClick: openAssistant, tone: "ai" as const }] : []),
  ];

  const inEditor = Boolean(useMatch("/instructor/courses/:courseId/edit"));
  // from 1280px the bar spans the window and CozX sits in a column under it, on every page including the editor
  const canAssist = useCompanionAvailable();
  const wideEnough = useMediaQuery("(min-width: 1280px)");
  const hostOn = canAssist && wideEnough;
  const agentOpen = useAgentStore((s) => s.open);
  // the frame is the panel's inner width plus its padding
  const panel = useAgentStore((s) => s.width) + 24;
  const [dragging, setDragging] = useState(false);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!hostOn || !host) return;
    useAgentStore.getState().setHost(host);
    return () => {
      if (useAgentStore.getState().host === host) useAgentStore.getState().setHost(null);
    };
  }, [hostOn, host]);
  // the course editor binds ⌘K to its own command palette
  useHotkey("mod+k", () => setPaletteOpen(!paletteOpen), !inEditor);

  return (
    <div className="min-h-dvh bg-canvas font-learn text-fg [--studio-header:calc(3.5rem+1px)]">
      <StudioBar active={active} counts={counts} tabs={TABS} learnerSite={LEARNER_SITE} name={name} avatar={user?.avatarUrl} onSearch={() => setPaletteOpen(true)} />
      {hostOn ? (
        <div className="flex">
          <main className="min-w-0 flex-1">{children}</main>
          <div
            inert={!agentOpen}
            aria-hidden={!agentOpen || undefined}
            className={`sticky shrink-0 overflow-hidden motion-reduce:transition-none ${dragging ? "" : "transition-[width] duration-slow ease-standard"}`}
            style={{ top: "var(--studio-header)", height: "calc(100dvh - var(--studio-header))", width: agentOpen ? panel : 0 }}
          >
            <div className="relative h-full p-3" style={{ width: panel }}>
              <ResizeHandle enabled={agentOpen} onDrag={setDragging} />
              <div ref={setHost} className="h-full overflow-hidden rounded-xl shadow-md ring-1 ring-line" />
            </div>
          </div>
        </div>
      ) : (
        <main className="min-w-0">{children}</main>
      )}
      {hostOn && !agentOpen ? <AssistantFab open={false} onClick={() => useAgentStore.getState().setOpen(true)} /> : null}
      <StudioPalette open={paletteOpen} onOpenChange={setPaletteOpen} tabs={TABS} learnerSite={LEARNER_SITE} />
      <StudioAssistant />
      {/* inside the editor the tab bar steps aside, as in the player */}
      {inEditor ? null : <BottomNav items={tabs} label={t("nav.tabs")} pathname={pathname} />}
      <StudioMoreSheet open={moreOpen} onOpenChange={setMoreOpen} places={more} pathname={pathname} />
    </div>
  );
}
