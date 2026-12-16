import { useState, type Ref } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, RefreshCw, Trash, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { assistantKeys, useMemories, useMemoryConsent, useSetMemoryConsent } from "@/features/assistant/queries";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { serverDate } from "@/shared/lib/server-date";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import type { LearnerMemory } from "@/shared/types";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Textarea } from "@/shared/ui/Field";
import { OwlAvatar } from "@/shared/ui/learn/OwlAvatar";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { Switch } from "@/shared/ui/Switch";
import { Tooltip } from "@/shared/ui/Tooltip";
import { SectionHead, SettingRow, SettingsGroup } from "./SettingsParts";
import { localeOf } from "@/shared/i18n";

/** Trợ lý ghi nhớ: the consent switch (turning it off confirms, since it deletes), then each memory to edit or delete. */
export function AssistantMemorySection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t, i18n } = useTranslation("profile");
  const queryClient = useQueryClient();
  const confirm = useConfirmStore((s) => s.confirm);
  const addToast = useToastStore((s) => s.addToast);
  const consent = useMemoryConsent();
  const granted = consent.data?.granted ?? false;
  const memories = useMemories(granted);
  const setConsent = useSetMemoryConsent();
  const refresh = () => queryClient.invalidateQueries({ queryKey: assistantKeys.memories });
  const items = memories.data?.items ?? [];

  async function toggle(next: boolean) {
    if (!next) {
      const ok = await confirm({ title: t("memory.offTitle"), message: t("memory.offText"), confirmText: t("memory.offConfirm"), cancelText: t("memory.keep"), type: "danger" });
      if (!ok) return;
    }
    setConsent.mutate(next, { onError: () => addToast(t("memory.failed"), "error") });
  }
  async function removeAll() {
    const ok = await confirm({ title: t("memory.clearTitle"), message: t("memory.clearText"), confirmText: t("memory.clearConfirm"), cancelText: t("memory.keep"), type: "danger" });
    if (!ok) return;
    try {
      await AssistantApi.deleteAllMemories();
      await refresh();
    } catch {
      addToast(t("memory.failed"), "error");
    }
  }

  let list = null;
  if (consent.isPending) list = <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-md" />)}</div>;
  else if (consent.isError) list = <StateCard framed tone="error" icon={<WifiOff aria-hidden />} title={t("memory.loadFailed")} actions={<Button onClick={() => void consent.refetch()}><RefreshCw aria-hidden />{t("memory.retry")}</Button>} />;
  else if (granted && memories.isPending) list = <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-md" />)}</div>;
  else if (granted && memories.isError) list = <StateCard framed tone="error" icon={<WifiOff aria-hidden />} title={t("memory.loadFailed")} actions={<Button onClick={() => void memories.refetch()}><RefreshCw aria-hidden />{t("memory.retry")}</Button>} />;
  else if (granted && !items.length) list = <StateCard bare framed icon={<OwlAvatar size={64} state="thinking" />} title={t("memory.emptyTitle")} text={t("memory.emptyText")} />;
  else if (granted) list = (
    <SettingsGroup title={t("v2.groups.remembered", { n: items.length })}>
      {items.map((memory) => <MemoryRow key={memory.id} memory={memory} language={i18n.language} onChanged={refresh} />)}
    </SettingsGroup>
  );

  return (
    <>
      <SectionHead title={t("memory.title")} meta={t("memory.sub")} headingRef={headingRef}>
        {granted && items.length ? <Button variant="dangerSoft" onClick={() => void removeAll()}><Trash aria-hidden />{t("memory.clear")}</Button> : null}
      </SectionHead>
      {consent.isError ? null : <SettingsGroup title={t("v2.groups.memoryConsent")}>
        <SettingRow label={t("memory.consent")} htmlFor="profile-memory" help={consent.isSuccess ? (granted ? t("memory.consentOn") : t("memory.consentOff")) : undefined}>
          {!consent.isSuccess ? <Skeleton className="h-6 w-11 rounded-full" /> : <Switch id="profile-memory" checked={granted} disabled={setConsent.isPending} onCheckedChange={(v) => void toggle(v)} />}
        </SettingRow>
      </SettingsGroup>}
      {list}
    </>
  );
}

const KIND_TONE = { GOAL: "brand", PREFERENCE: "pop", BACKGROUND: "neutral" } as const;

function MemoryRow({ memory, language, onChanged }: { memory: LearnerMemory; language: string; onChanged: () => Promise<unknown> }) {
  const { t } = useTranslation("profile");
  const addToast = useToastStore((s) => s.addToast);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(memory.text);
  const [busy, setBusy] = useState(false);
  const when = serverDate(memory.updatedAt).toLocaleDateString(localeOf(language), { day: "2-digit", month: "2-digit", year: "numeric" });

  async function run(call: () => Promise<unknown>) {
    setBusy(true);
    try {
      await call();
      await onChanged();
      setEditing(false);
    } catch (error) {
      addToast(toApiError(error)?.code === "MEMORY_SENSITIVE" ? t("memory.sensitive") : t("memory.failed"), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-5 py-4">
      <Badge tone={KIND_TONE[memory.kind]} size="sm" className="mt-0.5">{t(`memory.kind.${memory.kind}`)}</Badge>
      {editing ? (
        <form onSubmit={(e) => { e.preventDefault(); void run(() => AssistantApi.editMemory(memory.id, { text: text.trim() })); }} className="col-span-2 flex flex-col gap-2">
          <Textarea value={text} maxLength={300} rows={2} onChange={(e) => setText(e.target.value)} aria-label={t("memory.editLabel")} autoFocus />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setText(memory.text); }}>{t("memory.cancel")}</Button>
            <Button type="submit" size="sm" loading={busy} disabled={!text.trim()}>{t("memory.saveEdit")}</Button>
          </div>
        </form>
      ) : (
        <>
          <div className="min-w-0">
            <p className="m-0 text-base leading-snug text-fg">{memory.text}</p>
            <p className="m-0 mt-1 text-xs font-semibold text-fg-subtle">{t("memory.savedOn", { date: when })}</p>
          </div>
          <div className="invisible flex gap-0.5 group-hover:visible group-focus-within:visible pointer-coarse:visible">
            <Tooltip content={t("memory.edit")}><Button variant="ghost" size="iconSm" aria-label={t("memory.edit")} onClick={() => setEditing(true)}><Pencil aria-hidden /></Button></Tooltip>
            <Tooltip content={t("memory.delete")}><Button variant="ghost" size="iconSm" aria-label={t("memory.delete")} disabled={busy} onClick={() => void run(() => AssistantApi.deleteMemory(memory.id))} className="hover:bg-bad-subtle hover:text-bad-strong"><Trash aria-hidden /></Button></Tooltip>
          </div>
        </>
      )}
    </div>
  );
}
