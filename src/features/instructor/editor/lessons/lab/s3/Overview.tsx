import { Braces, Cpu, FlaskConical, Languages, Lightbulb, Trophy, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatusDot } from "@/features/player/components/lab/a/marks";
import { CodeFixButton } from "../cozx/buttons";
import type { LabStudioSession } from "../use-lab-studio";
import { callOf, casesSummary, hasSolution, RUNTIME_SHORT, seconds, type CheckKind, type Issue, type Target } from "./model";
import { CheckChip, LiveLine, ReleaseButton } from "./Status";
import { btn } from "../../../../ui/classes";
import { localeOf } from "@/shared/i18n";

interface OverviewProps {
  s: LabStudioSession;
  check: { kind: CheckKind; text: string };
  issues: Issue[];
  ready: boolean;
  block: string | null;
  releaseOpen: boolean;
  onReleaseOpen: (open: boolean) => void;
  onJump: (t: Target) => void;
}

/**
 * The lab at a glance on the lesson page: one status line (what learners are on, the check, whether the draft moved)
 * and one line of facts. Releasing is reachable here without competing with "Mở trình soạn".
 */
export function Overview({ s, check, issues, ready, block, releaseOpen, onReleaseOpen, onJump }: OverviewProps) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const visible = c.cases.filter((k) => k.visible).length;
  const v = s.checkState === "passed" || s.checkState === "failed" ? s.validation : null;
  const langs = c.languages.map((l) => {
    const r = v?.languages.find((x) => x.runtimeId === l.runtimeId);
    const bad = r?.solution?.failures[0]?.status ?? (r?.solution?.compileOutput ? "RUNTIME_ERROR" : r?.starter && !r.starter.ok ? "WRONG_ANSWER" : null);
    return { id: l.runtimeId, status: !hasSolution(l) || !r ? ("pending" as const) : (bad ?? ("PASSED" as const)) };
  });
  const facts: { icon: LucideIcon; text: string }[] = [
    { icon: Braces, text: c.mode === "FUNCTION" && c.signature ? t("editor.lab.overview.function", { call: callOf(c.signature) }) : t("editor.lab.overview.program") },
    { icon: FlaskConical, text: c.cases.length ? casesSummary(t, c.cases.length, visible) : t("editor.lab.overview.noCases") },
    { icon: Trophy, text: t("editor.lab.overview.passFrom", { score: c.passScore.toLocaleString(localeOf()) }) },
    { icon: Cpu, text: t("editor.lab.overview.limits", { time: seconds(c.timeLimitMs), memory: c.memoryLimitMb }) },
    { icon: Lightbulb, text: c.hints.length ? t("editor.lab.count.hints", { count: c.hints.length }) : t("editor.lab.overview.noHints") },
  ];
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <LiveLine s={s} />
        <CheckChip check={check} issues={issues} next={(s.live?.version ?? 0) + 1} onJump={onJump} onRetry={() => void s.flush()} />
        <CodeFixButton s={s} buttonClass={btn("ghost", "sm")} />
        {ready ? <ReleaseButton s={s} ready={ready} block={block} open={releaseOpen} onOpenChange={onReleaseOpen} look="link" /> : null}
      </div>
      <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm text-fg-muted">
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
          <Languages aria-hidden className="size-3.5 text-fg-subtle" />
          {langs.length ? langs.map((l) => (
            <span key={l.id} className="inline-flex items-center gap-1">
              <StatusDot status={l.status} size="sm" />
              {RUNTIME_SHORT[l.id]}
              {l.status === "pending" && !hasSolution(c.languages.find((x) => x.runtimeId === l.id)!) ? <span className="text-xs text-fg-subtle">{t("editor.lab.common.unchecked")}</span> : null}
            </span>
          )) : t("editor.lab.overview.noLanguage")}
        </span>
        {facts.map(({ icon: Icon, text }) => (
          <span key={text} className="inline-flex items-center gap-1.5 [&_svg]:size-3.5 [&_svg]:text-fg-subtle"><Icon aria-hidden />{text}</span>
        ))}
      </p>
    </div>
  );
}
