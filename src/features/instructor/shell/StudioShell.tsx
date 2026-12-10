import { useState, type ReactNode } from "react";
import { useLocation, useMatch, useSearchParams } from "react-router";
import { AgentPage } from "@/features/assistant";
import { useLauncherStore } from "@/features/assistant/lib/launcher-store";
import { Award, Ellipsis, Inbox, LayoutDashboard, Library, Sparkles, type LucideIcon, Tent } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/features/profile/api/queries";
import { BottomNav, type BottomNavItem } from "@/shared/ui/BottomNav";
import { useCommandPalette } from "@/shared/ui/command-palette-store";
import { useHotkey } from "@/shared/ui/use-hotkey";
import { useInstructorCourse } from "../courses/courses-data";
import { useCompanionAvailable } from "../companion/available";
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
const LEARNER_SITE = "/courses";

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
  // the editor draws CozX as its own column for an instructor whose plan has it: the dock, and its button, stay away
  const column = useCompanionAvailable();
  return onCourse ? (
    <AgentPage placement="instructor_course" context={{ courseId, lessonId }} pageName={course.data?.title ?? t("nav.courses")} off={inEditor && column} />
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
  // the course editor binds ⌘K to its own command palette
  useHotkey("mod+k", () => setPaletteOpen(!paletteOpen), !inEditor);

  return (
    <div className="min-h-dvh bg-canvas font-learn text-fg [--studio-header:calc(3.5rem+1px)]">
      <StudioBar active={active} counts={counts} tabs={TABS} learnerSite={LEARNER_SITE} name={name} avatar={user?.avatarUrl} onSearch={() => setPaletteOpen(true)} />
      <main className="min-w-0">{children}</main>
      <StudioPalette open={paletteOpen} onOpenChange={setPaletteOpen} tabs={TABS} learnerSite={LEARNER_SITE} />
      <StudioAssistant />
      {/* inside the editor the tab bar steps aside, as in the player */}
      {inEditor ? null : <BottomNav items={tabs} label={t("nav.tabs")} pathname={pathname} />}
      <StudioMoreSheet open={moreOpen} onOpenChange={setMoreOpen} places={more} pathname={pathname} />
    </div>
  );
}
