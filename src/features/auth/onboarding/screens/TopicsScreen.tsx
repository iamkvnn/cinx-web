import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { matchCount, type OnboardingFlow } from "../onboarding-flow";
import { TopicsSim } from "../Simulations";
import { Actions, Agree, BackButton, Note } from "../stage-parts";

/** Chủ đề: topic tiles with their course counts, the covers simulation, the agreement and the two ways to finish. */
export function TopicsScreen({ flow, onBack }: { flow: OnboardingFlow; onBack: () => void }) {
  const { t } = useTranslation("onboarding");
  const list = flow.topics.data ?? [];
  const count = matchCount(list, flow.topicIds);
  const blocked = flow.busy || flow.agreement.pending || (flow.agreement.required && !flow.agreed);
  return (
    <>
      {flow.topics.isPending ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Array.from({ length: 6 }, (_, k) => <Skeleton key={k} className="h-24 rounded-xl" />)}</div>
      ) : flow.topics.isError ? (
        <Note tone="error">
          {t("interests.error")}
          <Button variant="link" className="ml-auto" onClick={() => flow.topics.refetch()}>{t("interests.retry")}</Button>
        </Note>
      ) : list.length === 0 ? (
        <Note>{t("interests.empty")}</Note>
      ) : (
        <div role="group" aria-label={t("interests.groupLabel")} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map((topic, k) => {
            const on = flow.topicIds.includes(topic.id);
            return (
              <button
                key={topic.id}
                type="button"
                aria-pressed={on}
                style={{ animationDelay: `${k * 40}ms` }}
                onClick={() => flow.toggleTopic(topic.id)}
                className={cn("ob-tile relative grid min-h-24 content-between gap-3 rounded-xl bg-surface p-4 text-left shadow-sm outline-none ring-1 ring-line transition-[box-shadow,transform,background-color] duration-fast ease-standard hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand/40", on && "bg-brand-subtle ring-2 ring-brand")}
              >
                <b className="pr-7 text-base font-semibold leading-snug text-fg">{topic.name}</b>
                <span className="text-sm tabular-nums text-fg-muted">{t("v2.courses", { count: topic.courseCount })}</span>
                <span aria-hidden className={cn("absolute right-3 top-3 grid size-6 place-items-center rounded-full transition-[background-color,transform] duration-fast [&_svg]:size-3.5", on ? "scale-100 bg-brand text-on-brand" : "scale-75 bg-soft text-transparent")}><Check /></span>
              </button>
            );
          })}
        </div>
      )}
      <div key={flow.topicIds.join()} className="mt-5"><TopicsSim ids={flow.topicIds} count={count} /></div>
      {flow.agreement.required ? <div className="mt-4"><Agree flow={flow} /></div> : null}
      {flow.agreement.required && !flow.agreed ? <p id="ob-need-agree" className="m-0 mt-1.5 text-sm text-fg-muted">{t("interests.needAgree")}</p> : null}
      {flow.failed ? <div className="mt-4"><Note tone="error">{t("interests.submitError")}</Note></div> : null}
      <Actions lead={<BackButton onClick={onBack} disabled={flow.busy} />}>
        <Button variant="ghost" size="lg" aria-describedby={flow.agreement.required && !flow.agreed ? "ob-need-agree" : undefined} aria-disabled={blocked || undefined} onClick={() => !blocked && flow.finish(false)}>{t("interests.skip")}</Button>
        <Button variant="tactile" size="lg" aria-describedby={flow.agreement.required && !flow.agreed ? "ob-need-agree" : undefined} aria-disabled={blocked || undefined} loading={flow.busy} onClick={() => !blocked && flow.finish(true)}>
          {flow.busy ? t("interests.busy") : t("interests.finish")}
        </Button>
      </Actions>
    </>
  );
}
