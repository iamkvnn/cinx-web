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
import { PasswordField, PasswordStrength } from "../components/PasswordField";
import { useLoginOutcome } from "../complete-sign-in";
import { webDevice } from "../device";
import { emailIssue, focusFirstInvalid } from "../lib/field-checks";
import { authMessage } from "../lib/messages";
import { preview, previewErrorCode } from "../lib/preview";
import { safeReturnUrl } from "../session";

type Errors = { displayName?: string; email?: string; password?: string };

/** /register: name, email and password; the next screen asks for the code mailed to the address. */
export function RegisterPage() {
  const { t, i18n } = useTranslation("auth");
  const [params] = useSearchParams();
  const returnUrl = safeReturnUrl(params.get("returnUrl"));
  const query = returnUrl === "/" ? "" : `?returnUrl=${encodeURIComponent(returnUrl)}`;
  const navigate = useNavigate();
  const outcome = useLoginOutcome(returnUrl);
  const locale = i18n.language === "en" ? "en" : "vi";
  const filled = preview("au-fill");
  const [displayName, setDisplayName] = useState(filled ? "Trần Minh Anh" : "");
  const [email, setEmail] = useState(filled ? "minhanh@example.com" : "");
  const [password, setPassword] = useState(filled ? "đi học mỗi ngày" : "");
  const [errors, setErrors] = useState<Errors>(() => (previewErrorCode() === "EMAIL_TAKEN" ? { email: t("errors.EMAIL_TAKEN") } : {}));
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(preview("au-busy"));

  const lengthIssue = password.length < 8 || password.length > 128;
  const clear = (field: keyof Errors) => setErrors((current) => ({ ...current, [field]: undefined }));
  const show = (field: keyof Errors, message: string) => setErrors((current) => ({ ...current, [field]: message }));

  /** Leaving a field that holds something says what is wrong with it; an empty one waits for the submit. */
  function checkEmail() {
    const issue = email.trim() ? emailIssue(email) : undefined;
    if (issue) show("email", t(`errors.${issue}`));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Errors = {};
    if (!displayName.trim()) found.displayName = t("errors.required");
    const issue = emailIssue(email);
    if (issue) found.email = t(`errors.${issue}`);
    if (lengthIssue) found.password = t("errors.LENGTH");
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length) return focusFirstInvalid(event.currentTarget);
    setBusy(true);
    try {
      const sent = await AuthApi.register({ displayName: displayName.trim(), email: email.trim(), password, locale });
      void navigate(`/verify-email${query}`, { state: { email: email.trim(), resendAfterSeconds: sent.resendAfterSeconds } });
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "EMAIL_TAKEN") setErrors({ email: t("errors.EMAIL_TAKEN") });
      else if (problem?.code === "WEAK_PASSWORD") setErrors({ password: authMessage(t, error, problem) });
      else if (problem?.code === "VALIDATION_FAILED" && Object.keys(problem.fields).length) {
        setErrors({ displayName: problem.fields.displayName, email: problem.fields.email, password: problem.fields.password });
        setFormError(authMessage(t, error, problem));
      } else setFormError(authMessage(t, error, problem));
    } finally {
      setBusy(false);
    }
  }

  async function google(idToken: string) {
    setBusy(true);
    setFormError(undefined);
    try {
      await outcome(await AuthApi.signInWithGoogle({ ...webDevice(), idToken, locale }));
    } catch (error) {
      setFormError(authMessage(t, error));
    } finally {
      setBusy(false);
    }
  }

  const loginLink = `/login${query}`;
  return (
    <AuthLayout
      pageTitle={t("register.pageTitle")}
      title={t("register.title")}
      subtitle={t("register.sub")}
      footer={<>{t("register.haveAccount")} <Link to={loginLink} className="font-bold text-brand hover:underline">{t("register.login")}</Link></>}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
        <Field label={t("common.displayName")} error={errors.displayName}>
          <Input value={displayName} onChange={(event) => { setDisplayName(event.target.value); clear("displayName"); }} placeholder={t("common.displayNamePlaceholder")} autoComplete="name" maxLength={80} autoFocus disabled={busy} />
        </Field>
        <Field
          label={t("common.email")}
          error={errors.email === t("errors.EMAIL_TAKEN") ? <>{errors.email} <Link to={loginLink} className="font-bold text-brand hover:underline">{t("register.login")}</Link></> : errors.email}
        >
          <Input type="email" value={email} onChange={(event) => { setEmail(event.target.value); clear("email"); }} onBlur={checkEmail} placeholder={t("common.emailPlaceholder")} autoComplete="email" disabled={busy} />
        </Field>
        <div className="grid gap-2.5">
          <PasswordField label={t("common.password")} value={password} onChange={(value) => { setPassword(value); clear("password"); }} onLeave={() => { if (password && lengthIssue) show("password", t("errors.LENGTH")); }} autoComplete="new-password" error={errors.password} disabled={busy} />
          <PasswordStrength password={password} />
        </div>
        {formError ? <FormError>{formError}</FormError> : null}
        <Button type="submit" variant="tactile" size="lg" loading={busy}>{t("register.submit")}</Button>
      </form>
      {googleOffered() ? <div aria-hidden className="flex items-center gap-3 text-xs font-semibold uppercase text-fg-subtle before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t("common.or")}</div> : null}
      <GoogleButton onCredential={(token) => void google(token)} disabled={busy} />
    </AuthLayout>
  );
}
