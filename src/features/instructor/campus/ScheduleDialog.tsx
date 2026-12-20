import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useScheduleEvent, useUpdateEvent } from "@/features/campus/entry";
import type { CampusEvent, CampusEventKind } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Field, Input, Select, SelectItem } from "@/shared/ui/Field";
import { useToastStore } from "@/shared/stores/toast-store";
import { useInstructorCourses } from "../courses/courses-data";
import { localeOf } from "@/shared/i18n";

const KINDS: CampusEventKind[] = ["quiz", "lecture", "meetup"];
const DURATIONS = [30, 45, 60, 90, 120];
// the campus service refuses a start further ahead than this (`EVENT_MAX_AHEAD_DAYS`)
const MAX_AHEAD_DAYS = 60;
// every learner of the instructor, rather than one course's
const ALL = "all";

function localDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const timeOf = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Schedule an event in the instructor's zone (spends one of the month's `campus.events.scheduled`), or edit one not yet started. */
export function ScheduleDialog({ open, onClose, left, day, event }: { open: boolean; onClose: () => void; left: number | null; day?: Date; event?: CampusEvent }) {
  const { t } = useTranslation("campus");
  const { t: ts } = useTranslation("studio");
  const create = useScheduleEvent();
  const update = useUpdateEvent();
  const editing = Boolean(event);
  const schedule = editing ? update : create;
  const addToast = useToastStore((s) => s.addToast);
  const [title, setTitle] = useState(event?.title ?? "");
  const [kind, setKind] = useState<CampusEventKind>(event?.kind ?? "quiz");
  const [date, setDate] = useState(() => localDate(event ? new Date(event.startsAt) : (day ?? new Date())));
  // 20:00 by default; later than that today, the next full hour
  const [time, setTime] = useState(() => {
    if (event) return timeOf(new Date(event.startsAt));
    const now = new Date();
    if ((day && localDate(day) !== localDate(now)) || now.getHours() < 20) return "20:00";
    return `${String(Math.min(23, now.getHours() + 1)).padStart(2, "0")}:00`;
  });
  const [duration, setDuration] = useState(() => (event ? String(Math.round((new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) / 60_000)) : "45"));
  const [audience, setAudience] = useState(ALL);
  const out = !editing && left !== null && left <= 0;
  const today = new Date();
  const start = new Date(`${date}T${time}`);
  const end = new Date(start.getTime() + Number(duration) * 60_000);
  // a minute of slack, as the server allows, so "now" still goes through
  const past = !Number.isNaN(start.getTime()) && start.getTime() < today.getTime() - 60_000;
  const valid = !Number.isNaN(start.getTime()) && !past;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || out || !valid) return;
    const done = {
      onSuccess: () => {
        addToast(title.trim(), "success", t(editing ? "studio.editTitle" : "studio.scheduleTitle"));
        setTitle("");
        onClose();
      },
    };
    const body = { title: title.trim(), kind, startsAt: start.toISOString(), durationMinutes: Number(duration) };
    if (event) update.mutate({ id: event.id, ...body }, done);
    else create.mutate({ ...body, ...(audience === ALL ? {} : { courseId: audience }) }, done);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t(editing ? "studio.editTitle" : "studio.scheduleTitle")}
        description={t("studio.scheduleHint")}
        footer={
          <>
            <span className="mr-auto text-xs text-fg-muted max-sm:w-full">{editing ? null : out ? t("studio.quotaOut") : left === null ? null : t("studio.quotaNote", { n: left })}</span>
            <Button variant="secondary" onClick={onClose}>{ts("common.cancel")}</Button>
            <Button type="submit" form="campus-schedule" loading={schedule.isPending} disabled={out || !title.trim() || !valid}>{t(editing ? "studio.saveEvent" : "studio.submit")}</Button>
          </>
        }
      >
        <form id="campus-schedule" onSubmit={submit} className="grid gap-4">
          <Field label={t("studio.fieldTitle")} required>
            <Input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder={ts("campusPlaceholder.eventTitle")} />
          </Field>
          {editing ? null : <AudienceField value={audience} onChange={setAudience} />}
          <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
            <Field label={t("studio.fieldKind")}>
              <Select value={kind} onValueChange={(v) => setKind(v as CampusEventKind)}>
                {KINDS.map((k) => <SelectItem key={k} value={k}>{t(`kinds.${k}`)}</SelectItem>)}
              </Select>
            </Field>
            <Field label={t("studio.fieldDuration")}>
              <Select value={duration} onValueChange={setDuration}>
                {DURATIONS.map((m) => <SelectItem key={m} value={String(m)}>{t("studio.durationMin", { n: m })}</SelectItem>)}
              </Select>
            </Field>
            <Field label={t("studio.fieldDate")}>
              <Input type="date" value={date} min={localDate(today)} max={localDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + MAX_AHEAD_DAYS))} required onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label={t("studio.fieldTime")} error={past ? t("studio.pastTime") : undefined}>
              <Input type="time" value={time} step={300} required onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          {valid && (
            <p className="m-0 rounded-md bg-soft px-3 py-2 text-sm text-fg-muted">
              {t("studio.whenSummary", {
                day: start.toLocaleDateString(localeOf(), { weekday: "long", day: "numeric", month: "numeric" }),
                from: start.toLocaleTimeString(localeOf(), { hour: "2-digit", minute: "2-digit" }),
                to: end.toLocaleTimeString(localeOf(), { hour: "2-digit", minute: "2-digit" }),
              })}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Who hears of the event: all of the instructor's learners, or one published course's (the campus service checks the
 * course is theirs). Mounted only while the dialog is open, so the course list loads then.
 */
function AudienceField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation("campus");
  const courses = useInstructorCourses({ lifecycle: ["LIVE", "NEEDS_FIX"], size: 100, sort: "title", dir: "asc" });
  const rows = courses.data?.data ?? [];
  return (
    <Field label={t("studio.fieldAudience")} hint={value === ALL ? t("studio.audienceAllHint") : t("studio.audienceCourseHint")}>
      <Select value={value} onValueChange={onChange} disabled={courses.isPending && !rows.length}>
        <SelectItem value={ALL}>{t("studio.audienceAll")}</SelectItem>
        {rows.map((c) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
      </Select>
    </Field>
  );
}
