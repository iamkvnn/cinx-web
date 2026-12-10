import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, BookOpen, Compass, DoorOpen, Lock, Users } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { cn } from "@/shared/lib/utils";
import type { HudProps } from "./hud-types";
import { ClubDirectory } from "../clubs/ClubDirectory";
import type { CampusClub } from "@/shared/types/campus-club";
import { Upcoming } from "./LobbyA";
import { Link } from "react-router";
import { gateAt, ZONE_LOTS, type Hotspot } from "../scene/world";
import { Input } from "@/shared/ui/Field";
import type { CampusEvent, CampusZone } from "@/shared/types";

// The dialog the place the viewer stands at opens.

/** What an interactive place opens: the library's way to courses, the notice board's agenda, a zone's card. */
export function HotspotDialog({ spot, zones, events, copy, onClose, onWalk, onEnter, clubs, onEnterClub, onCreateClub }: {
  spot: Hotspot | null; zones: CampusZone[]; events: CampusEvent[]; copy: HudProps["copy"]; onClose: () => void; onWalk: (x: number, z: number) => void;
  onEnter: (zoneId: string) => void; clubs: CampusClub[]; onEnterClub: (club: CampusClub) => void; onCreateClub: () => void;
}) {
  const { t } = useTranslation("campus");
  const [query, setQuery] = useState("");
  const zone = spot?.kind === "zone" ? zones.find((z) => z.id === spot.zoneId) : undefined;
  const live = zone ? events.find((e) => e.live && e.zoneId === zone.id) : undefined;
  return (
    <Dialog open={!!spot} onOpenChange={(o) => !o && onClose()}>
      {spot?.kind === "library" && (
        <DialogContent size="sm" title={t("hot.libraryTitle")} description={t("hot.libraryText")}>
          <div className="grid gap-2">
            <Button asChild variant="tactile" className="justify-start"><Link to="/my-learning"><BookOpen aria-hidden />{t("hot.myCourses")}</Link></Button>
            <Button asChild variant="secondary" className="justify-start"><Link to="/courses"><Compass aria-hidden />{t("hot.explore")}</Link></Button>
          </div>
        </DialogContent>
      )}
      {spot?.kind === "notice" && (
        <DialogContent size="md" title={t("hot.noticeTitle")} description={t("hot.noticeText")}>
          <Upcoming loading={false} events={events.filter((e) => !e.live)} />
        </DialogContent>
      )}
      {spot?.kind === "directory" && (
        <DialogContent size="md" title={t("hot.directoryTitle")} description={t("hot.directoryText")}>
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("hot.search")} aria-label={t("hot.search")} />
          <ol className="m-0 mt-3 grid max-h-96 list-none gap-0.5 overflow-y-auto scrollbar-thin p-0 [&>li]:min-w-0">
            {[...zones]
              .sort((a, b) => Number(b.canEnter) - Number(a.canEnter))
              .filter((z) => `${z.title} ${z.ownerName} ${z.subtitle}`.toLowerCase().includes(query.trim().toLowerCase()))
              .map((z) => {
                const lot = copy.zones.findIndex((c) => c.id === z.id);
                const onStreet = lot >= 0 && lot < ZONE_LOTS.length;
                const live = events.some((e) => e.live && e.zoneId === z.id);
                return (
                  <li key={z.id} className="flex items-center gap-3 rounded-md p-2 transition-colors duration-fast hover:bg-soft">
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", z.canEnter ? "campus-map-chip-gate" : "campus-map-chip-locked")}>{z.canEnter ? <DoorOpen aria-hidden className="size-4" /> : <Lock aria-hidden className="size-4" />}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-sm">{z.title}</b>
                      <span className="block truncate text-xs text-fg-muted">
                        {live ? <span className="font-semibold text-bad-strong">{t("lobby.live")} · </span> : null}
                        {z.canEnter ? t("hot.host", { name: z.ownerName }) : t("lobby.locked", { owner: z.ownerName })}
                      </span>
                    </span>
                    {!z.canEnter ? (
                      <Button asChild variant="ghost" size="sm"><Link to="/courses">{t("lobby.viewCourses")}</Link></Button>
                    ) : onStreet ? (
                      <Button variant="soft" size="sm" onClick={() => { const g = gateAt(lot); onWalk(g.x, g.z); }}>{t("hot.goGate")}</Button>
                    ) : (
                      <Button variant="soft" size="sm" onClick={() => onEnter(z.id)}>{t("hot.teleport")}</Button>
                    )}
                  </li>
                );
              })}
          </ol>
          <ClubDirectory
            className="mt-5"
            onEnter={(id) => { const c = clubs.find((x) => x.id === id); if (c) onEnterClub(c); }}
            onCreate={onCreateClub}
          />
        </DialogContent>
      )}
      {spot?.kind === "zone" && zone && (
        <DialogContent
          size="sm"
          title={zone.title}
          description={zone.subtitle}
          footer={zone.canEnter ? (
            <Button variant="tactile" onClick={() => (spot.gate ? onWalk(spot.gate.x, spot.gate.z) : onEnter(zone.id))}>{t("hot.enter")}<ArrowRight aria-hidden /></Button>
          ) : (
            <Button asChild variant="secondary"><Link to="/courses">{t("lobby.viewCourses")}</Link></Button>
          )}
        >
          <ul className="m-0 grid list-none gap-2 p-0 text-sm">
            <li className="flex items-center gap-2"><Users aria-hidden className="size-4 text-fg-muted" />{t("hot.host", { name: zone.ownerName })}</li>
            <li className="flex items-center gap-2"><span className="campus-live-dot size-2 rounded-full bg-ok text-ok" />{zone.online ? t("lobby.zoneHere", { count: zone.online }) : t("lobby.zoneQuiet")}</li>
            {live && <li className="flex items-center gap-2 font-semibold text-bad-strong"><span className="campus-live-dot size-2 rounded-full bg-bad text-bad" />{t("hot.liveNow", { title: live.title })}</li>}
            {!zone.canEnter && <li className="flex items-center gap-2 text-fg-muted"><Lock aria-hidden className="size-4" />{t("lobby.locked", { owner: zone.ownerName })}</li>}
          </ul>
        </DialogContent>
      )}
    </Dialog>
  );
}
