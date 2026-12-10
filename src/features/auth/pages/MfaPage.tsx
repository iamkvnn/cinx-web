import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button } from "@/shared/ui/Button";
import { Field, Input } from "@/shared/ui/Field";
import { AuthLayout } from "../components/AuthLayout";
import { CodeInput } from "../components/CodeInput";
import { FormError } from "../components/FormError";
import { TotpEnroll } from "../components/TotpEnroll";
import { useCompleteSignIn, type MfaState } from "../complete-sign-in";
import { authMessage } from "../lib/messages";
import { preview, previewErrorCode } from "../lib/preview";

/** /login/mfa: the second step of a sign-in: a TOTP or recovery code, or the forced setup of TOTP for staff roles. */
export function MfaPage() {
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const given = useLocation().state as MfaState | null;
  // a dev preview frame has no sign-in behind it, so it supplies a challenge of its own
  const state: MfaState | null = given ?? (import.meta.env.DEV && (preview("au-mfa") || preview("au-mfa-setup")) ? { challengeToken: "preview", setup: preview("au-mfa-setup"), returnUrl: "/" } : null);
  const complete = useCompleteSignIn();
  const [recovery, setRecovery] = useState(preview("au-recovery-code"));
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | undefined>(() => (previewErrorCode() === "TOTP_INVALID" ? t("errors.TOTP_INVALID") : undefined));
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(preview("au-busy"));

  if (!state) return <Navigate to="/login" replace />;

  async function submit(value: string) {
    if (busy || !state) return;
    const clean = recovery ? value.trim().toLowerCase() : value;
    if (!clean || (!recovery && clean.length !== 6)) return;
    setBusy(true);
    setError(undefined);
    try {
      await complete(await AuthApi.loginMfa({ challengeToken: state.challengeToken, code: clean }), state.returnUrl);
    } catch (e) {
      const problem = authProblem(e);
      setError(authMessage(t, e, problem));
      setExpired(problem?.code === "CHALLENGE_INVALID");
      if (!recovery) {
        setCode("");
        setAttempt((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  const back = <Link to="/login" replace className="font-bold text-brand hover:underline">{t("common.backToLogin")}</Link>;

  if (state.setup) {
    return (
      <AuthLayout pageTitle={t("mfa.pageTitle")} title={t("mfa.setupTitle")} subtitle={t("mfa.setupSub")} footer={back}>
        <TotpEnroll challengeToken={state.challengeToken} onDone={(tokens) => (tokens ? void complete(tokens, state.returnUrl) : void navigate("/login", { replace: true }))} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout pageTitle={t("mfa.pageTitle")} title={t("mfa.title")} subtitle={recovery ? t("mfa.recoverySub") : t("mfa.sub")} footer={back}>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit(code);
        }}
      >
        {recovery ? (
          <Field label={t("mfa.recoveryLabel")} error={error && !expired ? error : undefined}>
            <Input value={code} onChange={(event) => { setCode(event.target.value); setError(undefined); }} placeholder={t("mfa.recoveryPlaceholder")} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={16} autoFocus disabled={busy} className="font-code tracking-wider" />
          </Field>
        ) : (
          <CodeInput key={attempt} value={code} onChange={(v) => { setCode(v); setError(undefined); }} onComplete={(v) => void submit(v)} invalid={!!error} disabled={busy} label={t("mfa.groupLabel")} />
        )}
        {error && (expired || !recovery) ? <FormError>{error}</FormError> : null}
        <Button type="submit" variant="tactile" size="lg" loading={busy} disabled={recovery ? !code.trim() : code.length !== 6}>{t("mfa.submit")}</Button>
      </form>
      <Button variant="ghost" onClick={() => { setRecovery((v) => !v); setCode(""); setError(undefined); setAttempt((n) => n + 1); }} className="justify-self-center">
        {recovery ? t("mfa.useApp") : t("mfa.useRecovery")}
      </Button>
    </AuthLayout>
  );
}
