import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Award, ExternalLink, ChartNoAxesColumn, Inbox, LayoutDashboard, Library, ListChecks, Menu, Pencil, Settings, Sparkles, UserRoundPlus, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLauncherStore } from "@/features/assistant/lib/launcher-store";
import { cn } from "@/shared/lib/utils";
import { Sheet, SheetContent, SheetTrigger } from "@/shared/ui/Dialog";
import { coursePath, type CoursePage } from "../../course/course-context";
import { useInboxSummary } from "../../lib/studio-keys";

const STUDIO = [
  { href: "/instructor/dashboard", icon: LayoutDashboard, label: "nav.overview" },
  { href: "/instructor/courses", icon: Library, label: "nav.courses" },
  { href: "/instructor/inbox", icon: Inbox, label: "nav.inbox", dot: "overdue" as const },
  { href: "/instructor/certificates", icon: Award, label: "nav.certificates", dot: "certificates" as const },
];

const PAGES: { key: CoursePage; icon: typeof Pencil; label: string }[] = [
  { key: "overview", icon: ChartNoAxesColumn, label: "course.menu.overview" },
  { key: "edit", icon: Pencil, label: "course.menu.edit" },
  { key: "work", icon: Inbox, label: "course.menu.work" },
  { key: "learners", icon: Users, label: "course.menu.learners" },
  { key: "quizzes", icon: ListChecks, label: "course.menu.quizzes" },
  { key: "team", icon: UserRoundPlus, label: "course.menu.team" },
  { key: "settings", icon: Settings, label: "course.menu.settings" },
];

const item = "flex min-h-12 items-center gap-3 rounded-md px-3 text-sm font-semibold text-fg-muted hover:bg-soft aria-[current=page]:bg-brand-subtle aria-[current=page]:text-brand [&_svg]:size-5";

/**
 * Phone shape D's way around while the Studio tab bar steps aside in the editor: the Studio sections (with the dot
 * where work is late), this course's pages, and the assistant, in one bottom sheet.
 */
export function CoursePagesSheet({ courseId, title }: { courseId: string; title: string }) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const openAssistant = useLauncherStore((s) => s.open);
  const summary = useInboxSummary().data;
  const dots = { overdue: Boolean(summary?.overdue), certificates: Boolean(summary?.pendingCertificates) };
  const late = dots.overdue;
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button type="button" aria-label={t("editor.phone.menu")} title={t("editor.phone.menu")} className="relative grid size-11 shrink-0 place-items-center rounded-md text-fg-muted hover:bg-soft ed:hidden [&_svg]:size-5">
          <Menu aria-hidden />
          {late ? <span aria-hidden className="absolute right-2 top-2 size-2 rounded-full bg-bad ring-2 ring-surface" /> : null}
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" title={title}>
        <nav aria-label={t("editor.phone.menu")} className="grid grid-cols-1 gap-1">
          <Link to="/instructor/courses" onClick={() => setOpen(false)} className={item}><ArrowLeft aria-hidden />{t("course.menu.back")}</Link>
          <small className="mx-3 mt-3 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{t("editor.phone.thisCourse")}</small>
          {PAGES.map(({ key, icon: Icon, label }) => (
            <Link key={key} to={coursePath(courseId, key)} onClick={() => setOpen(false)} aria-current={key === "edit" ? "page" : undefined} className={item}>
              <Icon aria-hidden />
              {t(label)}
            </Link>
          ))}
          <small className="mx-3 mt-3 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{t("nav.role")}</small>
          {STUDIO.map(({ href, icon: Icon, label, dot }) => (
            <Link key={href} to={href} onClick={() => setOpen(false)} aria-current={href === "/instructor/courses" ? "page" : undefined} className={item}>
              <Icon aria-hidden />
              {t(label)}
              {dot && dots[dot] ? <span aria-hidden className={cn("ml-auto size-2 rounded-full", dot === "overdue" ? "bg-bad" : "bg-brand")} /> : null}
            </Link>
          ))}
          <Link to="/courses" onClick={() => setOpen(false)} className={item}><ExternalLink aria-hidden />{t("nav.learnerSite")}</Link>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openAssistant?.();
            }}
            className={cn(item, "mt-2 bg-ai-subtle text-ai hover:bg-ai-subtle")}
          >
            <Sparkles aria-hidden />
            {t("nav.tabAssistant")}
          </button>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
