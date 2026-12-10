import { forwardRef, type ReactNode, type RefObject } from "react";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, Clock3, Hourglass, KeyRound, Loader, Play, RotateCcw, Server, ShieldCheck, SquareTerminal, Timer, TriangleAlert, Zap } from "lucide-react";
import { Link } from "react-router";
import type { Runs } from "./use-runs";
import { btn } from "../../../../ui/classes";
import { Tip } from "../../../ui/Tip";
import { BootStages, MachineBar, MachineTerminal, type MachineTermHandle } from "./Machine";
import { MIN_TEST_MINUTES } from "./use-lab-env-studio";
import { machineLine } from "./model";
import { PLANS_PATH } from "./Profile";
import type { LabEnvSession } from "./use-lab-env-studio";
import type { WorkspaceState } from "./use-workspace-state";
import { localeOf } from "@/shared/i18n";

/** The plan's test-machine minutes are spent: no card to open one, and where to get more. */
function QuotaCard({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const left = s.machine.minutesLeft ?? 0;
  return (
    <div className="grid min-h-0 flex-1 place-content-center bg-canvas p-6">
      <div role="alert" className="grid max-w-sm justify-items-start gap-3.5 rounded-md border border-warn/50 bg-surface p-5">
        <span aria-hidden className="grid size-10 place-items-center rounded-ctl bg-warn-subtle text-warn-strong [&_svg]:size-5"><Hourglass /></span>
        <h3 className="m-0 text-base font-semibold">{t("editor.labEnv.machine.quota.title")}</h3>
        <p className="m-0 text-sm leading-relaxed text-fg-muted">{t("editor.labEnv.machine.quota.body", { left: left.toLocaleString(localeOf()), min: MIN_TEST_MINUTES })}</p>
        <ul className="m-0 grid list-none gap-2 p-0 text-sm text-fg-muted [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-subtle">
          <li className="flex gap-2.5"><Clock3 aria-hidden /><span>{t("editor.labEnv.machine.quota.renew")}</span></li>
          <li className="flex gap-2.5"><Server aria-hidden /><span>{t("editor.labEnv.machine.quota.check")}</span></li>
        </ul>
        <Link to={PLANS_PATH} target="_blank" rel="noopener" className={btn("primary", "md", "mt-1")}>{t("editor.labEnv.machine.quota.upgrade")}<ArrowUpRight aria-hidden /></Link>
      </div>
    </div>
  );
}

/** The pane before a machine is open: what "Mở máy thử" gives and costs, in one card. */
function ClosedCard({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const m = s.machine;
  if (m.quotaOut) return <QuotaCard s={s} />;
  const root = s.content?.profile === "ROOT";
  const facts = [
    { icon: Server, text: `${s.image?.label ?? ""} · ${machineLine(t, s.image)}` },
    { icon: root ? KeyRound : ShieldCheck, text: t(root ? "editor.labEnv.machine.asRoot" : "editor.labEnv.machine.asLearner") },
    { icon: Clock3, text: m.minutesLeft === null ? t("editor.labEnv.machine.costUnlimited") : t("editor.labEnv.machine.costLeft", { n: m.minutesLeft.toLocaleString(localeOf()) }) },
    { icon: Timer, text: t("editor.labEnv.machine.idle") },
  ];
  return (
    <div className="grid min-h-0 flex-1 place-content-center bg-canvas p-6">
      <div className="grid max-w-sm justify-items-start gap-3.5 rounded-md border border-line bg-surface p-5">
        <span aria-hidden className="grid size-10 place-items-center rounded-ctl bg-ink text-white [&_svg]:size-5"><SquareTerminal /></span>
        <h3 className="m-0 text-base font-semibold">{t("editor.labEnv.machine.cardTitle")}</h3>
        <p className="m-0 text-sm leading-relaxed text-fg-muted">{t("editor.labEnv.machine.cardBody")}</p>
        <ul className="m-0 grid list-none gap-2 p-0 text-sm text-fg-muted [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-subtle">
          {facts.map(({ icon: Icon, text }) => <li key={text} className="flex gap-2.5"><Icon aria-hidden /><span>{text}</span></li>)}
        </ul>
        <button type="button" data-se-open-machine onClick={m.open} disabled={s.locked || m.opening} className={btn("primary", "md", "mt-1")}>
          {m.opening ? <Loader aria-hidden className="animate-spin motion-reduce:animate-none" /> : <SquareTerminal aria-hidden />}{t("editor.labEnv.machine.button.open")}
        </button>
        <p className="m-0 text-xs leading-snug text-fg-subtle">{t("editor.labEnv.machine.cardNote")}</p>
      </div>
    </div>
  );
}

/** Chạy script kiểm · Chạy script giải · Chạy lại chuẩn bị: the selected task's scripts on the live machine, output into the terminal. */
function Actions({ s, ws, runs }: { s: LabEnvSession; ws: WorkspaceState; runs: Runs }) {
  const { t } = useTranslation("studio");
  const m = s.machine;
  const { step, at, go } = runs;
  const busy = m.running !== null;
  const off = !step ? t("editor.labEnv.machine.pickTask") : undefined;
  const run = (kind: "CHECK" | "SOLVE", Icon: LucideIcon, label: string, full: string, keys?: string) => (
    <Tip label={off ?? full} keys={off ? undefined : keys}>
      <button type="button" onClick={() => void go(kind)} aria-disabled={!step || busy || undefined} disabled={!step || busy} className={btn("ghost", "sm")}>
        {m.running === `${kind}:${step?.id}` ? <Loader aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Icon aria-hidden />}{label}
      </button>
    </Tip>
  );
  return (
    <div className="grid shrink-0 gap-2 border-y border-line bg-surface px-3 py-2">
      <p className="m-0 flex min-w-0 items-center gap-1.5 text-xs text-fg-subtle">
        <span className="shrink-0">{t("editor.labEnv.machine.selected")}</span>
        <b className="min-w-0 truncate font-semibold text-fg">{step ? `${at + 1}. ${step.title}` : t("editor.labEnv.list.setup")}</b>
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        {run("CHECK", Play, t("editor.labEnv.machine.runCheck"), t("editor.labEnv.machine.runCheckFull"), ws.script === "check" ? "⌘↵" : undefined)}
        {run("SOLVE", Zap, t("editor.labEnv.machine.runSolve"), t("editor.labEnv.machine.runSolveFull"), ws.script === "solve" ? "⌘↵" : undefined)}
        <Tip label={t("editor.labEnv.machine.runSetupFull")}>
          <button type="button" onClick={() => void go("SETUP")} aria-disabled={busy || undefined} disabled={busy} className={btn(step ? "ghost" : "soft", "sm")}>
            {m.running === "SETUP:" ? <Loader aria-hidden className="animate-spin motion-reduce:animate-none" /> : <RotateCcw aria-hidden />}{t("editor.labEnv.machine.runSetup")}
          </button>
        </Tip>
      </div>
    </div>
  );
}

interface Props {
  s: LabEnvSession;
  ws: WorkspaceState;
  term: RefObject<MachineTermHandle | null>;
  runs: Runs;
  /** the fold button, placed where each state has room for it */
  onCollapse: ReactNode;
}

/**
 * The docked pane: the card that offers the test machine, the boot stages while it comes up, then the action row over
 * the dark terminal. The terminal is the machine itself, so a script run prints there like a command typed by hand.
 */
export const MachinePane = forwardRef<HTMLElement, Props>(function MachinePane({ s, ws, term, runs, onCollapse }, ref) {
  const { t } = useTranslation("studio");
  const m = s.machine;
  return (
    <section ref={ref} aria-label={t("editor.labEnv.machine.pane")} className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
      {m.state !== "ready" ? <div className="absolute right-2 top-2 z-sticky">{onCollapse}</div> : null}
      {m.state === "closed" && !m.opening ? <ClosedCard s={s} /> : null}
      {m.state !== "ready" && (m.opening || m.state === "starting") ? (
        <div className="grid min-h-0 flex-1 place-content-center gap-3 bg-canvas p-6">
          <p className="m-0 text-sm font-semibold">{t("editor.labEnv.machine.starting")}</p>
          <BootStages s={s} />
        </div>
      ) : null}
      {m.state === "ready" ? (
        <>
          <MachineBar s={s}>{onCollapse}</MachineBar>
          <Actions s={s} ws={ws} runs={runs} />
          {m.linkState === "lost" ? (
            <p role="alert" className="m-0 flex shrink-0 items-center gap-2 bg-warn-subtle px-3 py-2 text-xs text-warn-strong">
              <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1">{t("editor.labEnv.machine.lost")}</span>
              <button type="button" onClick={() => m.link?.retry()} className={btn("ghost", "sm")}>{t("editor.labEnv.machine.retry")}</button>
            </p>
          ) : null}
          <MachineTerminal ref={term} s={s} className="flex-1" />
        </>
      ) : null}
    </section>
  );
});
