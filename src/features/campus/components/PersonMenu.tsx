import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { Ban, Eye, EyeOff, Flag, Mic, MicOff, UserX, UsersRound, Volume2, VolumeX } from "lucide-react";
import { FriendButton } from "@/features/friends";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { useModeration } from "../lib/moderation";
import { usePersonToggles, type CampusPerson, type HostMoves } from "../lib/people";
import { useSessionInviter } from "../sessions/inviter";

/** `friend`: offer "Kết bạn" (only for real people: online, or a preview). */
type ItemsProps = { person: CampusPerson; onReport: (p: CampusPerson) => void; host?: HostMoves; friend?: boolean };

function PersonItems({ person, onReport, host, friend }: ItemsProps) {
  const { t } = useTranslation("campus");
  const muted = useModeration((s) => person.userId in s.muted);
  const blocked = useModeration((s) => person.userId in s.blocked);
  const toggles = usePersonToggles();
  const invite = useSessionInviter((s) => s.invite);
  return (
    <>
      <div className="grid gap-0.5 px-2 pb-1 pt-1.5">
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden className="size-3 shrink-0 rounded-full ring-2 ring-surface" style={{ background: person.color }} />
          <b className="min-w-0 truncate text-sm">{person.name}</b>
        </span>
        {person.status && <span className="line-clamp-2 pl-5 text-xs text-fg-muted">{person.status}</span>}
        {friend && <FriendButton userId={person.userId} name={person.name} className="mt-1.5 pl-5" />}
      </div>
      {invite && !blocked && person.id && <DropdownMenuItem onSelect={() => invite(person)}><UsersRound aria-hidden />{t("session.invite")}</DropdownMenuItem>}
      {/* a block hides their chat too, so mute is offered only while not blocked */}
      {!blocked && (
        <DropdownMenuItem onSelect={() => toggles.mute(person, !muted)}>
          {muted ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}{muted ? t("people.unmute") : t("people.mute")}
        </DropdownMenuItem>
      )}
      <DropdownMenuItem onSelect={() => toggles.block(person, !blocked)}>
        {blocked ? <Eye aria-hidden /> : <EyeOff aria-hidden />}{blocked ? t("people.unblock") : t("people.block")}
      </DropdownMenuItem>
      {person.id && <DropdownMenuItem onSelect={() => onReport(person)}><Flag aria-hidden />{t("people.report")}</DropdownMenuItem>}
      <p className="m-0 max-w-60 px-2 pb-1.5 pt-1 text-xs text-fg-muted">{t("people.onlyYou")}</p>
      {(host?.kick || host?.ban || host?.mic) && (
        <>
          <DropdownMenuSeparator />
          {host.mic && (
            <DropdownMenuItem onSelect={host.mic.toggle}>
              {host.mic.muted ? <Mic aria-hidden /> : <MicOff aria-hidden />}{host.mic.muted ? t("people.micAllow") : t("people.micMute")}
            </DropdownMenuItem>
          )}
          {host.kick && <DropdownMenuItem onSelect={host.kick} className="text-bad-strong focus:bg-bad-subtle focus:text-bad-strong"><UserX aria-hidden />{t("people.kick")}</DropdownMenuItem>}
          {host.ban && <DropdownMenuItem onSelect={host.ban} className="text-bad-strong focus:bg-bad-subtle focus:text-bad-strong"><Ban aria-hidden />{t("people.ban")}</DropdownMenuItem>}
        </>
      )}
    </>
  );
}

/**
 * One person's actions for this viewer: mute, block, report, and the host's remove/ban when given. Non-modal, so the
 * report dialog or a confirm can open from it.
 */
export function PersonMenu({ trigger, align = "end", ...items }: ItemsProps & { trigger: ReactElement; align?: "start" | "end" }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="z-float w-60"><PersonItems {...items} /></DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The same menu opened at a point of the screen: where the viewer clicked or tapped someone in the world. */
export function PersonMenuAt({ pick, onClose, onReport, host, friend }: { pick: { person: CampusPerson; at: { x: number; y: number } } | null; onClose: () => void; onReport: (p: CampusPerson) => void; host?: HostMoves; friend?: boolean }) {
  return (
    <DropdownMenu open={!!pick} onOpenChange={(o) => !o && onClose()} modal={false}>
      <DropdownMenuTrigger asChild>
        <span aria-hidden className="pointer-events-none fixed size-px" style={{ left: pick?.at.x ?? 0, top: pick?.at.y ?? 0 }} />
      </DropdownMenuTrigger>
      {pick && <DropdownMenuContent align="start" className="z-float w-60"><PersonItems person={pick.person} onReport={onReport} host={host} friend={friend} /></DropdownMenuContent>}
    </DropdownMenu>
  );
}
