export type Level = 0 | 1 | 2 | 3 | 4;

/** Length first (NIST SP 800-63B): 8 is the rule, longer is better, mixing character kinds adds a little. */
export function strengthOf(password: string): Level {
  if (password.length < 8) return password ? 1 : 0;
  const kinds = [/[a-zà-ỹ]/, /[A-ZÀ-Ỹ]/, /\d/, /[^\wà-ỹÀ-Ỹ]/].filter((re) => re.test(password)).length;
  if (password.length >= 16 || (password.length >= 12 && kinds >= 3)) return 4;
  if (password.length >= 12 || kinds >= 3) return 3;
  return 2;
}

