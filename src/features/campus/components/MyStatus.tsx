import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { EyeOff, MessageCircle, Pencil } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Chip } from "@/shared/ui/Chip";
import { Field, Input } from "@/shared/ui/Field";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Switch } from "@/shared/ui/Switch";
import { cn } from "@/shared/lib/utils";
import { useMyPresence } from "../api/presence";
import { STATUS_MAX, useStatusSave } from "../lib/status";
import type { CampusHandle } from "../scene/engine";

const PRESETS = ["exam", "group", "focus", "chat"] as const;

/** The form: a line of at most 60 characters with its counter, quick picks, save and clear, and the visibility switch. */
function StatusEditor({ handle, onDone }: { handle: CampusHandle | null; onDone?: () => void }) {
  const { t } = useTranslation("campus");
  const mine = useMyPresence();
  const current = mine.data?.status ?? "";
  // untouched, the field shows the stored status, which may arrive after the form opens
  const [typed, setDraft] = useState<string | null>(null);
  const draft = typed ?? current;
  const saver = useStatusSave(handle);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    saver.status(draft);
    onDone?.();
  };
  const clean = draft.replace(/\s+/g, " ").trim();
  return (
    <div className="grid gap-3">
      <form onSubmit={submit} className="grid gap-2.5">
        <Field label={t("status.label")} counter={`${[...draft].length}/${STATUS_MAX}`} hint={t("status.hint")}>
          <Input size="sm" value={draft} maxLength={STATUS_MAX} placeholder={t("status.placeholder")} onChange={(e) => setDraft(e.target.value)} />
        </Field>
        <div role="group" aria-label={t("status.presetsLabel")} className="flex flex-wrap gap-1.5">
          {PRESETS.map((k) => {
            const text = t(`status.presets.${k}`);
            return <Chip key={k} size="sm" pressed={clean === text} onClick={() => setDraft(text)}>{text}</Chip>;
          })}
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" variant="tactile" size="sm" loading={saver.pending} disabled={clean === current}>{t("status.save")}</Button>
          {current && (
            <Button variant="ghost" size="sm" onClick={() => { setDraft(""); saver.status(""); onDone?.(); }}>{t("status.clear")}</Button>
          )}
        </div>
      </form>
      <Switch
        className="border-t border-line pt-3"
        label={t("status.hide")}
        description={t("status.hideHint")}
        checked={mine.data?.hidden ?? false}
        disabled={!mine.data}
        onCheckedChange={(on) => saver.hidden(on)}
      />
    </div>
  );
}

/** The viewer's status as a line to tap: the status (or "Đặt trạng thái…") and whether friends see it; opens the form. */
function StatusLine({ status, hidden, className }: { status: string; hidden: boolean; className?: string }) {
  const { t } = useTranslation("campus");
  return (
    <span className={cn("flex min-w-0 flex-1 items-center gap-2.5 text-left", className)}>
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-subtle text-brand"><MessageCircle aria-hidden className="size-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-xs font-medium text-fg-muted">
          {t("status.title")}
          {hidden && <><span aria-hidden>·</span><EyeOff aria-hidden className="size-3" />{t("status.hidden")}</>}
        </span>
        <span className={cn("block truncate text-sm", status ? "font-semibold text-fg" : "text-fg-muted")}>{status || t("status.set")}</span>
      </span>
      <Pencil aria-hidden className="size-3.5 shrink-0 text-fg-muted" />
    </span>
  );
}

/** The viewer's status as a button: what friends see, and the way to the form (`StatusDialog`). */
export function MyStatusLine({ onEdit, className }: { onEdit: () => void; className?: string }) {
  const mine = useMyPresence();
  return (
    <Button variant="ghost" aria-haspopup="dialog" onClick={onEdit} className={cn("h-auto w-full justify-start rounded-md p-1.5", className)}>
      <StatusLine status={mine.data?.status ?? ""} hidden={mine.data?.hidden ?? false} />
    </Button>
  );
}

/** The status form in a small dialog, from the lobby's friends card or the people popover. */
export function StatusDialog({ open, onClose, handle }: { open: boolean; onClose: () => void; handle: CampusHandle | null }) {
  const { t } = useTranslation("campus");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={t("status.title")}>
        {open && <StatusEditor handle={handle} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
