import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { CircleAlert, Lock, Plus } from "lucide-react";
import type { CampusClub, ClubTemplate } from "@/shared/types/campus-club";
import { useToastStore } from "@/shared/stores/toast-store";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Field, Input } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { Switch } from "@/shared/ui/Switch";
import { cn } from "@/shared/lib/utils";
import { useCreateClub, useMyClubs } from "../api/clubs";
import { TemplatePicker } from "./club-bits";
import { LINE_MAX, TITLE_MAX, useClubErrorText } from "./club-lib";

/**
 * A new learner club: a name, a one-line intro, a room template and, on plans that allow it, privacy.
 * The meter shows how many of the plan's clubs are used; the server has the last word (`club-limit`).
 */
export function ClubCreateDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (club: CampusClub) => void }) {
  const { t } = useTranslation("campusClub");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={t("create.title")} description={t("create.description")}>
        {open && <CreateForm onClose={onClose} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  );
}

function CreateForm({ onClose, onCreated }: { onClose: () => void; onCreated?: (club: CampusClub) => void }) {
  const { t } = useTranslation("campusClub");
  const id = useId();
  const addToast = useToastStore((s) => s.addToast);
  const mine = useMyClubs();
  const create = useCreateClub();
  const errorText = useClubErrorText();
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [template, setTemplate] = useState<ClubTemplate>("study");
  const [priv, setPriv] = useState(false);

  const plan = mine.data?.plan;
  const used = mine.data?.clubs.length ?? 0;
  const full = plan ? used >= plan.create : false;
  const canPrivate = plan?.private ?? false;
  const ready = title.trim().length > 0 && !full && !create.isPending;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    create.mutate(
      { title: title.trim(), subtitle: subtitle.trim(), template, privacy: priv && canPrivate ? "private" : "public" },
      {
        onSuccess: (club) => {
          addToast(t("create.done", { name: club.title }), "success");
          onCreated?.(club);
          onClose();
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field label={t("create.name")} counter={`${title.length}/${TITLE_MAX}`} required>
        <Input value={title} maxLength={TITLE_MAX} placeholder={t("create.namePlaceholder")} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </Field>
      <Field label={t("create.line")} counter={`${subtitle.length}/${LINE_MAX}`}>
        <Input value={subtitle} maxLength={LINE_MAX} placeholder={t("create.linePlaceholder")} onChange={(e) => setSubtitle(e.target.value)} />
      </Field>
      <div className="grid gap-1.5">
        <span id={`${id}-tpl`} className="text-sm font-semibold text-fg">{t("create.template")}</span>
        <TemplatePicker name={`${id}-template`} value={template} onChange={setTemplate} />
      </div>
      <div className={cn("grid gap-2 rounded-lg bg-soft/70 p-3", !canPrivate && "opacity-90")}>
        <Switch label={t("create.private")} description={canPrivate ? t("create.privateHint") : undefined} checked={priv && canPrivate} disabled={!canPrivate} onCheckedChange={setPriv} />
        {plan && !canPrivate && (
          <p className="m-0 flex items-center gap-2 text-xs text-fg-muted">
            <Lock aria-hidden className="size-3.5 shrink-0 text-on-pop" />
            <span className="min-w-0 flex-1">{t("create.privateLocked")}</span>
            <Button asChild variant="link" size="sm" className="text-xs"><Link to="/plans">{t("upgrade")}</Link></Button>
          </p>
        )}
      </div>

      {full && plan && (
        <p role="status" className="m-0 flex items-start gap-2 rounded-md bg-warn-subtle px-3 py-2 text-sm text-warn-strong">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 flex-1">{t("create.full", { max: plan.create })}</span>
          <Button asChild size="sm" variant="secondary"><Link to="/plans">{t("upgrade")}</Link></Button>
        </p>
      )}
      {create.isError && (
        <p role="alert" className="m-0 flex items-start gap-2 rounded-md bg-bad-subtle px-3 py-2 text-sm font-medium text-bad-strong">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{errorText(create.error)}
        </p>
      )}
      {mine.isError && (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-x-1 text-sm text-bad-strong">
          {t("create.loadError")}
          <Button variant="link" size="sm" className="text-bad-strong" onClick={() => mine.refetch()}>{t("directory.retry")}</Button>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {mine.isPending ? <Skeleton className="h-4 w-24 rounded-sm" /> : plan ? (
          <span className={cn("text-xs tabular-nums", full ? "font-semibold text-warn-strong" : "text-fg-muted")}>{t("meter", { used, max: plan.create })}</span>
        ) : null}
        <Button variant="ghost" className="ml-auto" onClick={onClose}>{t("create.cancel")}</Button>
        <Button type="submit" variant="tactile" disabled={!ready} loading={create.isPending}><Plus aria-hidden />{t("create.submit")}</Button>
      </div>
    </form>
  );
}
