import type { CertificateChecks, CertificateConditionsRequest } from "@/shared/types";

/** The server's rule, replayed on the client for the dialog's impact line and the row flags. */
export function passes(checks: CertificateChecks, c: CertificateConditionsRequest) {
  return {
    lessons: checks.completionPercent >= c.minCompletionPercent,
    quiz: checks.minQuizScore === null || checks.minQuizScore >= c.minQuizScore,
    assignments: checks.minAssignmentScore === null || checks.minAssignmentScore >= c.minAssignmentScore,
    // an older server sends no lab score: nothing to hold against
    labs: checks.minLabScore == null || checks.minLabScore >= c.minLabScore,
  };
}

export function isEligible(checks: CertificateChecks | undefined, c: CertificateConditionsRequest) {
  if (!checks) return false;
  const p = passes(checks, c);
  return p.lessons && p.quiz && p.assignments && p.labs;
}

/** A printed name typed all in lower case ("lê văn tú") is worth a second look. */
export function looksLowercase(name: string) {
  return /\p{L}/u.test(name) && name === name.toLocaleLowerCase("vi");
}
