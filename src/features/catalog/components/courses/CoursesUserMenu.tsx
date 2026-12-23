import { Image } from "@/shared/ui/Image";
import { Link } from "react-router";
import { BookOpen, GraduationCap, LogOut, UserRound, Bell, Presentation, Sparkles } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { logout, selectRoles, useAuthStore } from "@/features/auth";
import { queryClient } from "@/shared/api/query-client";
import type { UserDto } from "@/shared/types";
import { getProfileAvatar } from "@/shared/lib/format";

/** The avatar menu: a menu button (Esc and outside press close it, arrows move between items). */
export function CoursesUserMenu({ user }: { user: UserDto }) {
  const { t } = useTranslation("common");
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // the same role read as RequireRole on /instructor
  const isInstructor = useAuthStore((s) => selectRoles(s).includes("INSTRUCTOR"));
  const fallbackName = t("nav.learnerFallback");
  const avatar = getProfileAvatar(user, fallbackName);
  const name = user.name || fallbackName;

  const items = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];

  function close(returnFocus: boolean) {
    setIsOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!isOpen) return;
    items()[0]?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen]);

  function onMenuKeyDown(event: KeyboardEvent) {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const move = (next: number) => { event.preventDefault(); list[(next + list.length) % list.length]?.focus(); };
    if (event.key === "ArrowDown") move(index + 1);
    else if (event.key === "ArrowUp") move(index - 1);
    else if (event.key === "Home") move(0);
    else if (event.key === "End") move(list.length - 1);
    else if (event.key === "Escape") { event.preventDefault(); close(true); }
    else if (event.key === "Tab") close(false);
  }

  function onTriggerKeyDown(event: KeyboardEvent) {
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
      event.preventDefault();
      setIsOpen(true);
    }
  }

  async function handleLogout() {
    setIsOpen(false);
    queryClient.clear();
    await logout();
  }

  const base = "flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-fg-muted outline-none transition hover:bg-soft focus-visible:bg-soft";
  const item = `${base} hover:text-brand focus-visible:text-brand`;

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((value) => !value)}
        onKeyDown={onTriggerKeyDown}
        className="flex h-12 items-center gap-3 rounded-full border border-line bg-surface p-1 text-left transition hover:border-brand hover:shadow-[0_12px_28px_rgba(67,56,202,0.16)] xl:pr-4 @max-6xl/nav:pr-1"
        aria-label={t("nav.account", { name })}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls={isOpen ? menuId : undefined}
      >
        <span className="relative size-10 overflow-hidden rounded-full bg-brand-subtle">
          {/* shows only when the picture fails to load */}
          <span aria-hidden className="absolute inset-0 grid place-items-center text-sm font-extrabold text-brand">{name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase()}</span>
          <Image src={avatar} alt={name} fill sizes="40px" className="object-cover" />
        </span>
        <span className="hidden max-w-[140px] truncate text-sm font-semibold text-fg xl:block @max-6xl/nav:hidden">
          {name}
        </span>
      </button>

      {isOpen ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label={name}
          onKeyDown={onMenuKeyDown}
          className="absolute right-0 top-[calc(100%+10px)] z-30 w-56 overflow-hidden rounded-[14px] border border-line bg-surface py-2 shadow-[0_18px_48px_rgba(20,19,43,0.16)]"
        >
          <Link role="menuitem" to="/user-profile" onClick={() => setIsOpen(false)} className={item}>
            <UserRound aria-hidden className="size-4" />
            {t("nav.profile")}
          </Link>
          <Link role="menuitem" to="/my-learning" onClick={() => setIsOpen(false)} className={item}>
            <BookOpen aria-hidden className="size-4" />
            {t("nav.myLearning")}
          </Link>
          <Link role="menuitem" to="/plans" onClick={() => setIsOpen(false)} className={item}>
            <Sparkles aria-hidden className="size-4" />
            {t("nav.myPlan")}
          </Link>
          <Link role="menuitem" to="/user-profile?tab=notifications" onClick={() => setIsOpen(false)} className={item}>
            <Bell aria-hidden className="size-4" />
            {t("nav.notifications")}
          </Link>
          {isInstructor ? (
            <Link role="menuitem" to="/instructor" onClick={() => setIsOpen(false)} className={item}>
              <Presentation aria-hidden className="size-4" />
              {t("studio:nav.channel")}
            </Link>
          ) : (
            <Link role="menuitem" to="/teach" onClick={() => setIsOpen(false)} className={item}>
              <GraduationCap aria-hidden className="size-4" />
              {t("nav.teach")}
            </Link>
          )}
          <button role="menuitem" type="button" onClick={handleLogout} className={`${base} hover:text-bad-strong focus-visible:text-bad-strong`}>
            <LogOut aria-hidden className="size-4" />
            {t("nav.logout")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
