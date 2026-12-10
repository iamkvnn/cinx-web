import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, ExternalLink, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TokenResponse } from "@/shared/api/auth-types";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { Button } from "@/shared/ui/Button";
import { authMessage } from "../lib/messages";
import { preview } from "../lib/preview";
import { CodeInput } from "./CodeInput";

/** A button that copies `text` and says so for two seconds. */
function CopyButton({ text, label, done, variant = "secondary" }: { text: string; label: string; done: string; variant?: "secondary" | "ghost" }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      variant={variant}
      onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true), () => undefined)}
    >
      {copied ? <Check aria-hidden className="text-ok-strong" /> : <Copy aria-hidden />}
      <span aria-live="polite">{copied ? done : label}</span>
    </Button>
  );
}

/** The ten recovery codes, shown once. */
export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation("auth");
  return (
    <div className="grid gap-4">
      <div className="flex items-start gap-3 rounded-md bg-warn-subtle p-3.5 text-sm text-warn-strong">
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        <div>
          <h2 className="m-0 text-base font-bold">{t("totp.recoveryTitle")}</h2>
          <p className="m-0 mt-0.5">{t("totp.recoveryText")}</p>
        </div>
      </div>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
        {codes.map((code) => (
          <li key={code} className="rounded-md bg-soft px-3 py-2 text-center font-code text-base font-semibold tracking-wider text-fg">{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        <CopyButton text={codes.join("\n")} label={t("totp.copyAll")} done={t("totp.copied")} />
        <Button variant="tactile" onClick={onDone}>{t("totp.recoveryDone")}</Button>
      </div>
    </div>
  );
}

/**
 * Turns on TOTP: the key to add to an authenticator app, a confirming code, then the recovery codes. Used signed in
 * (profile) and inside a MFA_SETUP_REQUIRED challenge (`challengeToken`), where finishing also hands back the tokens.
 * There is no QR here (no QR library in the app yet): the key is typed in, or the setup link opens the app on a phone.
 */
export function TotpEnroll({ challengeToken, onDone }: { challengeToken?: string; onDone: (tokens?: TokenResponse) => void }) {
  const { t } = useTranslation("auth");
  const setup = useQuery({
    queryKey: ["auth", "totp-setup", challengeToken ?? "me"],
    queryFn: () => AuthApi.setupTotp(challengeToken),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<{ codes: string[]; tokens?: TokenResponse }>();

  async function confirm(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await AuthApi.confirmTotp({ code: value, challengeToken });
      setDone({ codes: result.recoveryCodes, tokens: result.tokens });
    } catch (e) {
      const problem = authProblem(e);
      setError(authMessage(t, e, problem));
      if (problem?.code === "TOTP_INVALID" || problem?.code === "CODE_INVALID") setCode("");
    } finally {
      setBusy(false);
    }
  }

  // a preview frame can open on the recovery codes
  useEffect(() => {
    if (!preview("au-recovery") || !setup.data) return;
    const timer = window.setTimeout(() => void confirm("123456"), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup.data]);

  if (done) return <RecoveryCodes codes={done.codes} onDone={() => onDone(done.tokens)} />;

  if (setup.isPending) {
    return <p role="status" className="m-0 flex items-center gap-2 py-6 text-sm text-fg-muted"><Loader2 aria-hidden className="size-4 animate-spin text-brand" />{t("totp.loading")}</p>;
  }
  if (setup.isError) {
    const problem = authProblem(setup.error);
    return (
      <div role="alert" className="grid justify-items-start gap-3 py-2">
        <p className="m-0 text-sm font-semibold text-bad-strong">{problem?.code ? authMessage(t, setup.error, problem) : t("totp.loadFailed")}</p>
        <Button variant="secondary" onClick={() => void setup.refetch()}>{t("totp.retry")}</Button>
      </div>
    );
  }

  const { secret, otpauthUri } = setup.data;
  return (
    <div className="grid gap-5">
      <section className="grid gap-3">
        <h2 className="m-0 flex items-center gap-2 text-base font-bold text-fg"><ShieldCheck aria-hidden className="size-4.5 text-brand" />{t("totp.stepApp")}</h2>
        <p className="m-0 text-sm text-fg-muted">{t("totp.appHelp")}</p>
        <div className="grid gap-1.5 rounded-md bg-soft p-3.5">
          <span className="text-xs font-semibold text-fg-muted">{t("totp.secretLabel")}</span>
          <code className="flex flex-wrap gap-x-3 font-code text-base font-semibold tracking-wider text-fg sm:text-lg">{secret.match(/.{1,4}/g)?.map((group, i) => <span key={i}>{group}</span>)}</code>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={secret} label={t("totp.copy")} done={t("totp.copied")} />
          <Button asChild variant="ghost"><a href={otpauthUri}><ExternalLink aria-hidden />{t("totp.openApp")}</a></Button>
          <CopyButton variant="ghost" text={otpauthUri} label={t("totp.copyLink")} done={t("totp.copied")} />
        </div>
      </section>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void confirm(code);
        }}
      >
        <h2 className="m-0 text-base font-bold text-fg">{t("totp.stepCode")}</h2>
        <p id="totp-code-help" className="m-0 text-sm text-fg-muted">{t("totp.codeHelp")}</p>
        <CodeInput value={code} onChange={(v) => { setCode(v); setError(undefined); }} onComplete={(v) => void confirm(v)} invalid={!!error} disabled={busy} autoFocus={false} label={t("mfa.groupLabel")} describedBy="totp-code-help" />
        {error ? <p role="alert" className="m-0 text-sm font-medium text-bad-strong">{error}</p> : null}
        <Button type="submit" variant="tactile" size="lg" loading={busy} disabled={code.length !== 6}>{t("totp.confirm")}</Button>
      </form>
    </div>
  );
}
