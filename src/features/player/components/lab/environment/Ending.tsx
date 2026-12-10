import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Download, TimerOff } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Tooltip } from "@/shared/ui/Tooltip";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { LabEnvironmentApi } from "@/shared/api/endpoints/lab-api";
import type { LabEnvironmentView } from "@/shared/types/lab-environment";
import { clock, leftMs, useNow } from "./model";
import { SubmitButton } from "./Session";
import type { Machine } from "./use-lab-environment";

const WARN_MS = 10 * 60_000;
const LAST_MS = 3 * 60_000;

/** The time left once it is under 10 minutes, and whether it is the last stretch; null before that or off the machine. */
function useEnding(machine: Machine) {
  const now = useNow(machine.phase === "READY");
  if (machine.phase !== "READY" || !machine.session) return null;
  const ms = leftMs(machine.session, now);
  return ms > 0 && ms < WARN_MS ? { ms, last: ms < LAST_MS } : null;
}

/** "Tải thư mục về": the work dir as a .tar.gz from the runner (≤ 50 MB), so the work outlives the machine. */
export function DownloadWork({ view, machine, compact, className }: { view: LabEnvironmentView; machine: Machine; compact?: boolean; className?: string }) {
  const { t } = useTranslation("player");
  const add = useToastStore((s) => s.addToast);
  const name = `${view.workDir.split("/").pop() || "lab"}.tar.gz`;
  const [busy, setBusy] = useState(false);
  const sessionId = machine.session?.id;
  // the runner answers with the file as an attachment; the browser saves it, the page stays
  const download = async () => {
    if (!sessionId || busy) return;
    setBusy(true);
    add(t("lab.env.ending.downloading", { name }), "info");
    try {
      const ticket = (await LabEnvironmentApi.archiveTicket(sessionId)).data;
      if (!ticket) throw new Error("no ticket");
      const a = document.createElement("a");
      a.href = ticket.archiveUrl;
      a.download = name;
      a.rel = "noopener";
      a.click();
    } catch {
      add(t("lab.env.ending.downloadFailed"), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Tooltip content={t("lab.env.ending.downloadTip", { dir: view.workDir })}>
      <Button variant="secondary" size="sm" onClick={() => void download()} loading={busy} disabled={!sessionId} className={className}>
        <Download aria-hidden /><span className={cn(compact && "max-xl:sr-only")}>{t("lab.env.ending.download")}</span>
      </Button>
    </Tooltip>
  );
}

/** Concept A: a strip over the machine window under 10 minutes; it turns bad in the last 3. */
export function EndingBanner({ view, machine }: { view: LabEnvironmentView; machine: Machine }) {
  const { t } = useTranslation("player");
  const ending = useEnding(machine);
  if (!ending) return null;
  return (
    <div role="status" className={cn("flex shrink-0 items-center gap-3 px-4 py-2 text-sm animate-fade-in", ending.last ? "bg-bad-subtle text-bad-strong" : "bg-warn-subtle text-warn-strong")}>
      <TimerOff aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <b className="font-code tabular-nums">{clock(ending.ms)}</b> · {ending.last ? t("lab.env.ending.last") : t("lab.env.ending.soon")}
      </span>
      <DownloadWork view={view} machine={machine} compact className="shrink-0" />
      <SubmitButton machine={machine} view={view} className="shrink-0" />
    </div>
  );
}

/** Concept B: the same warning as a card over Nộp bài in the guide's foot. */
export function EndingCard({ view, machine }: { view: LabEnvironmentView; machine: Machine }) {
  const { t } = useTranslation("player");
  const ending = useEnding(machine);
  if (!ending) return null;
  return (
    <div role="status" className={cn("flex flex-col gap-2.5 rounded-md p-3 animate-fade-in", ending.last ? "bg-bad-subtle text-bad-strong" : "bg-warn-subtle text-warn-strong")}>
      <p className="m-0 flex items-start gap-2 text-sm">
        <TimerOff aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span><b className="font-code tabular-nums">{t("lab.env.ending.left", { time: clock(ending.ms) })}</b> {ending.last ? t("lab.env.ending.last") : t("lab.env.ending.soon")}</span>
      </p>
      <DownloadWork view={view} machine={machine} className="self-start" />
    </div>
  );
}
