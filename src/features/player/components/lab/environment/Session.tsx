import type { ReactElement } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Power, SendHorizontal, TriangleAlert, X } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { Tooltip } from "@/shared/ui/Tooltip";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { cn } from "@/shared/lib/utils";
import type { LabEnvironmentView } from "@/shared/types/lab-environment";
import type { Machine } from "./use-lab-environment";

/** A disabled button cannot take focus, so its reason sits on a focusable wrapper. */
export function Why({ reason, children }: { reason: string | null; children: ReactElement }) {
  if (!reason) return children;
  return <Tooltip content={reason}><span tabIndex={0} className="inline-flex rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{children}</span></Tooltip>;
}

/** "Nộp bài": grades every task in the live machine; off, with the reason, when there is no machine. */
export function SubmitButton({ machine, view, className }: { machine: Machine; view: LabEnvironmentView; className?: string }) {
  const { t } = useTranslation("player");
  const ready = machine.phase === "READY";
  const running = machine.submitting || machine.busy;
  const label = machine.attempt && !running ? t("lab.env.submit.again") : t("lab.toolbar.submit");
  if (!ready) {
    return <Why reason={t("lab.env.submit.needMachine")}><Button variant="tactile" size="sm" disabled className={className}><SendHorizontal aria-hidden />{label}</Button></Why>;
  }
  return (
    <Tooltip content={<span className="flex items-center gap-1.5">{t("lab.env.submit.tip", { count: view.steps.length })}<Kbd>⌘↵</Kbd></span>}>
      <Button variant="tactile" size="sm" onClick={machine.submit} disabled={running} loading={running} aria-keyshortcuts="Meta+Enter" className={className}>{running ? null : <SendHorizontal aria-hidden />}{label}</Button>
    </Tooltip>
  );
}

/** "Kết thúc phiên": asks first, since the machine and what is in it are removed. */
export function EndSessionButton({ machine, className, ghost, compact }: { machine: Machine; className?: string; ghost?: boolean; compact?: boolean }) {
  const { t } = useTranslation("player");
  const ask = async () => {
    const yes = await useConfirmStore.getState().confirm({
      title: t("lab.env.session.endTitle"),
      message: t("lab.env.session.endText"),
      confirmText: t("lab.env.session.endConfirm"),
      cancelText: t("lab.env.session.endCancel"),
      type: "warning",
    });
    if (yes) machine.end();
  };
  return (
    <Tooltip content={t("lab.env.session.endTip")}>
      <Button variant={ghost ? "ghost" : "secondary"} size="sm" onClick={() => void ask()} loading={machine.ending} className={className}>{machine.ending ? null : <Power aria-hidden />}<span className={cn(compact && "max-xl:sr-only")}>{t("lab.env.session.end")}</span></Button>
    </Tooltip>
  );
}

/** A problem with the last action, as one quiet line over the work with its way out. */
export function MachineNotice({ machine, view, className }: { machine: Machine; view: LabEnvironmentView; className?: string }) {
  const { t } = useTranslation("player");
  const p = machine.problem;
  if (!p) return null;
  const strong = p === "QUOTA" ? "lab.env.notice.quota" : p === "SESSION_GONE" ? "lab.env.notice.gone" : p === "IN_FLIGHT" ? "lab.env.notice.inFlight" : p === "LINK_LOST" ? "lab.env.notice.linkLost" : "lab.env.notice.failed";
  return (
    <div role="alert" className={cn("flex items-start gap-2.5 bg-warn-subtle px-4 py-2.5 text-sm text-warn-strong", className)}>
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0 flex-1">{t(strong, { minutes: view.sessionMinutes })}</span>
      {p === "QUOTA" ? <Link to="/plans" className="inline-flex min-h-6 shrink-0 items-center rounded-xs font-semibold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warn/50">{t("lab.notice.plans")}</Link> : null}
      {p === "LINK_LOST" ? <Button variant="link" size="sm" onClick={machine.retryLink} className="shrink-0 text-warn-strong">{t("lab.env.notice.retry")}</Button> : null}
      {p === "LINK_LOST" ? null : (
        <Tooltip content={t("lab.env.notice.dismiss")}>
          <Button variant="ghost" size="iconSm" aria-label={t("lab.env.notice.dismiss")} onClick={machine.dismiss} className="-my-1 -mr-2 text-warn-strong hover:bg-warn/10"><X aria-hidden /></Button>
        </Tooltip>
      )}
    </div>
  );
}
