import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Ellipsis, VolumeX } from "lucide-react";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";
import { Button } from "@/shared/ui/Button";
import { BOTS } from "../demo";
import { PREVIEW_PERSON, usePersonToggles, type CampusPerson, type HostMoves } from "../lib/people";
import { useModeration, type HiddenPeople } from "../lib/moderation";
import type { CampusHandle, CampusSnapshot } from "../scene/engine";
import { PersonMenu, PersonMenuAt } from "./PersonMenu";

type Moves = (p: CampusPerson) => HostMoves | undefined;

/**
 * The people layer of the world: loads the viewer's mute and block lists, hands them to the engine, and opens a
 * person's menu where the viewer clicked or tapped them.
 */
export function WorldPeople({ handle, viewer, moves, onReport }: { handle: CampusHandle | null; viewer: string | null; moves: Moves; onReport: (p: CampusPerson) => void }) {
  const load = useModeration((s) => s.load);
  const muted = useModeration((s) => s.muted);
  const blocked = useModeration((s) => s.blocked);
  const [pick, setPick] = useState<{ person: CampusPerson; at: { x: number; y: number } } | null>(() =>
    // up and to the left, so the menu, with its friend action, clears the map tip (bottom on phones, top right above)
    previewProposal("cmp-person") ? { person: PREVIEW_PERSON, at: { x: Math.round(window.innerWidth / 4), y: Math.round(window.innerHeight * 0.3) } } : null);

  useEffect(() => {
    load(viewer);
    // the people preview shows the lists with someone in each
    if (previewProposal("cmp-people")) useModeration.setState({ muted: { [BOTS.names[24]]: BOTS.names[24] }, blocked: { [BOTS.names[17]]: BOTS.names[17] } });
  }, [load, viewer]);
  useEffect(() => {
    handle?.setHidden({ muted: new Set(Object.keys(muted)), blocked: new Set(Object.keys(blocked)) });
  }, [handle, muted, blocked]);
  useEffect(() => {
    if (!handle) return;
    handle.onPersonPick((person, at) => setPick({ person, at }));
    return () => handle.onPersonPick(null);
  }, [handle]);

  return <PersonMenuAt pick={pick} onClose={() => setPick(null)} onReport={onReport} host={pick ? moves(pick.person) : undefined} friend={!!handle?.online || isPreviewFrame()} />;
}

/** The "people near you" popover: who hears the viewer's chat, each with their menu, then whom the viewer muted or blocked. */
export function NearbyPeople({ snap, moves, onReport, friend }: { snap: CampusSnapshot | null; moves: Moves; onReport: (p: CampusPerson) => void; friend?: boolean }) {
  const { t } = useTranslation("campus");
  const muted = useModeration((s) => s.muted);
  const blocked = useModeration((s) => s.blocked);
  const nearby = snap?.nearby ?? [];
  return (
    <div className="grid gap-3">
      <div>
        <b className="block text-sm">{t("hud.nearby")}</b>
        <p className="m-0 text-xs text-fg-muted">{t("hud.nearbyHint")}</p>
      </div>
      {nearby.length ? (
        <ul className="-mx-1 m-0 grid max-h-64 list-none gap-0.5 overflow-y-auto p-1">
          {nearby.map((n) => {
            const person: CampusPerson = { id: n.id, userId: n.userId, name: n.name, color: n.color, status: n.status };
            return (
              <li key={n.id} className="flex items-center gap-2 rounded-md py-0.5 pl-1 text-sm font-medium hover:bg-soft">
                <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: n.color }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{n.name}</span>
                  {n.status && <span className="block truncate text-xs font-normal text-fg-muted">{n.status}</span>}
                </span>
                {n.userId in muted && <VolumeX aria-label={t("people.mutedTag")} className="size-3.5 shrink-0 text-fg-muted" />}
                <PersonMenu
                  person={person}
                  onReport={onReport}
                  host={moves(person)}
                  friend={friend}
                  trigger={<Button size="iconSm" variant="ghost" aria-label={t("people.options", { name: n.name })}><Ellipsis aria-hidden /></Button>}
                />
              </li>
            );
          })}
        </ul>
      ) : <p className="m-0 text-sm text-fg-muted">{t("hud.nearbyNone")}</p>}
      <HiddenList title={t("people.blockedList")} people={blocked} undo={t("people.unblock")} kind="block" />
      <HiddenList title={t("people.mutedList")} people={muted} undo={t("people.unmute")} kind="mute" />
    </div>
  );
}

/** Whom the viewer blocked or muted, newest first, each with its undo; nothing when the list is empty. */
function HiddenList({ title, people, undo, kind }: { title: string; people: HiddenPeople; undo: string; kind: "block" | "mute" }) {
  const toggles = usePersonToggles();
  const list = useMemo(() => Object.entries(people).reverse(), [people]);
  if (!list.length) return null;
  return (
    <section className="grid gap-1 border-t border-line pt-2.5">
      <h3 className="m-0 text-xs font-bold uppercase tracking-wide text-fg-muted">{title} · {list.length}</h3>
      <ul className="-mx-1 m-0 grid max-h-36 list-none gap-0.5 overflow-y-auto p-1">
        {list.map(([userId, name]) => (
          <li key={userId} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <Button size="sm" variant="ghost" aria-label={`${undo} ${name}`} onClick={() => toggles[kind]({ userId, name }, false)}>{undo}</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
