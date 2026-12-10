import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { Menu, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { withReturn } from "@/features/auth";
import { cn } from "@/shared/lib/utils";

interface MenuLink {
  to: string;
  label: string;
  end?: boolean;
  /** another exact path the link stands for ("/" is "Tuần của tôi" for a learner) */
  alsoAt?: string;
  /** the guest "Lộ trình học" points at /courses but is never the current tab, as in the bar */
  neverActive?: boolean;
}

interface LearnNavMenuProps {
  signedIn: boolean;
  onSearch: (query: string) => void;
}

/**
 * Below lg the bar hides its tabs (and below md the search): this button opens them in a panel under the bar.
 * Escape and an outside press close it, and any navigation does too.
 */
export function LearnNavMenu({ signedIn, onSearch }: LearnNavMenuProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const here = `${location.pathname}${location.search}`;
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // open for one location only, so a navigation closes it without an effect
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === location.key;
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    // the panel itself takes focus, so a phone keyboard does not jump up for the search field
    panelRef.current?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpenAt(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenAt(null);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function search(event: FormEvent) {
    event.preventDefault();
    onSearch(query);
  }

  const links: MenuLink[] = signedIn
    ? [
        { to: "/courses", label: t("nav.explore"), end: true },
        { to: "/week", label: t("nav.week"), end: true, alsoAt: "/" },
        { to: "/my-learning", label: t("nav.myLearning") },
        { to: "/learning-paths", label: t("nav.paths") },
      ]
    : [
        { to: "/courses", label: t("nav.paths"), end: true, neverActive: true },
        { to: "/instructor", label: t("nav.teach") },
      ];

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpenAt(open ? null : location.key)}
        aria-label={t("nav.menu")}
        aria-expanded={open}
        aria-controls={panelId}
        className="grid size-10 shrink-0 place-items-center rounded-xl text-fg-muted hover:bg-soft md:hidden"
      >
        {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
      </button>
      <div
        ref={panelRef}
        id={panelId}
        hidden={!open}
        tabIndex={-1}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-surface px-4 pb-5 pt-3 shadow-lg outline-none md:px-6 md:hidden"
      >
        <form onSubmit={search} role="search" className="mb-2 flex h-11 items-center gap-2 rounded-xl bg-soft px-3.5 md:hidden">
          <button type="submit" aria-label={t("nav.searchPlaceholder")} className="text-fg-subtle"><Search aria-hidden className="size-4" /></button>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("nav.searchPlaceholder")}
            aria-label={t("nav.searchPlaceholder")}
            className="w-full border-0 bg-transparent p-0 text-sm font-medium text-fg placeholder:text-fg-subtle focus:ring-0"
          />
        </form>
        <nav aria-label={t("nav.menu")}>
          <ul className="m-0 list-none p-0">
            {links.map((link) => (
              <li key={link.to + link.label}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => {
                    const current = !link.neverActive && (isActive || location.pathname === link.alsoAt);
                    return cn("flex h-12 items-center rounded-md px-3 text-lg font-bold", current ? "bg-brand-subtle text-brand" : "text-fg hover:bg-soft");
                  }}
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {signedIn ? null : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link to={withReturn("/login", here)} className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-md px-4 text-sm font-bold text-fg inset-ring inset-ring-line-strong hover:bg-soft">
              {t("nav.signIn")}
            </Link>
            <Link to={withReturn("/register", here)} className="tactile inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">
              {t("nav.start")}
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
