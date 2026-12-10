import type { TFunction } from "i18next";
import { localeOf } from "@/shared/i18n";

/** "còn 35 phút" for a live event, "sau 1 giờ 35 phút" or "20:00" for a later one. */
export function untilLabel(t: TFunction, startsAt: string, endsAt: string, now = Date.now()) {
  const start = new Date(startsAt).getTime(), end = new Date(endsAt).getTime();
  if (start <= now) return t("campus:time.left", { min: Math.max(1, Math.round((end - now) / 60_000)) });
  const minutes = Math.round((start - now) / 60_000);
  if (minutes < 180) {
    const h = Math.floor(minutes / 60), m = minutes % 60;
    const parts = [h ? t("campus:time.hours", { h }) : "", m ? t("campus:time.minutes", { m }) : ""].filter(Boolean).join(" ");
    return t("campus:time.in", { time: parts });
  }
  return clock(startsAt);
}

export function clock(iso: string) {
  return new Date(iso).toLocaleTimeString(localeOf(), { hour: "2-digit", minute: "2-digit" });
}

/** "Hôm nay", "Ngày mai" or "Thứ Sáu 16/10", for grouping an agenda by day. */
export function dayLabel(t: TFunction, iso: string, now = new Date()) {
  const d = new Date(iso);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86_400_000);
  if (diff === 0) return t("campus:time.today");
  if (diff === 1) return t("campus:time.tomorrow");
  return d.toLocaleDateString(localeOf(), { weekday: "long", day: "2-digit", month: "2-digit" });
}

/** How long an event runs: "45 phút", "1 giờ 30 phút". */
export function lengthLabel(t: TFunction, startsAt: string, endsAt: string) {
  const minutes = Math.max(1, Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60_000));
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return [h ? t("campus:time.hours", { h }) : "", m ? t("campus:time.minutes", { m }) : ""].filter(Boolean).join(" ");
}
