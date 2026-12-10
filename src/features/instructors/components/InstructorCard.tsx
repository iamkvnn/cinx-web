import { useEffect, useRef, useState, type ReactNode } from "react";
import { BadgeCheck, GraduationCap, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { InstructorPublicResponse } from "@/shared/types";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { ProfileTabs } from "./ProfileTabs";
import type { InstructorPageState } from "../lib/instructorUrl";
import { headline, monthYear } from "../lib/profile-text";
import { InstructorFace } from "./InstructorFace";
import { InstructorMetaLines } from "./InstructorMetaLines";
import "../instructors.css";

interface InstructorCardProps {
  profile: InstructorPublicResponse;
  tab: InstructorPageState["tab"];
  onTab: (tab: InstructorPageState["tab"]) => void;
  onShare: () => void;
  children: ReactNode;
}

/**
 * The top of /instructors/:id: one wide profile card across the page, the way a Kaggle profile opens (ui-spec in
 * claude-dev/2026-11-01-ui-v2-instructor-page). A ringed portrait
 * with the cinx mark and the partner credential under it; the name large, the bio's first sentence, then icon-led
 * lines that say the figures in words. A brand flourish fills the card's right side. Scrolling past it pins a slim
 * bar with the face, the name and the tabs; the courses then use the whole width.
 */
export function InstructorCard({ profile, tab, onTab, onShare, children }: InstructorCardProps) {
  const { t } = useTranslation("instructors");
  const heroRef = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(false);
  const joined = monthYear(profile.joinedAt);
  const lead = headline(profile.bio);
  const cats = [...profile.categories].sort((a, b) => b.courseCount - a.courseCount);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const io = new IntersectionObserver(([entry]) => setPinned(!entry.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div className="mx-auto max-w-[1600px] px-8 pt-8 max-sm:px-4 max-sm:pt-4">
        <section ref={heroRef} className="ins-card relative overflow-hidden rounded-xl shadow-sm ring-1 ring-line">
          <Flourish />
          <div className="relative grid grid-cols-1 gap-8 p-10 max-md:gap-6 max-md:p-6 max-sm:p-5 md:grid-cols-[auto_minmax(0,1fr)] lg:gap-14 lg:px-14 2xl:py-14">
            <div className="grid justify-items-start gap-5 md:justify-items-center">
              <span className="relative block">
                <span className="block size-28 rounded-full bg-surface p-1.5 ring-4 ring-brand md:size-44 lg:size-52">
                  <span className="block size-full overflow-hidden rounded-full"><InstructorFace src={profile.avatarUrl} name={profile.name} className="text-4xl lg:text-6xl" /></span>
                </span>
                <span className="absolute bottom-1 right-1 grid size-9 place-items-center rounded-full bg-ink text-white ring-4 ring-surface md:bottom-3 md:right-3 md:size-11">
                  <BadgeCheck aria-hidden className="size-5 md:size-6" />
                </span>
              </span>
              <p className="m-0 flex items-center gap-3 text-left" title={t("verified")}>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-subtle text-brand"><GraduationCap aria-hidden className="size-5" /></span>
                <span className="grid">
                  <b className="text-sm font-semibold text-fg">{t("v2.partner")}</b>
                  <span className="text-sm text-fg-muted">{joined ? t("v2.verifiedSince", { date: joined }) : t("verifiedShort")}</span>
                </span>
              </p>
            </div>

            <div className="grid min-w-0 content-center justify-items-start gap-4">
              <span className="text-sm text-fg-muted">{t("v2.eyebrow")}</span>
              <h1 className="m-0 -mt-2 text-4xl font-semibold leading-tight tracking-tight text-fg sm:text-5xl">{profile.name}</h1>
              {lead ? <p className="m-0 max-w-2xl text-lg leading-relaxed text-fg-muted">{lead}</p> : null}
              <InstructorMetaLines profile={profile} className="mt-1" />
              {cats.length ? (
                <ul aria-label={t("v2.expertise")} className="m-0 mt-1 flex list-none flex-wrap gap-2 p-0">
                  {cats.map((c) => <li key={c.id}><Badge tone="neutral" className="bg-surface/80 shadow-xs ring-1 ring-line">{c.name}</Badge></li>)}
                </ul>
              ) : null}
            </div>
          </div>
          <Tooltip content={t("share.tooltip")}>
            <Button variant="secondary" size="icon" aria-label={t("share.label")} onClick={onShare} className="absolute right-4 top-4 bg-surface/80 backdrop-blur">
              <Share2 aria-hidden />
            </Button>
          </Tooltip>
        </section>
      </div>

      <div className="sticky top-16 z-sticky mt-6 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-8 max-sm:px-4">
          <span aria-hidden={!pinned} className={cn("flex min-w-0 shrink-0 items-center gap-3 overflow-hidden transition-[max-width,opacity] duration-slow ease-standard", pinned ? "max-w-sm opacity-100" : "pointer-events-none max-w-0 opacity-0")}>
            <span className="block size-9 shrink-0 overflow-hidden rounded-full ring-2 ring-brand"><InstructorFace src={profile.avatarUrl} name={profile.name} className="text-xs" /></span>
            <b className="truncate text-base font-semibold text-fg max-md:hidden">{profile.name}</b>
          </span>
          <div className="min-w-0">
            <ProfileTabs value={tab} courseCount={profile.publishedCourseCount} onChange={onTab} />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1600px] px-8 pb-20 pt-2 max-sm:px-4">{children}</div>
    </>
  );
}

/** The card's right side: a brand-to-pop wash crossed by wide pale arcs. */
function Flourish() {
  return (
    <span aria-hidden className="ins-flourish pointer-events-none absolute inset-y-0 right-0 w-3/5 max-md:w-full">
      <svg viewBox="0 0 600 400" preserveAspectRatio="xMaxYMid slice" className="size-full">
        <g fill="none" className="stroke-surface" strokeWidth="10" strokeOpacity="0.7">
          <path d="M620 -40C420 40 340 220 420 440" />
          <path d="M700 60C520 120 470 300 560 460" />
          <path d="M300 -60C380 120 560 180 700 140" />
        </g>
      </svg>
    </span>
  );
}
