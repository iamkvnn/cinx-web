import type { TFunction } from "i18next";
import { authProblem, type AuthProblem } from "@/shared/api/endpoints/auth-api";
import { isAxiosError } from "axios";
import i18n, { localeOf } from "@/shared/i18n";

/** "45 giây", "2 phút", "1 giờ": the wait a lock or a resend limit tells. */
export function waitText(t: TFunction, seconds: number) {
  if (seconds < 60) return t("auth:common.seconds", { count: Math.max(1, Math.ceil(seconds)) });
  if (seconds < 3600) return t("auth:common.minutes", { count: Math.ceil(seconds / 60) });
  return t("auth:common.hours", { count: Math.ceil(seconds / 3600) });
}

/** A failure turned into one message in the app's voice, whichever contract code it carries. */
export function authMessage(t: TFunction, error: unknown, problem: AuthProblem | undefined = authProblem(error)): string {
  if (!problem) return isAxiosError(error) && !error.response ? t("auth:errors.network") : t("auth:errors.generic");
  switch (problem.code) {
    case "WEAK_PASSWORD":
      return problem.rules.length ? t(`auth:errors.${problem.rules[0]}`) : t("auth:errors.WEAK_PASSWORD");
    case "ACCOUNT_LOCKED_TEMPORARILY":
      return t("auth:errors.ACCOUNT_LOCKED_TEMPORARILY", { wait: waitText(t, problem.retryAfterSeconds ?? 60) });
    case "RESEND_TOO_SOON":
      return t("auth:errors.RESEND_TOO_SOON", { wait: waitText(t, problem.retryAfterSeconds ?? 60) });
    case "ACCOUNT_BANNED":
      return problem.banExpiresAt
        ? t("auth:errors.ACCOUNT_BANNED_UNTIL", { date: new Date(problem.banExpiresAt).toLocaleDateString(localeOf(i18n.language)) })
        : t("auth:errors.ACCOUNT_BANNED");
    case "CODE_INVALID":
      if (problem.attemptsLeft === undefined) return t("auth:errors.CODE_INVALID_PLAIN");
      return problem.attemptsLeft > 0 ? t("auth:errors.CODE_INVALID", { count: problem.attemptsLeft }) : t("auth:errors.CODE_INVALID_NONE");
    default: {
      const key = `auth:errors.${problem.code}`;
      if (problem.code && t(key, { defaultValue: "" })) return t(key);
      return problem.status === 429 ? t("auth:errors.RATE_LIMITED") : t("auth:errors.generic");
    }
  }
}
