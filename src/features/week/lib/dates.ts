// Plan dates are ISO calendar dates (YYYY-MM-DD) in Asia/Ho_Chi_Minh, computed by the backend.
// They are handled as plain calendar values here, never through the browser's time zone.

export function parseIso(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}

/** 0 = Monday … 6 = Sunday, like the plan's week rows. */
export function weekdayIndex(date: string) {
  const { y, m, d } = parseIso(date);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function addDays(date: string, days: number) {
  const { y, m, d } = parseIso(date);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return next.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  const a = parseIso(from);
  const b = parseIso(to);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
}

/** "30/09" */
export function dayMonth(date: string) {
  const { m, d } = parseIso(date);
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}

/** "31/01/2027" */
export function fullDate(date: string) {
  const { y } = parseIso(date);
  return `${dayMonth(date)}/${y}`;
}

export function secondsToClock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
