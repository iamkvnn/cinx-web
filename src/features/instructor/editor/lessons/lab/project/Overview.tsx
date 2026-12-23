import { Cpu, Layers, Lightbulb, Trophy, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { btn } from "../../../../ui/classes";
import { ProjectAiButton } from "../cozx/buttons";
import { LiveLine, ReleaseButton } from "../s3/Status";
import { CheckChip } from "./Status";
import { TallyLine } from "./Results";
import { factsOf, tallyOf, testsOf, type CheckKind, type Issue, type Target } from "./model";
import type { LabProjectSession } from "./use-lab-project-studio";
import { localeOf } from "@/shared/i18n";

interface Props {
  s: LabProjectSession;
  check: { kind: CheckKind; text: string };
  issues: Issue[];
  ready: boolean;
  block: string | null;
  releaseOpen: boolean;
  onReleaseOpen: (open: boolean) => void;
  onJump: (t: Target) => void;
}

/**
 * The project lab at a glance on the lesson page: one status line (what learners are on, the check, whether the draft
 * moved) and one line of facts, "Node 22 · Express API · 8 tệp · 10 test (4 mẫu, 6 ẩn)" first.
 */
export function Overview({ s, check, issues, ready, block, releaseOpen, onReleaseOpen, onJump }: Props) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const tally = tallyOf(testsOf(s));
  const facts: { icon: LucideIcon; text: string }[] = [
    { icon: Layers, text: factsOf(t, s.stack, c.files, tally).join(" · ") },
    { icon: Trophy, text: t("editor.lab.overview.passFrom", { score: c.passScore.toLocaleString(localeOf()) }) },
    { icon: Cpu, text: t("editor.labProject.overview.limits", { time: c.timeLimitSec, memory: c.memoryLimitMb }) },
    { icon: Lightbulb, text: c.hints.length ? t("editor.lab.count.hints", { count: c.hints.length }) : t("editor.lab.overview.noHints") },
  ];
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <LiveLine s={s} />
        <CheckChip check={check} issues={issues} next={(s.live?.version ?? 0) + 1} onJump={onJump} onRetry={() => void s.flush()} />
        <ProjectAiButton s={s} mode="fix" buttonClass={btn("ghost", "sm")} />
        {ready ? <ReleaseButton s={s} ready={ready} block={block} open={releaseOpen} onOpenChange={onReleaseOpen} look="link" /> : null}
      </div>
      <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm text-fg-muted">
        {facts.map(({ icon: Icon, text }) => (
          <span key={text} className="inline-flex items-center gap-1.5 [&_svg]:size-3.5 [&_svg]:text-fg-subtle"><Icon aria-hidden />{text}</span>
        ))}
        {tally.done ? <TallyLine tally={tally} checking={false} /> : null}
      </p>
    </div>
  );
}
