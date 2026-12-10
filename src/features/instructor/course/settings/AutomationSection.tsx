import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAutomationSettings, useSetAutomation } from "@/features/assistant";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { Switch } from "../../editor/ui/fields";
import { btn } from "../../ui/classes";

const section = "border-b border-line py-5";
const h2 = "m-0 mb-1 text-base font-semibold leading-snug";
const lead = "m-0 mb-3.5 text-sm font-normal leading-normal text-fg-subtle";

/** CozX's background work on this course: one switch per kind switched by course (the Q&A drafts). */
export function AutomationSection({ courseId }: { courseId: string }) {
  const { t } = useTranslation("studio");
  const settings = useAutomationSettings("COURSE", courseId, courseId);
  const setAutomation = useSetAutomation("COURSE", courseId, courseId);

  return (
    <section className={section}>
      <h2 className={h2}>{t("course.settings.automation")}</h2>
      <p className={lead}>{t("course.settings.automationText")}</p>
      {settings.isPending ? (
        <Skeleton className="h-10 w-72 rounded-lg" />
      ) : settings.isError ? (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2.5 text-sm font-semibold text-fg-muted">
          {t("course.settings.automationError")}
          <button type="button" onClick={() => void settings.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </p>
      ) : (
        settings.data.items.map((item) => (
          <Switch
            key={item.kind}
            id={`automation-${item.kind}`}
            checked={item.enabled}
            disabled={setAutomation.isPending}
            onChange={(enabled) => setAutomation.mutate({ kind: item.kind, enabled })}
            label={t(`course.settings.automationKind.${item.kind}`)}
          />
        ))
      )}
    </section>
  );
}
