import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, DoorOpen, Footprints, Search, Sparkle, X as Close, Lock, Users } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Kbd } from "@/shared/ui/Kbd";
import { cn } from "@/shared/lib/utils";
import { CampusMap, PLACE_ICON } from "../components/CampusMap";
import type { LucideIcon } from "lucide-react";
import { mapPoint, type MapPlace } from "../lib/places";
import type { HudProps } from "./hud-types";
import type { CampusClub } from "@/shared/types/campus-club";
import { Input } from "@/shared/ui/Field";
import type { CampusZone } from "@/shared/types";

// The map: its dialog and travel card, the quick-travel list, the first-visit tip and the key list.

export function KeyList({ view }: { view: string }) {
  const { t } = useTranslation("campus");
  const rows: [string, string][] = [
    ["W A S D", t("hud.keyList.move")],
    [view === "iso" ? "Click" : "Drag", view === "iso" ? t("hud.keyList.click") : t("hud.keyList.drag")],
    ["Scroll", t("hud.keyList.zoom")],
    ["Enter", t("hud.keyList.chat")],
    ["1–4", t("hud.keyList.emote")],
    ["E", t("hud.keyList.sit")],
    ["H", t("hud.keyList.hand")],
    ["M", t("hud.keyList.map")],
    ["V", t("hud.keyList.mic")],
  ];
  return (
    <dl className="m-0 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
      {rows.map(([k, v]) => <div key={k} className="contents"><dt><Kbd>{k}</Kbd></dt><dd className="m-0 text-sm text-fg-muted">{v}</dd></div>)}
    </dl>
  );
}

export function MapTip({ touch, onClose }: { touch?: boolean; onClose: () => void }) {
  const { t } = useTranslation("campus");
  return (
    <div role="status" className="campus-chunk-ink pointer-events-auto relative w-full p-3 text-sm">
      <b className="block">{t("hud.mapTipTitle")}</b>
      <p className="m-0 mt-0.5 text-white/80">{touch ? t("hud.mapTipTouch") : t("hud.mapTip")}</p>
      <Button size="sm" className="mt-2 bg-pop text-on-pop hover:bg-pop" onClick={onClose}>{t("hud.mapTipOk")}</Button>
    </div>
  );
}

/** The big map: the whole area with names, and every place listed with who is there and a way to walk to it. */
type Target = { label?: string; x: number; z: number; at: { x: number; y: number }; width: number };

export function MapDialog({ open, onClose, snap, places, counts, onWalk, onHop }: { open: boolean; onClose: () => void; snap: NonNullable<HudProps["snap"]>; places: MapPlace[]; counts: Map<string, number>; onWalk: (x: number, z: number) => void; onHop: (x: number, z: number) => void }) {
  const { t } = useTranslation("campus");
  // the spot picked on the map or in the list; its walk-or-hop choice sits on the map, next to it
  const [target, setTarget] = useState<Target | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const fromList = (p: MapPlace) => {
    const size = frame.current?.clientWidth ?? 400;
    setTarget({ label: p.label, x: p.go.x, z: p.go.z, at: mapPoint(snap.area, snap.camYaw, size, p.x, p.z), width: size });
  };
  const here = (p: MapPlace) => Math.hypot(p.x - snap.at.x, p.z - snap.at.z) < p.r;
  const status = (p: MapPlace) => {
    if (p.locked) return p.sub;
    if (p.kind === "arena") return t("hud.spotStatus.arena", { n: snap.quiz.index + 1, total: snap.quiz.total });
    if (p.kind === "lecture") return t("hud.spotStatus.lecture", { title: snap.lecture.title });
    const n = counts.get(p.id) ?? 0;
    return n ? t("hud.crowd", { count: n }) : t("hud.quiet");
  };
  const list = [...places].sort((a, b) => Number(!!a.locked) - Number(!!b.locked) || (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setTarget(null); onClose(); } }}>
      <DialogContent size="lg" className="md:max-w-4xl" title={t("hud.map")} description={t("hud.mapHint")}>
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
          <div ref={frame} className="relative aspect-square overflow-hidden rounded-lg ring-1 ring-line">
            <CampusMap variant="full" snap={snap} places={places} counts={counts} onPick={(p) => setTarget({ ...p, width: frame.current?.clientWidth ?? 400 })} />
            {target && (
              <TravelCard
                target={target}
                seconds={Math.max(1, Math.round(Math.hypot(target.x - snap.at.x, target.z - snap.at.z) / 5.4))}
                onWalk={() => { onWalk(target.x, target.z); setTarget(null); }}
                onHop={() => { onHop(target.x, target.z); setTarget(null); }}
                onClose={() => setTarget(null)}
              />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="m-0 mb-1 text-xs font-extrabold uppercase tracking-wide text-fg-subtle">{t("hud.places")}</h3>
            <ol className="m-0 grid list-none gap-0.5 p-0 max-md:max-h-56 max-md:overflow-y-auto scrollbar-thin [&>li]:min-w-0">
              {list.map((p) => {
                const Icon = p.locked ? Lock : PLACE_ICON[p.kind];
                const n = counts.get(p.id) ?? 0;
                return (
                  <li key={p.id} className="flex items-center gap-2.5 rounded-md p-2 transition-colors duration-fast hover:bg-soft">
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", `campus-map-chip-${p.locked ? "locked" : p.kind}`)}><Icon aria-hidden className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-sm">{p.label}</b>
                      <span className={cn("block truncate text-xs", n && !p.locked ? "font-semibold text-bad-strong" : "text-fg-muted")}>{here(p) ? t("hud.here") : status(p)}</span>
                    </span>
                    <Button variant={p.locked ? "ghost" : "soft"} size="sm" disabled={p.locked || here(p)} onClick={() => fromList(p)}>{t("hud.goTo")}</Button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** How to get to a picked place: walk (with the time it takes) or hop there. */
/** On the big map, at the picked spot: walk there (with the time it takes) or hop there. */
function TravelCard({ target, seconds, onWalk, onHop, onClose }: { target: Target; seconds: number; onWalk: () => void; onHop: () => void; onClose: () => void }) {
  const { t } = useTranslation("campus");
  const width = target.width;
  const cardW = Math.min(300, width - 16);
  // above the spot, or below it near the top; always inside the map
  const left = Math.max(8, Math.min(width - cardW - 8, target.at.x - cardW / 2));
  const below = target.at.y < 130;
  return (
    <>
      <span aria-hidden className="campus-map-target" style={{ left: target.at.x, top: target.at.y }} />
      <div
        role="group"
        aria-label={t("hud.travelTitle", { place: target.label ?? t("hud.thisSpot") })}
        className="campus-chunk campus-pop absolute grid gap-2 p-3"
        style={{ left, width: cardW, ...(below ? { top: target.at.y + 16 } : { bottom: `calc(100% - ${target.at.y - 16}px)` }) }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <span className="flex min-w-0 items-start gap-2">
          <span className="min-w-0 flex-1">
            <b className="block truncate text-sm">{target.label ?? t("hud.thisSpot")}</b>
            <span className="block text-xs text-fg-muted">{t("hud.travelHint")}</span>
          </span>
          <Button variant="ghost" size="iconSm" aria-label={t("hud.close")} onClick={onClose} className="-mr-1 -mt-1"><Close aria-hidden /></Button>
        </span>
        <span className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={onWalk} className="flex-1"><Footprints aria-hidden />{t("hud.walkFor", { s: seconds })}</Button>
          <Button variant="tactile" size="sm" onClick={onHop} autoFocus className="flex-1"><Sparkle aria-hidden />{t("hud.hop")}</Button>
        </span>
      </div>
    </>
  );
}

/** Quick travel (⌘/Ctrl K): type to find a place or a zone and hop there. */
export function QuickTravel({ open, onClose, places, zones, clubs, inZone, onPlace, onZone, onClub, onPlaza }: {
  open: boolean; onClose: () => void; places: MapPlace[]; zones: CampusZone[]; clubs: CampusClub[]; inZone: boolean; onClub: (c: CampusClub) => void;
  onPlace: (p: MapPlace) => void; onZone: (id: string) => void; onPlaza: () => void;
}) {
  const { t } = useTranslation("campus");
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  // a launcher opens empty: the last trip's words would otherwise prefix the next search
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQ("");
      setAt(0);
    }
  }
  const needle = q.trim().toLowerCase();
  type Row = { key: string; icon: LucideIcon; label: string; sub: string; go: () => void; locked?: boolean };
  const rows: Row[] = [
    ...(inZone ? [{ key: "plaza", icon: ArrowLeft, label: t("hud.toPlazaNow"), sub: t("hud.plaza"), go: onPlaza }] : []),
    // zone gates are listed once, as zones below
    ...places.filter((p) => !p.locked && p.kind !== "gate").map((p) => ({ key: p.id, icon: PLACE_ICON[p.kind], label: p.label, sub: inZone ? t("hud.quickHere") : t("hud.plaza"), go: () => onPlace(p) })),
    ...[...zones].sort((a, b) => Number(b.canEnter) - Number(a.canEnter)).map((z) => ({
      key: `z-${z.id}`, icon: z.canEnter ? DoorOpen : Lock, label: z.title,
      sub: z.canEnter ? t("hot.host", { name: z.ownerName }) : t("lobby.locked", { owner: z.ownerName }),
      go: () => onZone(z.id), locked: !z.canEnter,
    })),
    ...clubs.filter((c) => c.canEnter).map((c) => ({
      key: `c-${c.id}`, icon: Users, label: c.title, sub: c.mine ? t("hud.clubMine") : t("hud.clubOf", { name: c.ownerName }), go: () => onClub(c),
    })),
  ].filter((r) => !needle || `${r.label} ${r.sub}`.toLowerCase().includes(needle));
  const choose = (r?: Row) => r && !r.locked && r.go();
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { onClose(); setQ(""); setAt(0); } }}>
      <DialogContent size="md" title={t("hud.quick")} description={t("hud.quickHint")}>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(rows.length - 1, i + 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
              if (e.key === "Enter") { e.preventDefault(); choose(rows[at]); }
            }}
            placeholder={t("hud.quickSearch")}
            aria-label={t("hud.quickSearch")}
            className="pl-9"
          />
        </div>
        <ol className="m-0 mt-3 grid max-h-96 list-none gap-0.5 overflow-y-auto scrollbar-thin p-0 [&>li]:min-w-0" role="listbox" aria-label={t("hud.quick")}>
          {rows.map((r, i) => {
            const Icon = r.icon;
            return (
              <li key={r.key} role="option" aria-selected={i === at}>
                <button
                  type="button"
                  disabled={r.locked}
                  onMouseEnter={() => setAt(i)}
                  onClick={() => choose(r)}
                  className={cn("flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors duration-fast disabled:opacity-60", i === at && !r.locked ? "bg-brand-subtle" : "hover:bg-soft")}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-soft"><Icon aria-hidden className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm">{r.label}</b>
                    <span className="block truncate text-xs text-fg-muted">{r.sub}</span>
                  </span>
                  {!r.locked && <Kbd className={cn(i === at ? "" : "invisible")}>Enter</Kbd>}
                </button>
              </li>
            );
          })}
          {!rows.length && <li className="p-3 text-sm text-fg-muted">{t("hud.quickNone")}</li>}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
