import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { authMessage, PasswordField, PasswordStrength, TotpEnroll, CodeInput } from "@/features/auth";
import { AuthApi, authProblem } from "@/shared/api/endpoints/auth-api";
import { useToastStore } from "@/shared/stores/toast-store";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { securityKeys } from "../api/security";

const refresh = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([queryClient.invalidateQueries({ queryKey: securityKeys.summary }), queryClient.invalidateQueries({ queryKey: securityKeys.sessions })]);

/** Current password and a new one; the server signs every other device out. */
export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation("profile");
  const { t: ta } = useTranslation("auth");
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!current) return setErrors({ current: ta("errors.required") });
    if (next.length < 8 || next.length > 128) return setErrors({ next: ta("errors.LENGTH") });
    setBusy(true);
    setErrors({});
    try {
      await AuthApi.changePassword({ currentPassword: current, newPassword: next });
      useToastStore.getState().addToast(t("security.changed"), "success");
      setCurrent("");
      setNext("");
      onOpenChange(false);
      await refresh(queryClient);
    } catch (error) {
      const problem = authProblem(error);
      if (problem?.code === "INVALID_CREDENTIALS" || problem?.code === "UNAUTHORIZED") setErrors({ current: t("security.wrongCurrent") });
      else if (problem?.code === "WEAK_PASSWORD") setErrors({ next: authMessage(ta, error, problem) });
      else setErrors({ form: authMessage(ta, error, problem) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title={t("security.changeTitle")}>
        <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
          <PasswordField label={t("security.currentPassword")} value={current} onChange={setCurrent} autoComplete="current-password" error={errors.current} autoFocus disabled={busy} />
          <div className="grid gap-2.5">
            <PasswordField label={t("security.newPassword")} value={next} onChange={setNext} autoComplete="new-password" error={errors.next} disabled={busy} />
            <PasswordStrength password={next} />
          </div>
          {errors.form ? <p role="alert" className="m-0 text-sm font-medium text-bad-strong">{errors.form}</p> : null}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>{t("security.cancel")}</Button>
            <Button type="submit" variant="tactile" loading={busy}>{t("security.changeSubmit")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Turns TOTP on: the key, a confirming code, then the recovery codes once. Closing before the end leaves it off. */
export function EnableTotpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation("profile");
  const queryClient = useQueryClient();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t("security.totpEnableTitle")}>
        <TotpEnroll
          onDone={() => {
            useToastStore.getState().addToast(t("security.totpEnabled"), "success");
            onOpenChange(false);
            void refresh(queryClient);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Turns TOTP off with a current code. */
export function DisableTotpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation("profile");
  const { t: ta } = useTranslation("auth");
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError(undefined);
    try {
      await AuthApi.disableTotp(value);
      useToastStore.getState().addToast(t("security.totpDisabled"), "success");
      setCode("");
      onOpenChange(false);
      await refresh(queryClient);
    } catch (e) {
      setError(authMessage(ta, e));
      setCode("");
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title={t("security.totpDisableTitle")} description={t("security.totpDisableText")}>
        <form
          className="grid gap-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void submit(code);
          }}
        >
          <CodeInput key={attempt} value={code} onChange={(v) => { setCode(v); setError(undefined); }} onComplete={(v) => void submit(v)} invalid={!!error} disabled={busy} label={t("security.totpCodeLabel")} />
          {error ? <p role="alert" className="m-0 text-sm font-medium text-bad-strong">{error}</p> : null}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>{t("security.cancel")}</Button>
            <Button type="submit" variant="danger" loading={busy} disabled={code.length !== 6}>{t("security.totpDisableSubmit")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
