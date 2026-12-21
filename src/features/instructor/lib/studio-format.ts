import type { TFunction } from "i18next";
import { serverDate, serverTime } from "@/shared/lib/server-date";
import { localeOf } from "@/shared/i18n";

// Formatting shared by the studio screens. Numbers follow the UI language (8,5 in vi, 8.5 in en).

const locale = (lang: string) => (localeOf(lang));

/** yyyy-MM-dd in the browser's zone (the backend reads it as an Asia/Ho_Chi_Minh day). */
export function isoDay(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** A yyyy-MM-dd day as a local date (not UTC midnight). */
export function parseDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** dd/MM in both languages (vi-VN's Intl output is dd-MM). */
export function dayMonth(date: Date) {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** "Thứ Ba, 23/09" · "Tuesday, 23/09" */
export function weekdayDay(date: Date, lang: string) {
  const weekday = new Intl.DateTimeFormat(locale(lang), { weekday: "long" }).format(date);
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${dayMonth(date)}`;
}

/** MM/yy */
export function monthYear(date: Date) {
  return `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getFullYear() % 100).padStart(2, "0")}`;
}

/** HH:mm of a server timestamp (zone-less ones are UTC) in the browser's zone. */
export function clockTime(value: string, lang: string) {
  const date = serverDate(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(locale(lang), { hour: "2-digit", minute: "2-digit" }).format(date);
}

/** Up to one decimal: 8,5 · 10 · 0,5 */
export function score(value: number, lang: string) {
  return value.toLocaleString(locale(lang), { maximumFractionDigits: 1 });
}

export function integer(value: number, lang: string) {
  return Math.round(value).toLocaleString(locale(lang));
}

/** 48,2 tr · 1,2 tỷ · 480 k (units from studio:money.*). */
export function compactVnd(value: number, t: TFunction, lang: string) {
  const abs = Math.abs(value);
  const fmt = (v: number) => v.toLocaleString(locale(lang), { maximumFractionDigits: 1 });
  if (abs >= 1e9) return t("studio:money.billion", { v: fmt(value / 1e9) });
  if (abs >= 1e6) return t("studio:money.million", { v: fmt(value / 1e6) });
  if (abs >= 1e3) return t("studio:money.thousand", { v: fmt(value / 1e3) });
  return t("studio:money.vnd", { v: fmt(value) });
}

/** Percent change against the previous value; null when there is nothing to compare against. */
export function percentChange(current: number, previous: number | null | undefined) {
  if (previous === null || previous === undefined || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function hoursSince(value: string, now: number) {
  const time = serverTime(value);
  return Number.isNaN(time) ? 0 : Math.max(0, (now - time) / 3_600_000);
}

/** "chờ 3 ngày" from 48h, "chờ 42 giờ" from 1h, else "hôm nay". */
export function waitLabel(value: string, now: number, t: TFunction) {
  const hours = hoursSince(value, now);
  if (hours >= 48) return t("studio:wait.days", { n: Math.floor(hours / 24) });
  if (hours >= 1) return t("studio:wait.hours", { n: Math.floor(hours) });
  return t("studio:wait.today");
}

/** "3 ngày", "42 giờ", "hôm nay" (after "cũ nhất"). */
export function waitShort(value: string, now: number, t: TFunction) {
  const hours = hoursSince(value, now);
  if (hours >= 48) return t("studio:waitShort.days", { n: Math.floor(hours / 24) });
  if (hours >= 1) return t("studio:waitShort.hours", { n: Math.floor(hours) });
  return t("studio:wait.today");
}

/** "2 ngày trước", "5 giờ trước", "vừa xong". */
export function agoLabel(value: string, now: number, t: TFunction) {
  const hours = hoursSince(value, now);
  if (hours >= 24) return t("studio:ago.days", { n: Math.floor(hours / 24) });
  if (hours >= 1) return t("studio:ago.hours", { n: Math.floor(hours) });
  const minutes = Math.floor(hours * 60);
  return minutes >= 1 ? t("studio:ago.minutes", { n: minutes }) : t("studio:ago.now");
}

/** 03:10 · 1:02:05 */
export function mmss(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${String(m).padStart(2, "0")}:${sec}`;
}

/** "03:10" or "190" → seconds; null when it is not a time. */
export function parseMmss(text: string) {
  const parts = text.trim().split(":").map((p) => p.trim());
  if (!parts.length || parts.some((p) => !/^\d+$/.test(p)) || parts.length > 3) return null;
  if (parts.length > 1 && parts.slice(1).some((part) => Number(part) >= 60)) return null;
  return parts.reduce((total, p) => total * 60 + Number(p), 0);
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Rounds to the 0.5 grid of the grading UI. */
export function roundHalf(value: number) {
  return Math.round(value * 2) / 2;
}

/** Reads "8,5" as well as "8.5". */
export function parseDecimal(text: string) {
  const value = Number(text.replace(",", ".").trim());
  return text.trim() !== "" && Number.isFinite(value) ? value : null;
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(-2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
}
