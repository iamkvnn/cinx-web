import { useState, type FormEvent, type Ref } from "react";
import { KeyRound, RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Field, Input } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { useDeleteModelKey, useModelKeys, useSaveModelKey, type AssistantModelKey } from "../api/model-keys";
import { SectionHead, SettingRow, SettingsGroup } from "./SettingsParts";

/** Model và key riêng: one row per provider to add, replace or delete the learner's own API key. */
export function AssistantModelsSection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation("profile");
  const confirm = useConfirmStore((s) => s.confirm);
  const addToast = useToastStore((s) => s.addToast);
  const keys = useModelKeys();
  const remove = useDeleteModelKey();
  const [editing, setEditing] = useState<AssistantModelKey | null>(null);

  async function removeKey(key: AssistantModelKey) {
    const ok = await confirm({ title: t("assistantModels.removeTitle", { provider: key.label }), message: t("assistantModels.removeText", { provider: key.label }), confirmText: t("assistantModels.removeConfirm"), cancelText: t("assistantModels.keep"), type: "danger" });
    if (!ok) return;
    remove.mutate(key.provider, {
      onSuccess: () => addToast(t("assistantModels.removed"), "success"),
      onError: () => addToast(t("assistantModels.removeFailed"), "error"),
    });
  }

  let body;
  if (keys.isPending) body = <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-md" />)}</div>;
  else if (keys.isError) body = <StateCard framed tone="error" icon={<WifiOff aria-hidden />} title={t("assistantModels.loadFailed")} actions={<Button onClick={() => void keys.refetch()}><RefreshCw aria-hidden />{t("assistantModels.retry")}</Button>} />;
  else if (!keys.data.available) body = <StateCard framed icon={<KeyRound aria-hidden />} title={t("assistantModels.unavailableTitle")} text={t("assistantModels.unavailableText")} />;
  else body = (
    <SettingsGroup title={t("assistantModels.group")}>
      {keys.data.items.map((key) => (
        <SettingRow key={key.provider} label={key.label} help={<KeyStatus keyInfo={key} />}>
          <div className="flex flex-wrap gap-2">
            <Button variant={key.connected ? "secondary" : "primary"} size="sm" onClick={() => setEditing(key)}>{key.connected ? t("assistantModels.replace") : t("assistantModels.add")}</Button>
            {key.connected ? <Button variant="dangerSoft" size="sm" disabled={remove.isPending} onClick={() => void removeKey(key)}>{t("assistantModels.remove")}</Button> : null}
          </div>
        </SettingRow>
      ))}
    </SettingsGroup>
  );

  return (
    <>
      <SectionHead title={t("assistantModels.title")} meta={t("assistantModels.sub")} headingRef={headingRef} />
      {body}
      <KeyDialog target={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function KeyStatus({ keyInfo }: { keyInfo: AssistantModelKey }) {
  const { t } = useTranslation("profile");
  if (!keyInfo.connected) return <Badge tone="neutral">{t("assistantModels.none")}</Badge>;
  const invalid = keyInfo.status === "INVALID";
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge tone={invalid ? "warn" : "ok"}>{invalid ? t("assistantModels.invalid") : t("assistantModels.valid")}</Badge>
      {keyInfo.last4 ? <span className="text-xs font-semibold tabular-nums text-fg-subtle">····{keyInfo.last4}</span> : null}
    </span>
  );
}

/** One password-type field. The key is cleared on close and never shown again; the server's refusal is shown under the field. */
function KeyDialog({ target, onClose }: { target: AssistantModelKey | null; onClose: () => void }) {
  const { t } = useTranslation("profile");
  const addToast = useToastStore((s) => s.addToast);
  const save = useSaveModelKey();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  // the dialog keeps the last target while it fades out
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const key = target ?? shown;

  function close() {
    setValue("");
    setError(null);
    save.reset();
    onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!target || !value.trim()) return;
    setError(null);
    save.mutate({ provider: target.provider, apiKey: value.trim() }, {
      onSuccess: () => {
        addToast(t("assistantModels.saved"), "success");
        close();
      },
      onError: (e) => {
        const problem = toApiError(e);
        if (problem?.code === "MODEL_KEY_REFUSED" && problem.body.detail) setError(problem.body.detail);
        else if (problem?.code === "MODEL_PROVIDER_UNREACHABLE") setError(t("assistantModels.unreachable", { provider: target.label }));
        else setError(t("assistantModels.saveFailed"));
      },
    });
  }

  return (
    <Dialog open={target !== null} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent size="sm" title={key ? t(key.connected ? "assistantModels.replaceTitle" : "assistantModels.addTitle", { provider: key.label }) : ""}>
        <form noValidate onSubmit={submit} className="grid gap-4">
          <Field label={t("assistantModels.keyLabel")} error={error}>
            <Input type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" spellCheck={false} data-1p-ignore data-lpignore="true" autoFocus disabled={save.isPending} />
          </Field>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={close} disabled={save.isPending}>{t("assistantModels.cancel")}</Button>
            <Button type="submit" variant="tactile" loading={save.isPending} disabled={!value.trim()}>{save.isPending ? t("assistantModels.checking") : t("assistantModels.save")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
