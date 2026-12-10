/** `yyyy-MM-dd` to `MM/yyyy`. */
export function monthYear(date?: string | null) {
  return date && /^\d{4}-\d{2}/.test(date) ? `${date.slice(5, 7)}/${date.slice(0, 4)}` : null;
}

/** The bio's first sentence, as the one-line headline under the name. */
export function headline(bio?: string | null) {
  const text = (bio ?? "").trim().split(/\n/)[0] ?? "";
  const end = text.search(/[.!?](\s|$)/);
  return end > 0 ? text.slice(0, end + 1) : text;
}
