import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button } from "@/shared/ui/Button";
import { Field, Input } from "@/shared/ui/Field";
import { AuthLayout } from "../components/AuthLayout";
import { FormError } from "../components/FormError";
import { GoogleButton } from "../components/GoogleButton";
import { googleOffered } from "../lib/google";
import { PasswordField } from "../components/PasswordField";
import { useLoginOutcome } from "../complete-sign-in";
import { webDevice } from "../device";
import { emailIssue, focusFirstInvalid } from "../lib/field-checks";
import { authMessage, waitText } from "../lib/messages";
import { preview, previewErrorCode } from "../lib/preview";
import { useCountdown } from "../lib/use-countdown";
import { safeReturnUrl } from "../session";

/** /login: email and password, the way back to a forgotten password, and Google. */
export function LoginPage() {
  const { t, i18n } = useTranslation("auth");
  const [params] = useSearchParams();
  const returnUrl = safeReturnUrl(params.get("returnUrl"));
  const query = returnUrl === "/" ? "" : `?returnUrl=${encodeURIComponent(returnUrl)}`;
  const navigate = useNavigate();
  const outcome = useLoginOutcome(returnUrl);
  const [email, setEmail] = useState(preview("au-fill") ? "minhanh@example.com" : "");
  const [password, setPassword] = useState(preview("au-fill") ? "correct horse battery" : "");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<{ message: string; locked?: boolean } | undefined>(() => {
    const code = previewErrorCode();
    return code ? { message: t(`auth:errors.${code}`, { wait: "1 phút", defaultValue: t("auth:errors.generic") }) } : undefined;
  });
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(preview("au-busy"));
  const [lockLeft, startLock] = useCountdown(0);

  function fail(error: unknown) {
    const problem = authProblem(error);
    if (problem?.code === "EMAIL_NOT_VERIFIED") {
      void navigate(`/verify-email${query}`, { state: { email: email.trim(), resendAfterSeconds: 60 } });
      return;
    }
    if (problem?.code === "ACCOUNT_LOCKED_TEMPORARILY") startLock(problem.retryAfterSeconds ?? 60);
    setFormError({ message: authMessage(t, error, problem), locked: problem?.code === "ACCOUNT_LOCKED_TEMPORARILY" });
    setShake((n) => n + 1);
  }

  /** Leaving a field that holds something says what is wrong with it; an empty one waits for the submit. */
  function checkEmail() {
    const issue = email.trim() ? emailIssue(email) : undefined;
    if (issue) setFieldErrors((current) => ({ ...current, email: t(`errors.${issue}`) }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: typeof fieldErrors = {};
    const issue = emailIssue(email);
    if (issue) errors.email = t(`errors.${issue}`);
    if (!password) errors.password = t("errors.required");
    setFieldErrors(errors);
    if (errors.email || errors.password) return focusFirstInvalid(event.currentTarget);
    setBusy(true);
    setFormError(undefined);
    try {
      await outcome(await AuthApi.login({ ...webDevice(), email: email.trim(), password }));
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function google(idToken: string) {
    setBusy(true);
    setFormError(undefined);
    try {
      await outcome(await AuthApi.signInWithGoogle({ ...webDevice(), idToken, locale: i18n.language === "en" ? "en" : "vi" }));
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  const locked = lockLeft > 0;
  const message = formError?.locked ? (locked ? t("errors.ACCOUNT_LOCKED_TEMPORARILY", { wait: waitText(t, lockLeft) }) : undefined) : formError?.message;

  return (
    <AuthLayout
      pageTitle={t("login.pageTitle")}
      title={t("login.title")}
      subtitle={t("login.sub")}
      footer={<>{t("login.noAccount")} <Link to={`/register${query}`} className="font-bold text-brand hover:underline">{t("login.register")}</Link></>}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
        <Field label={t("common.email")} error={fieldErrors.email}>
          <Input type="email" value={email} onChange={(event) => { setEmail(event.target.value); setFieldErrors((current) => ({ ...current, email: undefined })); }} onBlur={checkEmail} placeholder={t("common.emailPlaceholder")} autoComplete="username" autoFocus disabled={busy} />
        </Field>
        <div className="grid gap-1.5">
          <PasswordField label={t("common.password")} value={password} onChange={(value) => { setPassword(value); setFieldErrors((current) => ({ ...current, password: undefined })); }} autoComplete="current-password" error={fieldErrors.password} disabled={busy} />
          <Link to={`/forgot-password${query}`} className="inline-flex min-h-6 w-fit items-center justify-self-end text-sm font-semibold text-brand hover:underline">{t("login.forgot")}</Link>
        </div>
        {message ? <FormError shake={shake}>{message}</FormError> : null}
        <Button type="submit" variant="tactile" size="lg" loading={busy} disabled={locked}>{t("login.submit")}</Button>
      </form>
      {googleOffered() ? <div aria-hidden className="flex items-center gap-3 text-xs font-semibold uppercase text-fg-subtle before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t("common.or")}</div> : null}
      <GoogleButton onCredential={(token) => void google(token)} disabled={busy} />
    </AuthLayout>
  );
}
