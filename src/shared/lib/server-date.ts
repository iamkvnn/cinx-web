const ZONED = /(?:Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Epoch millis of a backend timestamp; NaN when it is not one. The backend sends zone-less
 * UTC LocalDateTime ("2026-10-13T02:33:54.295546"), which Date.parse would read as local time.
 */
export function serverTime(value: string | null | undefined): number {
  if (!value) return Number.NaN;
  // fractions beyond milliseconds are not parsed by every engine
  const text = value.trim().replace(" ", "T").replace(/(\.\d{3})\d+/, "$1");
  if (!text.includes("T") || ZONED.test(text)) return Date.parse(text);
  return Date.parse(`${text}Z`);
}

/** The backend timestamp as a Date (an invalid Date when it is not one). */
export function serverDate(value: string | null | undefined): Date {
  return new Date(serverTime(value));
}
