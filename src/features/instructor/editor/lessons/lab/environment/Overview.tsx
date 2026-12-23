import { KeyRound, Lightbulb, Server, ShieldCheck, Timer, Trophy, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LiveLine, ReleaseButton } from "../s3/Status";
import { EnvCheckChip, TaskDot } from "./Chip";
import { ReviewLine } from "./Review";
import { EnvAiButton } from "../cozx/buttons";
import { btn } from "../../../../ui/classes";
import { factsOf, recipeLine, recipeOf, resultOf, setupState, type CheckKind, type Issue, type Target } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";
import { localeOf } from "@/shared/i18n";

interface Props {
  s: LabEnvSession;
  check: { kind: CheckKind; text: string };
  issues: Issue[];
  ready: boolean;
  block: string | null;
  releaseOpen: boolean;
  onReleaseOpen: (open: boolean) => void;
  onJump: (t: Target) => void;
}

/**
 * The environment lab at a glance on the lesson page: one status line (what learners are on, the check, whether the
 * draft moved), one line of facts ("Ubuntu 24.04 · Node 22 · 4 nhiệm vụ · phiên 60 phút · cổng 80" first) and the tasks
 * with their verdicts, each one a way into the workspace.
 */
export function Overview({ s, check, issues, ready, block, releaseOpen, onReleaseOpen, onJump }: Props) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const hints = c.steps.reduce((n, x) => n + x.hints.length, 0);
  const facts: { icon: LucideIcon; text: string }[] = [
    { icon: Server, text: factsOf(t, s.image, c).join(" · ") },
    { icon: c.profile === "ROOT" ? KeyRound : ShieldCheck, text: [t(`editor.labEnv.profile.${c.profile}.name`), recipeLine(t, recipeOf(c))].filter(Boolean).join(" · ") },
    { icon: Trophy, text: t("editor.lab.overview.passFrom", { score: c.passScore.toLocaleString(localeOf()) }) },
    { icon: Timer, text: t("editor.labEnv.overview.estimate", { count: c.estimatedMinutes }) },
    { icon: Lightbulb, text: hints ? t("editor.lab.count.hints", { count: hints }) : t("editor.lab.overview.noHints") },
  ];
  const dot = (state: Parameters<typeof TaskDot>[0]["state"]) => <TaskDot state={state} label={t(`editor.labEnv.state.${state}`)} />;
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <LiveLine s={s} />
        <ReviewLine s={s} />
        <EnvCheckChip check={check} issues={issues} next={s.nextVersion} onJump={onJump} onRetry={() => void s.flush()} />
        <EnvAiButton s={s} mode="fix" buttonClass={btn("ghost", "sm")} />
        {ready ? <ReleaseButton s={s} ready={ready} block={block} open={releaseOpen} onOpenChange={onReleaseOpen} look="link" toReview={c.profile === "ROOT"} /> : null}
      </div>
      <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm text-fg-muted">
        {facts.map(({ icon: Icon, text }) => (
          <span key={text} className="inline-flex items-center gap-1.5 [&_svg]:size-3.5 [&_svg]:text-fg-subtle"><Icon aria-hidden />{text}</span>
        ))}
      </p>
      <ol aria-label={t("editor.labEnv.list.title")} style={{ ["--rows" as string]: Math.ceil((c.steps.length + 1) / 2) }} className="m-0 grid grid-cols-1 list-none gap-x-6 gap-y-0.5 p-0 text-sm sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-[repeat(var(--rows),auto)]">
        <li>
          <button type="button" onClick={() => onJump({ kind: "setup" })} className="flex min-h-8 w-full items-center gap-2 rounded-sm px-1.5 text-left text-fg-muted transition-colors duration-fast hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            {dot(setupState(s))}<span className="min-w-0 flex-1 truncate">{t("editor.labEnv.list.setup")}</span>
          </button>
        </li>
        {c.steps.map((x, i) => (
          <li key={x.id}>
            <button type="button" onClick={() => onJump({ kind: "task", id: x.id })} className="flex min-h-8 w-full items-center gap-2 rounded-sm px-1.5 text-left transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
              {dot(resultOf(s, x.id)?.state ?? "none")}
              <span className="w-3.5 shrink-0 text-center text-xs font-semibold tabular-nums text-fg-subtle">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{x.title}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
