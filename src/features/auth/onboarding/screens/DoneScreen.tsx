import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "@/shared/i18n";
import { Button } from "@/shared/ui/Button";
import { matchCount, type OnboardingFlow } from "../onboarding-flow";
import { Actions, MemoryList } from "../stage-parts";

/** Xong: what the owl remembered, then Bắt đầu học; the welcome scene hatches the egg beside it. */
export function DoneScreen({ flow }: { flow: OnboardingFlow }) {
  const { t } = useTranslation("onboarding");
  const count = matchCount(flow.topics.data, flow.topicIds);
  return (
    <div className="grid gap-5">
      <p className="m-0 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{t("v2.a.yourProfile")}</p>
      <MemoryList flow={flow} large />
      {count > 0 ? <p className="m-0 text-base text-fg-muted"><b className="text-2xl font-bold tabular-nums text-brand">{formatNumber(count)}</b> {t("v2.matchTail")}</p> : null}
      <Actions>
        <Button variant="tactile" size="lg" onClick={flow.start}>{t("done.start")}<ArrowRight aria-hidden /></Button>
      </Actions>
    </div>
  );
}
