import { useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import { Trans, useTranslation } from "react-i18next";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button } from "@/shared/ui/Button";
import { AuthLayout } from "../components/AuthLayout";
import { CodeInput } from "../components/CodeInput";
import { FormError } from "../components/FormError";
import { useCompleteSignIn } from "../complete-sign-in";
import { webDevice } from "../device";
import { authMessage } from "../lib/messages";
import { preview, previewErrorCode } from "../lib/preview";
import { useCountdown } from "../lib/use-countdown";
import { safeReturnUrl } from "../session";

type VerifyState = { email: string; resendAfterSeconds?: number } | null;

/** /verify-email: the six-digit code mailed after registering (or after a sign-in with an unverified email). */
export function VerifyEmailPage() {
  const { t, i18n } = useTranslation("auth");
  const state = useLocation().state as VerifyState;
  const [params] = useSearchParams();
  const returnUrl = safeReturnUrl(params.get("returnUrl"));
  const query = returnUrl === "/" ? "" : `?returnUrl=${encodeURIComponent(returnUrl)}`;
  const complete = useCompleteSignIn();
  const email = state?.email ?? (import.meta.env.DEV && preview("au-fill") ? "minhanh@example.com" : "");
  const [code, setCode] = useState(preview("au-code") ? "4827" : "");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | undefined>(() => {
    const seeded = previewErrorCode();
    return seeded === "CODE_INVALID" ? t("errors.CODE_INVALID", { count: 3 }) : seeded === "CODE_EXPIRED" ? t("errors.CODE_EXPIRED") : undefined;
  });
  const [info, setInfo] = useState<string>();
  const [resending, setResending] = useState(false);
  const [busy, setBusy] = useState(preview("au-busy"));
  const [left, startCountdown] = useCountdown(state?.resendAfterSeconds ?? (preview("au-fill") ? 38 : 0));

  if (!email) return <Navigate to={`/register${query}`} replace />;

  async function verify(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError(undefined);
    setInfo(undefined);
    try {
      await complete(await AuthApi.verifyEmail({ ...webDevice(), email, code: value }), returnUrl);
    } catch (e) {
      const problem = authProblem(e);
      setError(authMessage(t, e, problem));
      if (problem?.code === "CODE_INVALID") {
        setCode("");
        setAttempt((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (resending) return;
    setResending(true);
    setError(undefined);
    setInfo(undefined);
    try {
      const sent = await AuthApi.resendCode({ email, purpose: "VERIFY_EMAIL", locale: i18n.language === "en" ? "en" : "vi" });
      startCountdown(sent.resendAfterSeconds);
      setCode("");
      setAttempt((n) => n + 1);
      setInfo(t("verify.resent", { email }));
    } catch (e) {
      const problem = authProblem(e);
      if (problem?.code === "RESEND_TOO_SOON") startCountdown(problem.retryAfterSeconds ?? 60);
      setError(authMessage(t, e, problem));
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthLayout
      pageTitle={t("verify.pageTitle")}
      title={t("verify.title")}
      subtitle={<Trans t={t} i18nKey="verify.sub" values={{ email }} components={{ b: <b className="font-bold text-fg" /> }} />}
      footer={<Link to={`/register${query}`} className="font-bold text-brand hover:underline">{t("verify.changeEmail")}</Link>}
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void verify(code);
        }}
      >
        <CodeInput key={attempt} value={code} onChange={(v) => { setCode(v); setError(undefined); }} onComplete={(v) => void verify(v)} invalid={!!error} disabled={busy} label={t("verify.groupLabel")} />
        {error ? <FormError>{error}</FormError> : null}
        {info && !error ? <p role="status" className="m-0 text-sm font-medium text-ok-strong">{info}</p> : null}
        <Button type="submit" variant="tactile" size="lg" loading={busy} disabled={code.length !== 6}>{t("verify.submit")}</Button>
      </form>
      <Button variant="ghost" onClick={() => void resend()} disabled={left > 0 || busy || resending} className="justify-self-center">
        {left > 0 ? t("verify.resendIn", { count: left }) : t("verify.resend")}
      </Button>
    </AuthLayout>
  );
}
