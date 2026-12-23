import { useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Compass, Flame, House, Library, Search, ShoppingCart, Sparkles, Tent } from "lucide-react";
import { useTranslation } from "react-i18next";
import "@/features/campus/campus.css";
import { withReturn } from "@/features/auth";
import { useLauncherStore } from "@/features/assistant/lib/launcher-store";
import { useNavCounts } from "@/features/cart/api/queries";
import { CoursesUserMenu } from "@/features/catalog/components/courses/CoursesUserMenu";
import { LearnNavMenu } from "@/features/catalog/components/LearnNavMenu";
import { LearnPalette } from "@/features/catalog/components/LearnPalette";
import { useLearnerCommands } from "@/features/catalog/lib/learner-commands";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { useCurrentUser } from "@/features/profile/api/queries";
import { StreakApi } from "@/shared/api/endpoints/learning-api";
import { cn } from "@/shared/lib/utils";
import { markBack } from "@/shared/lib/view-transition";
import { BottomNav, type BottomNavItem } from "@/shared/ui/BottomNav";
import { useCommandPalette } from "@/shared/ui/command-palette-store";
import { Kbd } from "@/shared/ui/Kbd";
import { modKeyLabel } from "@/shared/ui/use-hotkey";
import { SearchSheet } from "@/shared/ui/SearchSheet";
import { useCollapsedTitle } from "@/shared/ui/use-collapsing-title";

/** The cinx mark: the path curve on a rounded square (design-system § Primitives, replaces BrandLogo on learner pages). */
export function LearnMark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2 font-learn text-2xl font-extrabold tracking-tighter text-brand", className)}>
      <svg viewBox="0 0 32 32" aria-hidden className="size-7.5">
        <rect width="32" height="32" rx="10" fill="currentColor" />
        <path d="M9 21.5c3.2 0 3.6-11 7-11s3.8 11 7 11" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      {/* compact: below lg the bar shows the page title instead of the wordmark */}
      <span className={compact ? "max-lg:sr-only" : undefined}>cinx</span>
    </Link>
  );
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn("inline-flex min-h-6 items-center whitespace-nowrap text-sm font-bold transition hover:text-fg", isActive ? "text-brand" : "text-fg-muted");

const TAB_ORDER = ["/courses", "/my-learning", "/learning-paths", "/campus"];

/**
 * A nav tab: the page slides toward the tab's side, and the active one carries the underline that springs between tabs.
 * `alsoAt` is another exact path the tab stands for: "Học tập của tôi" is "/my-learning", and also "/week".
 */
function Tab({ to, end, alsoAt, className, children }: { to: string; end?: boolean; alsoAt?: string; className?: string; children: ReactNode }) {
  const { pathname } = useLocation();
  const goBack = () => {
    // "/week" is "Học tập của tôi"
    const from = TAB_ORDER.findIndex((p) => (p === "/my-learning" ? pathname === "/week" || pathname.startsWith(p) : pathname.startsWith(p)));
    // the home tab is left of every other tab
    if (to === "/" ? pathname !== "/" : TAB_ORDER.indexOf(to) < from) markBack();
  };
  return (
    <NavLink to={to} end={end} viewTransition onClick={goBack} className={({ isActive }) => cn(linkClass({ isActive: isActive || pathname === alsoAt }), className)}>
      {({ isActive }) => (
        <span className="relative">
          {children}
          {isActive || pathname === alsoAt ? <span aria-hidden className="absolute inset-x-0 -bottom-5.5 h-0.75 rounded-t-xs bg-brand [view-transition-name:tab-indicator]" /> : null}
        </span>
      )}
    </NavLink>
  );
}

/** Learner top nav (frame A): one bar for guests and signed-in learners, edge to edge on every page (D67). */
export function LearnNav() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const counts = useNavCounts();
  const streak = useQuery({
    queryKey: ["learning", "streak"],
    queryFn: async () => (await StreakApi.getMyStreak()).data ?? null,
    enabled: Boolean(user),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const [query, setQuery] = useState("");
  const commands = useLearnerCommands();
  const openPalette = useCommandPalette((s) => s.setOpen);

  function goSearch(value: string) {
    const q = value.trim();
    void navigate(q ? `/courses?query=${encodeURIComponent(q)}` : "/courses");
  }

  function search(event: FormEvent) {
    event.preventDefault();
    goSearch(query);
  }

  const location = useLocation();
  const { pathname } = location;
  const here = `${pathname}${location.search}`;
  const collapsed = useCollapsedTitle((s) => s.title);
  const openAssistant = useLauncherStore((s) => s.open);
  // five places fit the phone bar: home, learning, explore, campus and the assistant; the paths are reached from the
  // home's path card and from "Học tập". "Tuần của tôi" lives in "Học tập của tôi" since UI v2, so that tab is "/week" too
  const tabs: BottomNavItem[] = [
    { key: "home", label: t("nav.tabHome"), icon: House, to: "/", end: true },
    { key: "learning", label: t("nav.tabLearning"), icon: Library, to: "/my-learning", alsoAt: ["/week", "/learning-paths"] },
    { key: "explore", label: t("nav.tabExplore"), icon: Compass, to: "/courses" },
    { key: "campus", label: t("campus:nav.tab"), icon: Tent, to: "/campus" },
    ...(openAssistant ? [{ key: "assistant", label: t("nav.tabAssistant"), icon: Sparkles, onClick: openAssistant, tone: "ai" as const }] : []),
  ];

  return (
    <>
      {/* the bar adapts to its own width, not the screen's: a docked CozX column takes 360 to 580px of it */}
      <header className="@container/nav sticky top-0 z-nav border-b border-line bg-surface/90 font-learn backdrop-blur-md backdrop-saturate-150 [view-transition-name:learn-nav]">
        <div className="flex h-16 items-center gap-2 px-4 md:gap-3 md:px-6 lg:gap-4 xl:gap-5 xl:px-8 @max-5xl/nav:gap-2 @max-5xl/nav:px-4">
          <LearnMark compact={Boolean(collapsed)} />
          {/* a phone shows the scrolled-away page title in place of the wordmark */}
          {collapsed ? (
            <span key={`m-${collapsed}`} className="min-w-0 flex-1 truncate text-base font-extrabold text-fg animate-fade-in lg:hidden">{collapsed}</span>
          ) : null}
          {/* a guest has Khám phá first; a learner gets it after Trang chủ, in the links below */}
          {user ? null : <Tab to="/courses" end>{t("nav.explore")}</Tab>}
          <form onSubmit={search} role="search" className={cn("flex h-10.5 min-w-37.5 max-w-75 flex-1 items-center gap-2 rounded-md bg-soft px-3.5 max-lg:hidden", user && "@max-5xl/nav:hidden")}>
            <button type="submit" aria-label={t("nav.searchPlaceholder")} className="-m-2 grid size-8 shrink-0 place-items-center rounded-lg text-fg-subtle hover:text-fg"><Search className="size-4" /></button>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("nav.searchPlaceholder")}
              className="h-full w-full border-0 bg-transparent p-0 text-sm font-medium text-fg placeholder:text-fg-subtle focus:ring-0"
            />
            {/* the field searches courses; ⌘K (any width) opens the palette with commands; the hint only where the field has room */}
            <button type="button" onClick={() => openPalette(true)} aria-label={t("ux.palette.open")} className="shrink-0 rounded-sm max-2xl:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
              <Kbd>{modKeyLabel} K</Kbd>
            </button>
          </form>
          <nav className={cn("flex items-center whitespace-nowrap max-md:hidden", user ? "gap-3.5 lg:gap-5 @max-5xl/nav:gap-3" : "gap-5")}>
            {user ? (
              <>
                {/* the logo already leads home */}
                <Tab to="/" end className="@max-4xl/nav:hidden">{t("nav.home")}</Tab>
                <Tab to="/courses" end>{t("nav.explore")}</Tab>
                <Tab to="/my-learning" alsoAt="/week">{t("nav.myLearning")}</Tab>
                <Tab to="/learning-paths">{t("nav.paths")}</Tab>
                <Tab to="/campus"><span className="inline-flex items-center gap-1.5">{t("campus:nav.tab")}<span className="campus-live-dot size-1.5 rounded-full bg-bad text-bad" /></span></Tab>
              </>
            ) : (
              <NavLink to="/teach" className={linkClass}>{t("nav.teach")}</NavLink>
            )}
          </nav>
          {collapsed ? (
            // the phone title above already fills the bar below lg
            <span key={`d-${collapsed}`} aria-hidden className="min-w-0 flex-1 truncate text-center text-sm font-bold text-fg-muted animate-fade-in max-lg:hidden">{collapsed}</span>
          ) : (
            <span className="flex-1" />
          )}
          {user && streak.data?.currentStreak ? (
            <span title={t("nav.streakTitle")} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-pop-subtle px-3 text-sm font-extrabold text-on-pop max-lg:hidden @max-6xl/nav:hidden">
              <Flame aria-hidden className="size-4" />
              {t("nav.streakDays", { n: streak.data.currentStreak })}
            </span>
          ) : null}
          <SearchSheet onSearch={goSearch} commands={user ? commands : undefined} label={t("nav.search")} title={t("nav.searchTitle")} placeholder={t("nav.searchPlaceholder")} submitLabel={t("nav.searchGo")} className={user ? "lg:hidden @max-5xl/nav:inline-flex" : "max-md:hidden lg:hidden"} />
          <Link to="/cart" aria-label={t("nav.cart")} className="relative grid size-10 min-w-10 shrink-0 place-items-center rounded-xl text-fg-muted hover:bg-soft">
            <ShoppingCart className="size-5" />
            {counts.cartCount > 0 ? (
              <span className="absolute right-1 top-1 h-4 min-w-4 rounded-full bg-brand px-1 text-center text-xs font-extrabold leading-4 tabular-nums text-on-brand ring-2 ring-surface">
                {counts.cartCount > 9 ? "9+" : counts.cartCount}
              </span>
            ) : null}
          </Link>
          {user ? (
            <>
              <NotificationBell buttonClassName="grid size-10 min-w-10 shrink-0 place-items-center rounded-xl text-fg-muted hover:bg-soft" iconClassName="size-5" />
              <CoursesUserMenu user={user} />
            </>
          ) : (
            <>
              <Link to={withReturn("/login", here)} className="inline-flex h-10.5 items-center whitespace-nowrap rounded-md px-4 text-sm font-bold text-fg inset-ring inset-ring-line-strong hover:bg-soft max-sm:hidden">
                {t("nav.signIn")}
              </Link>
              <Link to={withReturn("/register", here)} className="tactile inline-flex h-10.5 items-center whitespace-nowrap rounded-md bg-brand px-4.5 text-sm font-extrabold text-on-brand hover:bg-brand-hover max-sm:hidden">
                {t("nav.start")}
              </Link>
            </>
          )}
          {/* a guest's phone keeps the menu; a learner's has the tab bar */}
          {user ? null : <LearnNavMenu signedIn={false} onSearch={goSearch} />}
        </div>
      </header>
      <LearnPalette signedIn={Boolean(user)} />
      {user ? <BottomNav items={tabs} label={t("nav.tabs")} pathname={pathname} /> : null}
    </>
  );
}
