import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronDown, Lock, MapPin, Tent, UsersRound } from "lucide-react";
import { CampusApi } from "@/shared/api/endpoints/campus-api";
import { CampusClubsApi } from "@/shared/api/endpoints/campus-clubs-api";
import { isEmbedded } from "@/shared/config/embed";
import { isPreviewFrame } from "@/shared/config/preview";
import { Button } from "@/shared/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Tooltip } from "@/shared/ui/Tooltip";

interface Place { id: string; title: string; online: number; kind: "zone" | "club"; private?: boolean }

/**
 * From a lesson to the campus: into the zone of the course's instructor or one of the learner's clubs, where the
 * lesson is pinned to a session. One place is a plain link, several a menu. Nothing shows when there is no place
 * the learner may enter, or inside the campus's own lesson frame.
 */
export function StudyAtCampusLink({ courseId, lessonId, instructorId }: { courseId: string; lessonId: string; instructorId?: string }) {
  const { t } = useTranslation("campus");
  const enabled = !isEmbedded();
  // the same keys as the lobby's zones and clubs, so they share one read
  const zones = useQuery({ queryKey: ["campus", "zones"], queryFn: async () => (await CampusApi.zones()).data, staleTime: 60_000, retry: false, enabled });
  const clubs = useQuery({ queryKey: ["campus", "clubs", "all"], queryFn: async () => (await CampusClubsApi.list()).data ?? [], staleTime: 60_000, retry: false, enabled });
  const open = zones.data?.filter((z) => z.open && z.canEnter) ?? [];
  // the preview's course and zones name different people, so it borrows the first open zone
  const zone = open.find((z) => z.ownerId === instructorId) ?? (import.meta.env.DEV && isPreviewFrame() ? open[0] : undefined);
  // the learner's clubs: owned, or private ones they joined; public clubs of others are anyone's and would crowd the menu
  const own = (clubs.data ?? []).filter((c) => c.canEnter && (c.mine || c.privacy === "private"));
  const places: Place[] = [
    ...(zone ? [{ id: zone.id, title: zone.title, online: zone.online, kind: "zone" as const }] : []),
    ...own.map((c) => ({ id: c.id, title: c.title, online: c.online, kind: "club" as const, private: c.privacy === "private" })),
  ];
  if (!enabled || !places.length) return null;
  const to = (p: Place) => `/campus?zone=${encodeURIComponent(p.id)}&course=${encodeURIComponent(courseId)}&lesson=${encodeURIComponent(lessonId)}`;
  const label = <><UsersRound aria-hidden /><span className="max-md:sr-only">{t("session.studyAtCampus")}</span></>;

  if (places.length === 1) {
    return (
      <Tooltip content={t("session.studyAtCampusIn", { zone: places[0].title })}>
        <Button asChild variant="soft" size="sm" className="shrink-0 max-md:w-10 max-md:px-0">
          <Link to={to(places[0])} aria-label={t("session.studyAtCampus")}>{label}</Link>
        </Button>
      </Tooltip>
    );
  }
  const item = (p: Place) => {
    const Icon = p.kind === "zone" ? MapPin : p.private ? Lock : Tent;
    return (
      <DropdownMenuItem key={p.id} asChild>
        <Link to={to(p)} className="gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-brand"><Icon aria-hidden className="size-4" /></span>
          <span className="grid min-w-0">
            <b className="truncate text-sm">{p.title}</b>
            <span className="text-xs text-fg-muted">{p.online > 0 ? t("session.studyAtCampusOnline", { count: p.online }) : t("session.studyAtCampusQuiet")}</span>
          </span>
        </Link>
      </DropdownMenuItem>
    );
  };
  const zonePlace = places.find((p) => p.kind === "zone");
  const clubPlaces = places.filter((p) => p.kind === "club");
  return (
    <DropdownMenu>
      <Tooltip content={t("session.studyAtCampusPick")}>
        <DropdownMenuTrigger asChild>
          <Button variant="soft" size="sm" aria-label={t("session.studyAtCampus")} className="shrink-0 max-md:w-10 max-md:px-0">
            {label}<ChevronDown aria-hidden className="max-md:hidden" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-72">
        <p className="m-0 px-2 pb-1 pt-1.5 text-xs font-semibold text-fg-muted">{t("session.studyAtCampusPick")}</p>
        {zonePlace && item(zonePlace)}
        {zonePlace && clubPlaces.length > 0 && <DropdownMenuSeparator />}
        {clubPlaces.length > 0 && <p className="m-0 px-2 pb-1 pt-1.5 text-xs font-semibold text-fg-muted">{t("session.studyAtCampusClubs")}</p>}
        {clubPlaces.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
