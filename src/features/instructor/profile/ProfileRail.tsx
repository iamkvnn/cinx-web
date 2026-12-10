import { useEffect, useState } from "react";
import { FileText, Globe, Lock, Palette, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

const ITEMS = [
  { id: "profile-public", icon: Globe, key: "profile.public.title" },
  { id: "profile-private", icon: Lock, key: "profile.private.title" },
  { id: "profile-brand", icon: Palette, key: "brandKit.title" },
  { id: "profile-partner", icon: FileText, key: "profile.partner.title" },
  { id: "profile-security", icon: ShieldCheck, key: "profile.security.title" },
] as const;

/** The section list on the left; the entry for the section nearest the top of the page is marked current. */
export function ProfileRail() {
  const { t } = useTranslation("studio");
  const [current, setCurrent] = useState<string>(ITEMS[0].id);

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const first = ITEMS.find((item) => visible.has(item.id));
        if (first) setCurrent(first.id);
      },
      { rootMargin: "-120px 0px -55% 0px" },
    );
    for (const item of ITEMS) {
      const node = document.getElementById(item.id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <nav aria-label={t("profile.rail")} className="sticky top-[122px] grid gap-0.5 self-start max-lg:hidden">
      {ITEMS.map(({ id, icon: Icon, key }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={current === id ? "true" : undefined}
          className={cn(
            "flex h-[38px] items-center gap-2.5 rounded-[10px] px-3 text-sm font-bold [&_svg]:size-4",
            current === id ? "bg-surface text-fg shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)] [&_svg]:text-brand" : "text-fg-muted hover:bg-soft hover:text-fg [&_svg]:text-fg-subtle",
          )}
        >
          <Icon aria-hidden />{t(key)}
        </a>
      ))}
    </nav>
  );
}
