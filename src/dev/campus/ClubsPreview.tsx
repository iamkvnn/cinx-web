import { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClubCreateDialog } from "@/features/campus/clubs/ClubCreateDialog";
import { ClubDirectory } from "@/features/campus/clubs/ClubDirectory";
import { ClubOwnerPanel, type ClubOwnerTab } from "@/features/campus/clubs/ClubOwnerPanel";
import { useHostMoves, type BansView } from "@/features/campus/lib/people";
import type { BannedUser, RosterPlayer } from "@/features/campus/net/link";
import { useCampusClubs } from "@/features/campus/api/clubs";
import { Button } from "@/shared/ui/Button";
import { TooltipProvider } from "@/shared/ui/Tooltip";
import "@/features/campus/campus.css";

export type ClubsPreviewOpen = "none" | "create" | ClubOwnerTab;

const ROSTER: RosterPlayer[] = [
  { id: "s-1", userId: "u-ha", name: "Ngô Thu Hà", color: "#ec6a5c", seat: "study:0:1", hand: false, handAt: null, host: false },
  { id: "s-2", userId: "u-khoa", name: "Phan Đăng Khoa", color: "#4f8fe8", seat: "lecture:1:2", hand: true, handAt: 2, host: false },
  { id: "s-3", userId: "u-nhi", name: "Lý Yến Nhi", color: "#55b86a", seat: "", hand: false, handAt: null, host: false },
  { id: "s-4", userId: "u-tuan", name: "Đỗ Minh Tuấn", color: "#8b6cf0", seat: "lecture:0:1", hand: true, handAt: 1, host: false },
];
const noop = () => undefined;

/** Dev only: the club pieces on fixtures, over a dark campus-like ground; `open` opens one dialog. */
export function ClubsPreview({ open: initial = "none" }: { open?: ClubsPreviewOpen }) {
  const [open, setOpen] = useState<ClubsPreviewOpen>(initial);
  const [players, setPlayers] = useState(ROSTER);
  const [banned, setBanned] = useState<BannedUser[]>([{ userId: "u-huy", name: "Bùi Gia Huy", bannedAt: "2026-11-01T09:00:00Z" }]);
  // the room's answers, played locally: a kick or a ban takes the person out of the roster
  const send = (type: string, payload?: unknown) => {
    const p = payload as { sessionId?: string; userId?: string };
    const gone = players.find((x) => x.id === p.sessionId || x.userId === p.userId);
    setPlayers((list) => list.filter((x) => x !== gone));
    if (type === "ban" && gone) setBanned((b) => [{ userId: gone.userId, name: gone.name, bannedAt: new Date().toISOString() }, ...b]);
  };
  const moves = useHostMoves(send, "club");
  const bans: BansView = { users: banned, failed: false, retry: noop, pending: new Set(), unban: (u) => setBanned((b) => b.filter((x) => x.userId !== u.userId)) };
  const [entered, setEntered] = useState<string | null>(null);
  const clubs = useCampusClubs();
  const owned = clubs.data?.find((c) => c.mine);
  const owner = open === "info" || open === "privacy" || open === "members";
  return (
    <div className="min-h-dvh bg-ink p-4 font-learn text-fg">
      <div className="mx-auto grid max-w-md gap-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setOpen("create")}>Create</Button>
          <Button size="sm" variant="secondary" disabled={!owned} onClick={() => setOpen("info")}>Owner</Button>
          {entered && <span className="self-center text-xs text-white">entered: {entered}</span>}
        </div>
        <div className="campus-chunk p-4">
          <ClubDirectory onEnter={setEntered} onCreate={() => setOpen("create")} />
        </div>
      </div>
      <ClubCreateDialog open={open === "create"} onClose={() => setOpen("none")} />
      {owned && owner && (
        <ClubOwnerPanel
          open onClose={() => setOpen("none")} club={owned} defaultTab={open as ClubOwnerTab}
          people={{ roster: { players, failed: false, retry: noop, refresh: noop }, moves, onReport: noop }}
          bans={bans} here={players.length}
        />
      )}
    </div>
  );
}

/** Mounts the preview over the current page (a preview frame, so the fixtures answer); used by the Playwright shots. */
// eslint-disable-next-line react-refresh/only-export-components
export function mountClubsPreview(open: ClubsPreviewOpen = "none") {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:0;overflow:auto;z-index:55";
  document.body.append(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  createRoot(host).render(
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={200}>
        <MemoryRouter><ClubsPreview open={open} /></MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}
