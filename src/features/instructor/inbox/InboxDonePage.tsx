import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "@/shared/components/PageTitle";
import { CODE_KINDS, parseKindCode } from "../lib/kinds";
import { useInbox } from "../lib/studio-keys";
import { useNow } from "../lib/use-now";
import { useActivity } from "./inbox-data";
import { DoneLog } from "./DoneLog";
import { InboxTopBar } from "./InboxTopBar";

/** /instructor/inbox/done?kind=&course=&days=7 — Đã xử lý under the same course bar as the queue. */
export function InboxDonePage() {
  const { t } = useTranslation("studio");
  usePageTitle(t("done.title"));
  const [params, setParams] = useSearchParams();
  const now = useNow();
  const inbox = useInbox("");
  const kind = parseKindCode(params.get("kind"));
  const course = params.get("course") ?? "all";
  const rawDays = Number(params.get("days"));
  const days = Number.isInteger(rawDays) && rawDays >= 1 && rawDays <= 90 ? rawDays : 7;
  const activity = useActivity(days, kind ? CODE_KINDS[kind][0] : null, course === "all" ? "" : course);

  const update = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  return (
    <div className="min-h-[calc(100dvh-var(--studio-header))] [&_p]:font-learn">
      <InboxTopBar
        courses={inbox.data?.courses ?? []}
        course={course}
        onCourse={(c) => update({ course: c === "all" ? null : c })}
        hideCounts={!inbox.data}
        current="done"
      />
      <DoneLog
        rows={activity.data}
        loading={activity.isPending}
        error={activity.isError}
        onRetry={() => void activity.refetch()}
        kind={kind}
        days={days}
        onKind={(k) => update({ kind: k })}
        onDays={(d) => update({ days: d === 7 ? null : String(d) })}
        now={now}
      />
    </div>
  );
}
