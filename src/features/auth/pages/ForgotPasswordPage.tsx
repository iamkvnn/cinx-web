import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { Trans, useTranslation } from "react-i18next";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button } from "@/shared/ui/Button";
import { Field, Input } from "@/shared/ui/Field";
import { AuthLayout } from "../components/AuthLayout";
import { CodeInput } from "../components/CodeInput";
import { FormError } from "../components/FormError";
import { PasswordField, PasswordStrength } from "../components/PasswordField";
import { useLoginOutcome } from "../complete-sign-in";
import { webDevice } from "../device";
import { emailIssue, focusFirstInvalid } from "../lib/field-checks";
import { authMessage } from "../lib/messages";
import { preview, previewErrorCode } from "../lib/preview";
import { useCountdown } from "../lib/use-countdown";
import { safeReturnUrl } from "../session";

/** Router state when the profile opens this screen for an account with no password yet: the code is sent on arrival. */
type ForgotState = { email: string; mode?: "set"; returnUrl?: string } | null;

/** /forgot-password: the email first, then the code and the new password on one screen; it also signs the user in. */
export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation("auth");
  const state = useLocation().state as ForgotState;
  const [params] = useSearchParams();
  const returnUrl = safeReturnUrl(state?.returnUrl ?? params.get("returnUrl"));
  const query = returnUrl === "/" ? "" : `?returnUrl=${encodeURIComponent(returnUrl)}`;
  const outcome = useLoginOutcome(returnUrl);
  const locale = i18n.language === "en" ? "en" : "vi";
  const setting = state?.mode === "set";
  const reviewing = preview("au-reset");
  const [email, setEmail] = useState(state?.email ?? (reviewing ? "minhanh@example.com" : ""));
  const [step, setStep] = useState<"email" | "reset">(state?.email || reviewing ? "reset" : "email");
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [password, setPassword] = useState(preview("au-fill") ? "đi học mỗi ngày" : "");
  const [emailError, setEmailError] = useState<string>();
  const [codeError, setCodeError] = useState<string | undefined>(() => (previewErrorCode() === "CODE_EXPIRED" ? t("errors.CODE_EXPIRED") : undefined));
  const [passwordError, setPasswordError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [busy, setBusy] = useState(preview("au-busy"));
  const [left, startCountdown] = useCountdown(reviewing ? 41 : 0);

  async function send(address: string) {
    setBusy(true);
    setFormError(undefined);
    setEmailError(undefined);
    try {
      const sent = await AuthApi.forgotPassword({ email: address, locale });
      startCountdown(sent.resendAfterSeconds);
      setStep("reset");
      setInfo(t("forgot.sent"));
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "RESEND_TOO_SOON") startCountdown(problem.retryAfterSeconds ?? 60);
      setFormError(authMessage(t, error, problem));
    } finally {
      setBusy(false);
    }
  }

  // the profile's "Đặt mật khẩu": the account is known, so the code goes out as the screen opens
  const autoSent = useRef(false);
  useEffect(() => {
    if (!state?.email || autoSent.current) return;
    autoSent.current = true;
    void send(state.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lengthIssue = password.length < 8 || password.length > 128;

  /** Leaving a field that holds something says what is wrong with it; an empty one waits for the submit. */
  function checkEmail() {
    const issue = email.trim() ? emailIssue(email) : undefined;
    if (issue) setEmailError(t(`errors.${issue}`));
  }

  function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue = emailIssue(email);
    if (issue) {
      setEmailError(t(`errors.${issue}`));
      return focusFirstInvalid(event.currentTarget);
    }
    void send(email.trim());
  }

  async function submitReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCodeError(undefined);
    setPasswordError(undefined);
    setFormError(undefined);
    if (code.length !== 6) return setCodeError(t("errors.codeShort"));
    if (lengthIssue) {
      setPasswordError(t("errors.LENGTH"));
      return focusFirstInvalid(event.currentTarget);
    }
    setBusy(true);
    try {
      await outcome(await AuthApi.resetPassword({ ...webDevice(), email, code, newPassword: password }));
    } catch (error) {
      const problem = authProblem(error);
      const message = authMessage(t, error, problem);
      if (problem?.code === "WEAK_PASSWORD") setPasswordError(message);
      else if (problem?.code === "CODE_INVALID" || problem?.code === "CODE_EXPIRED") {
        setCodeError(message);
        if (problem.code === "CODE_INVALID") {
          setCode("");
          setAttempt((n) => n + 1);
        }
      } else setFormError(message);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (busy) return;
    setBusy(true);
    setInfo(undefined);
    setCodeError(undefined);
    try {
      const sent = await AuthApi.resendCode({ email, purpose: "RESET_PASSWORD", locale });
      startCountdown(sent.resendAfterSeconds);
      setCode("");
      setAttempt((n) => n + 1);
      setInfo(t("verify.resent", { email }));
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "RESEND_TOO_SOON") startCountdown(problem.retryAfterSeconds ?? 60);
      setCodeError(authMessage(t, error, problem));
    } finally {
      setBusy(false);
    }
  }

  const back = <Link to={`/login${query}`} className="font-bold text-brand hover:underline">{t("common.backToLogin")}</Link>;

  if (step === "email") {
    return (
      <AuthLayout pageTitle={t("forgot.pageTitle")} title={t("forgot.title")} subtitle={t("forgot.sub")} footer={back}>
        <form noValidate onSubmit={submitEmail} className="grid gap-4">
          <Field label={t("common.email")} error={emailError}>
            <Input type="email" value={email} onChange={(event) => { setEmail(event.target.value); setEmailError(undefined); }} onBlur={checkEmail} placeholder={t("common.emailPlaceholder")} autoComplete="email" autoFocus disabled={busy} />
          </Field>
          {formError ? <FormError>{formError}</FormError> : null}
          <Button type="submit" variant="tactile" size="lg" loading={busy}>{t("forgot.send")}</Button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      pageTitle={t("forgot.pageTitle")}
      title={setting ? t("forgot.setTitle") : t("forgot.resetTitle")}
      subtitle={<Trans t={t} i18nKey={setting ? "forgot.setSub" : "forgot.resetSub"} values={{ email }} components={{ b: <b className="font-bold text-fg" /> }} />}
      footer={setting ? undefined : <button type="button" onClick={() => { setStep("email"); setCode(""); setInfo(undefined); setFormError(undefined); }} className="inline-flex min-h-6 items-center font-bold text-brand hover:underline">{t("forgot.otherEmail")}</button>}
    >
      <form noValidate onSubmit={(event) => void submitReset(event)} className="grid gap-4">
        <Field label={t("forgot.code")} error={codeError} hint={info}>
          <CodeInput key={attempt} value={code} onChange={(v) => { setCode(v); setCodeError(undefined); }} invalid={!!codeError} disabled={busy} label={t("verify.groupLabel")} autoFocus={!setting || !busy} />
        </Field>
        <div className="grid gap-2.5">
          <PasswordField label={t("common.newPassword")} value={password} onChange={(value) => { setPassword(value); setPasswordError(undefined); }} onLeave={() => { if (password && lengthIssue) setPasswordError(t("errors.LENGTH")); }} autoComplete="new-password" error={passwordError} disabled={busy} />
          <PasswordStrength password={password} />
        </div>
        {formError ? <FormError>{formError}</FormError> : null}
        <Button type="submit" variant="tactile" size="lg" loading={busy}>{setting ? t("forgot.set") : t("forgot.reset")}</Button>
      </form>
      <Button variant="ghost" onClick={() => void resend()} disabled={left > 0 || busy} className="justify-self-center">
        {left > 0 ? t("verify.resendIn", { count: left }) : t("verify.resend")}
      </Button>
    </AuthLayout>
  );
}
