const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

/** The i18n key under `errors.` for what is wrong with an email, if anything. */
export function emailIssue(email: string): "required" | "emailInvalid" | undefined {
  const value = email.trim();
  if (!value) return "required";
  return EMAIL_PATTERN.test(value) ? undefined : "emailInvalid";
}

/** After a rejected submit, puts the caret in the first field that shows an error. */
export function focusFirstInvalid(form: HTMLFormElement) {
  requestAnimationFrame(() => form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
}
