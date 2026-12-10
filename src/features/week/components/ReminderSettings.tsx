import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StudyPlanApi } from "@/shared/api/endpoints/study-plan-api";
import { useToastStore } from "@/shared/stores/toast-store";
import { Select, SelectItem } from "@/shared/ui/Field";
import { Switch } from "@/shared/ui/Switch";
import type { StudyReminder } from "@/shared/types/study-plan";

const KEY = ["learning", "study-reminder"] as const;
// 8:00 to 20:00; 21:00–08:00 are quiet hours
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8);

/** "Nhắc học": the daily reminder's switch and hour, saved on change; shown in the plan dialog. */
export function ReminderSettings() {
  const { t } = useTranslation("week");
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const reminder = useQuery({
    queryKey: KEY,
    queryFn: async ({ signal }) => (await StudyPlanApi.reminder({ signal })).data ?? { enabled: true, hour: 19 },
  });
  const save = useMutation({
    mutationFn: async (next: StudyReminder) => (await StudyPlanApi.saveReminder(next)).data,
    onMutate: (next) => queryClient.setQueryData(KEY, next),
    onError: () => {
      addToast(t("reminder.failed"), "error");
      void queryClient.invalidateQueries({ queryKey: KEY });
    },
  });
  const value = reminder.data;
  if (!value) return null;

  // inside the plan dialog: a section of its own that saves on change, apart from the plan's "Lưu kế hoạch"
  return (
    <section className="mt-5 grid gap-3 rounded-lg bg-soft p-4">
      <h3 className="m-0 flex items-center gap-1.5 text-sm font-extrabold text-fg">
        <BellRing aria-hidden className="size-4 text-brand" />{t("side.reminder")}
      </h3>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Switch label={t("reminder.on")} checked={value.enabled} disabled={save.isPending} onCheckedChange={(enabled) => save.mutate({ ...value, enabled })} />
        <span className="flex items-center gap-2 text-sm font-semibold text-fg-muted">
          {t("reminder.at")}
          <Select size="sm" aria-label={t("reminder.at")} value={String(value.hour)} disabled={!value.enabled || save.isPending} onValueChange={(hour) => save.mutate({ ...value, hour: Number(hour) })} className="w-28">
            {HOURS.map((h) => <SelectItem key={h} value={String(h)}>{`${String(h).padStart(2, "0")}:00`}</SelectItem>)}
          </Select>
        </span>
      </div>
      <p className="m-0 text-xs font-medium leading-snug text-fg-subtle">{t("reminder.note")}</p>
    </section>
  );
}
