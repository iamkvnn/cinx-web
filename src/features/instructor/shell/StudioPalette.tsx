import { useNavigate } from "react-router";
import { ExternalLink, Inbox, Library, Plus, Wallet, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CommandPalette, type CommandSection } from "@/shared/ui/CommandPalette";
import { useInstructorCourses } from "../courses/courses-data";
import type { StudioTab } from "./StudioShell";

interface StudioPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tabs: { tab: StudioTab; href: string; icon: LucideIcon }[];
  learnerSite: string;
}

const COURSE_QUERY = { page: 1, size: 100, sort: "title", dir: "asc" } as const;

/** The ⌘K palette of the Studio: commands, the instructor's courses and the nav destinations; choosing one navigates. */
export function StudioPalette({ open, onOpenChange, tabs, learnerSite }: StudioPaletteProps) {
  // mounted only while open, so the course list is fetched on first use, not on every Studio page
  return open ? <Open onOpenChange={onOpenChange} tabs={tabs} learnerSite={learnerSite} /> : null;
}

function Open({ onOpenChange, tabs, learnerSite }: Omit<StudioPaletteProps, "open">) {
  const { t } = useTranslation("studio");
  const { t: tc } = useTranslation("common");
  const navigate = useNavigate();
  const courses = useInstructorCourses(COURSE_QUERY);
  const go = (href: string) => () => navigate(href);

  const sections: CommandSection[] = [
    {
      heading: tc("ux.palette.commands"),
      items: [
        { id: "create-course", label: t("nav.palette.createCourse"), icon: Plus, onSelect: go("/instructor/courses/create") },
        { id: "open-inbox", label: t("nav.palette.openInbox"), icon: Inbox, onSelect: go("/instructor/inbox") },
        { id: "revenue", label: t("nav.palette.revenue"), icon: Wallet, onSelect: go("/instructor/dashboard") },
        { id: "learner-mode", label: t("nav.palette.learnerMode"), icon: ExternalLink, onSelect: go(learnerSite) },
      ],
    },
    {
      heading: tc("ux.palette.courses"),
      items: (courses.data?.data ?? []).map((c) => ({ id: `course-${c.id}`, label: c.title, icon: Library, onSelect: go(`/instructor/courses/${c.id}`) })),
    },
    {
      heading: tc("ux.palette.pages"),
      items: tabs.map(({ tab, href, icon }) => ({ id: `page-${tab}`, label: t(`nav.${tab}`), icon, onSelect: go(href) })),
    },
  ];

  return <CommandPalette open onOpenChange={onOpenChange} sections={sections} />;
}
