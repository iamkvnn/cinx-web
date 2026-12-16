import { useState, type Ref } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Laptop, LogOut, RefreshCw, ShieldCheck, ShieldOff, Smartphone, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { logout } from "@/features/auth";
import { AuthApi } from "@/shared/api/endpoints/auth-api";
import type { AuthSession } from "@/shared/api/auth-types";
import { queryClient as appQueryClient } from "@/shared/api/query-client";
import { previewProposal } from "@/shared/config/preview";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { securityKeys, useSecurity, useSessions } from "../api/security";
import { ChangePasswordDialog, DisableTotpDialog, EnableTotpDialog } from "./SecurityDialogs";
import { SectionHead, SettingRow, SettingsGroup } from "./SettingsParts";
import { localeOf } from "@/shared/i18n";

/** "5 phút trước" under a week, the date after it (docs/ux-writing.md › Patterns › Time). */
function lastUsed(iso: string, language: string, justNow: string) {
  const seconds = (Date.parse(iso) - Date.now()) / 1000;
  const locale = localeOf(language);
  const age = Math.abs(seconds);
  if (age < 60) return justNow;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (age < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (age < 86_400) return rtf.format(Math.round(seconds / 3600), "hour");
  if (age < 7 * 86_400) return rtf.format(Math.round(seconds / 86_400), "day");
  return new Date(iso).toLocaleDateString(locale);
}

function DeviceRow({ session, onSignOut, busy }: { session: AuthSession; onSignOut: () => void; busy: boolean }) {
  const { t, i18n } = useTranslation("profile");
  const Icon = session.client === "mobile" ? Smartphone : session.client === "admin" ? ShieldCheck : Laptop;
  const name = session.deviceName || t("security.unnamedDevice");
  return (
    <li className="flex items-center gap-3 px-4 py-3.5">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-md bg-soft text-fg-muted"><Icon className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold text-fg">
          <span className="truncate">{name}</span>
          {session.current ? <Badge tone="ok">{t("security.thisDevice")}</Badge> : null}
        </p>
        <p className="m-0 mt-0.5 text-sm text-fg-muted">
          {t(`security.client.${session.client}`)} · {t("security.lastUsed", { when: lastUsed(session.lastUsedAt, i18n.language, t("security.justNow")) })}
        </p>
      </div>
      {session.current ? null : (
        <Button variant="secondary" size="sm" loading={busy} onClick={onSignOut} aria-label={t("security.signOutDeviceLabel", { device: name })}>
          {t("security.signOutDevice")}
        </Button>
      )}
    </li>
  );
}

/** Bảo mật: password, two-step verification, the devices signed in, and sign-out on its own, away from the routine rows. */
export function SecuritySection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation("profile");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const security = useSecurity();
  const sessions = useSessions();
  const [dialog, setDialog] = useState<"password" | "totp-on" | "totp-off" | undefined>(() =>
    previewProposal("au-dialog-password") ? "password" : previewProposal("au-dialog-totp-on") ? "totp-on" : previewProposal("au-dialog-totp-off") ? "totp-off" : undefined);

  const revokeOne = useMutation({
    mutationFn: (id: string) => AuthApi.revokeSession(id),
    onSuccess: () => useToastStore.getState().addToast(t("security.deviceSignedOut"), "success"),
    onError: () => useToastStore.getState().addToast(t("security.actionFailed"), "error"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: securityKeys.sessions }),
  });
  const revokeOthers = useMutation({
    mutationFn: () => AuthApi.revokeOtherSessions(),
    onSuccess: () => useToastStore.getState().addToast(t("security.othersSignedOut"), "success"),
    onError: () => useToastStore.getState().addToast(t("security.actionFailed"), "error"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: securityKeys.sessions }),
  });

  async function signOutOthers() {
    const yes = await useConfirmStore.getState().confirm({ title: t("security.signOutOthersTitle"), message: t("security.signOutOthersText"), confirmText: t("security.signOutOthers"), type: "danger" });
    if (yes) revokeOthers.mutate();
  }

  const me = security.data;
  const others = (sessions.data ?? []).filter((s) => !s.current).length;

  return (
    <>
      <SectionHead title={t("security.title")} meta={t("security.sub")} headingRef={headingRef} />

      {security.isError ? (
        <StateCard tone="error" framed icon={<WifiOff aria-hidden />} title={t("security.securityError")} actions={<Button onClick={() => void security.refetch()}><RefreshCw aria-hidden />{t("security.retry")}</Button>} />
      ) : (
        <>
          <SettingsGroup title={t("v2.groups.signIn")}>
            {!me ? (
              <div aria-busy className="grid gap-3 px-5 py-4"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>
            ) : (
              <>
                <SettingRow label={t("security.password")} help={me.hasPassword ? t("security.passwordText") : t("security.passwordNone")}>
                  {me.hasPassword ? (
                    <Button variant="secondary" onClick={() => setDialog("password")}><KeyRound aria-hidden />{t("security.passwordAction")}</Button>
                  ) : (
                    <Button variant="secondary" onClick={() => void navigate("/forgot-password", { state: { email: me.email, mode: "set", returnUrl: "/user-profile?tab=security" } })}><KeyRound aria-hidden />{t("security.passwordSet")}</Button>
                  )}
                </SettingRow>
                {me.googleLinked ? (
                  <SettingRow label={t("security.google")} help={t("security.googleText", { email: me.email })}>
                    <Badge tone="ok">{t("security.googleLinked")}</Badge>
                  </SettingRow>
                ) : null}
              </>
            )}
          </SettingsGroup>

          <SettingsGroup title={t("security.groupTotp")}>
            {!me ? (
              <div aria-busy className="grid gap-3 px-5 py-4"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>
            ) : (
              <SettingRow
                label={t("security.totp")}
                help={me.totpEnabled ? (me.totpRequired ? t("security.totpRequired") : me.recoveryCodesLeft === undefined ? t("security.totpOnNoCount") : t("security.totpOn", { count: me.recoveryCodesLeft })) : t("security.totpOff")}
              >
                {me.totpEnabled ? (
                  me.totpRequired ? <Badge tone="ok"><ShieldCheck aria-hidden />{t("security.totpOnNoCount")}</Badge> : <Button variant="secondary" onClick={() => setDialog("totp-off")}><ShieldOff aria-hidden />{t("security.totpDisable")}</Button>
                ) : (
                  <Button variant="secondary" onClick={() => setDialog("totp-on")}><ShieldCheck aria-hidden />{t("security.totpEnable")}</Button>
                )}
              </SettingRow>
            )}
          </SettingsGroup>
        </>
      )}

      <section>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 px-1">
          <div className="min-w-0">
            <h3 className="m-0 text-sm font-bold text-fg">{t("security.devices")}</h3>
            <p className="m-0 mt-0.5 text-sm text-fg-muted">{t("security.devicesText")}</p>
          </div>
          {others > 0 ? <Button variant="dangerSoft" size="sm" loading={revokeOthers.isPending} onClick={() => void signOutOthers()}>{t("security.signOutOthers")}</Button> : null}
        </div>
        {sessions.isError ? (
          <StateCard tone="error" framed icon={<WifiOff aria-hidden />} title={t("security.devicesError")} text={t("security.devicesErrorText")} actions={<Button onClick={() => void sessions.refetch()}><RefreshCw aria-hidden />{t("security.retry")}</Button>} />
        ) : sessions.isPending ? (
          <div aria-busy className="grid gap-3 rounded-lg bg-surface px-4 py-4">
            {[0, 1].map((i) => <div key={i} className="flex items-center gap-3"><Skeleton className="size-8 shrink-0 rounded-md" /><div className="grid flex-1 gap-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/3" /></div></div>)}
          </div>
        ) : (
          <>
            <ul className="divide-inset-15 m-0 list-none overflow-hidden rounded-lg bg-surface p-0 [--divide-end:1rem]">
              {sessions.data.map((s) => <DeviceRow key={s.id} session={s} busy={revokeOne.isPending && revokeOne.variables === s.id} onSignOut={() => revokeOne.mutate(s.id)} />)}
            </ul>
            {others === 0 ? <p className="m-0 mt-2 px-1 text-sm text-fg-muted">{t("security.onlyThis")}</p> : null}
          </>
        )}
      </section>

      <SettingsGroup title={t("v2.groups.session")}>
        <SettingRow label={t("security.logout")} help={t("security.logoutText")}>
          <Button variant="dangerSoft" onClick={() => { appQueryClient.clear(); void logout(); }}><LogOut aria-hidden />{t("security.logout")}</Button>
        </SettingRow>
      </SettingsGroup>

      {dialog === "password" ? <ChangePasswordDialog open onOpenChange={(open) => !open && setDialog(undefined)} /> : null}
      <EnableTotpDialog open={dialog === "totp-on"} onOpenChange={(open) => !open && setDialog(undefined)} />
      {dialog === "totp-off" ? <DisableTotpDialog open onOpenChange={(open) => !open && setDialog(undefined)} /> : null}
    </>
  );
}
