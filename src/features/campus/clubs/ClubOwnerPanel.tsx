import { useId, useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Archive, CircleAlert, Copy, Globe, KeyRound, Lock, Presentation, RefreshCw, Trophy, Users } from "lucide-react";
import type { CampusClub, ClubPrivacy, ClubTemplate, MyClubs } from "@/shared/types/campus-club";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Field, Input } from "@/shared/ui/Field";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { cn } from "@/shared/lib/utils";
import { useArchiveClub, useClubCode, useMyClubs, useUpdateClub } from "../api/clubs";
import { BanList, RoomRoster } from "../components/RoomRoster";
import type { BansView } from "../lib/people";
import { ClubSign, TemplatePicker } from "./club-bits";
import { LINE_MAX, TITLE_MAX, useClubErrorText } from "./club-lib";

export type ClubOwnerTab = "info" | "privacy" | "members";

type OwnerPanelProps = {
  open: boolean;
  onClose: () => void;
  club: CampusClub;
  /** The room's roster (`useRoster`) with the owner's moves on each person and the viewer's own report. */
  people: ComponentProps<typeof RoomRoster>;
  /** The club's bans (`useBans`). */
  bans: BansView;
  /** How many people besides the owner are in the room, for the tab's count. */
  here: number;
  /** After the owner archived the club (the panel closes itself). */
  onArchived?: () => void;
  defaultTab?: ClubOwnerTab;
};

/**
 * The club owner's controls in one dialog, like the zone HostPanel: details and archive, privacy and the invite code,
 * and members (everyone in the room, kick, ban, unban through the room); posts are moderated on the board itself. The
 * plan's limits sit on one line above the tabs.
 */
export function ClubOwnerPanel({ open, onClose, club: given, people, bans, here, onArchived, defaultTab = "info" }: OwnerPanelProps) {
  const { t } = useTranslation("campusClub");
  const mine = useMyClubs(open);
  const club = mine.data?.clubs.find((c) => c.id === given.id) ?? given;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={t("owner.title")} description={club.title}>
        <PlanLine mine={mine.data} pending={mine.isPending} />
        <Tabs defaultValue={defaultTab} className="mt-3">
          <TabsList look="line" className="overflow-x-auto">
            <TabsTrigger value="info">{t("owner.tabInfo")}</TabsTrigger>
            <TabsTrigger value="privacy">{t("owner.tabPrivacy")}{club.privacy === "private" && <Lock aria-hidden className="size-3.5" />}</TabsTrigger>
            <TabsTrigger value="members">{t("owner.tabMembers")}{here ? <Badge size="sm">{here}</Badge> : null}</TabsTrigger>
          </TabsList>
          <TabsContent value="info" className="pt-4"><InfoTab club={club} onArchived={() => { onArchived?.(); onClose(); }} /></TabsContent>
          <TabsContent value="privacy" className="pt-4"><PrivacyTab club={club} allowed={mine.data?.plan.private ?? false} /></TabsContent>
          <TabsContent value="members" className="pt-4"><MembersTab people={people} bans={bans} /></TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

/** Capacity, today's quizzes and the lecture, each one icon-led line. */
function PlanLine({ mine, pending }: { mine?: MyClubs; pending: boolean }) {
  const { t } = useTranslation("campusClub");
  if (pending) return <Skeleton className="h-5 w-72 max-w-full rounded-sm" />;
  if (!mine) return null;
  const { plan, usage } = mine;
  const quizOut = plan.quizPerDay !== null && usage.quizToday >= plan.quizPerDay;
  return (
    <ul className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-1.5 p-0 text-sm text-fg-muted">
      <li className="inline-flex items-center gap-1.5"><Users aria-hidden className="size-4 text-brand" />{t("owner.capacity", { count: plan.capacity })}</li>
      <li className={cn("inline-flex items-center gap-1.5 tabular-nums", quizOut && "font-semibold text-warn-strong")}>
        <Trophy aria-hidden className={cn("size-4", quizOut ? "text-warn" : "text-brand")} />
        {plan.quizPerDay === null ? t("owner.quizUnlimited", { used: usage.quizToday }) : t("owner.quizToday", { used: usage.quizToday, max: plan.quizPerDay })}
      </li>
      {plan.lecture ? (
        <li className="inline-flex items-center gap-1.5"><Presentation aria-hidden className="size-4 text-brand" />{t("owner.lectureOn")}</li>
      ) : (
        <li className="inline-flex items-center gap-1.5">
          <Lock aria-hidden className="size-4 text-on-pop" />{t("owner.lectureLocked")}
          <Button asChild variant="link" size="sm" className="text-sm"><Link to="/plans">{t("upgrade")}</Link></Button>
        </li>
      )}
    </ul>
  );
}

function InfoTab({ club, onArchived }: { club: CampusClub; onArchived: () => void }) {
  const { t } = useTranslation("campusClub");
  const id = useId();
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const update = useUpdateClub(club.id);
  const archive = useArchiveClub(club.id);
  const errorText = useClubErrorText();
  const [title, setTitle] = useState(club.title);
  const [subtitle, setSubtitle] = useState(club.subtitle);
  const [template, setTemplate] = useState<ClubTemplate>(club.template);
  const changes = {
    ...(title.trim() !== club.title ? { title: title.trim() } : {}),
    ...(subtitle.trim() !== club.subtitle ? { subtitle: subtitle.trim() } : {}),
    ...(template !== club.template ? { template } : {}),
  };
  const dirty = Object.keys(changes).length > 0;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty || !title.trim()) return;
    update.mutate(changes, { onSuccess: () => addToast(t("owner.saved"), "success") });
  };
  const drop = async () => {
    const yes = await confirm({ title: t("owner.archiveConfirm", { name: club.title }), message: t("owner.archiveConfirmText"), confirmText: t("owner.archive"), type: "danger" });
    if (!yes) return;
    archive.mutate(undefined, { onSuccess: () => { addToast(t("owner.archived", { name: club.title }), "success"); onArchived(); }, onError: (e) => addToast(errorText(e), "error") });
  };

  return (
    <div className="grid gap-5">
      <form onSubmit={save} className="grid gap-4" noValidate>
        <div className="flex items-start gap-3">
          <ClubSign template={template} title={title || club.title} locked={club.privacy === "private"} className="mt-7 max-sm:hidden" />
          <div className="grid min-w-0 flex-1 gap-4">
            <Field label={t("create.name")} counter={`${title.length}/${TITLE_MAX}`} required>
              <Input value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label={t("create.line")} counter={`${subtitle.length}/${LINE_MAX}`}>
              <Input value={subtitle} maxLength={LINE_MAX} onChange={(e) => setSubtitle(e.target.value)} />
            </Field>
          </div>
        </div>
        <div className="grid gap-1.5">
          <span className="text-sm font-semibold text-fg">{t("create.template")}</span>
          <TemplatePicker name={`${id}-template`} value={template} onChange={setTemplate} />
        </div>
        {update.isError && <p role="alert" className="m-0 flex items-start gap-2 text-sm font-medium text-bad-strong"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{errorText(update.error)}</p>}
        <Button type="submit" variant="tactile" className="justify-self-end" disabled={!dirty || !title.trim()} loading={update.isPending}>{t("owner.save")}</Button>
      </form>
      <section aria-labelledby={`${id}-archive`} className="flex flex-wrap items-center gap-3 rounded-lg bg-soft/70 p-3">
        <div className="grid min-w-0 flex-1 basis-64 gap-0.5">
          <h3 id={`${id}-archive`} className="m-0 text-sm font-bold">{t("owner.archiveTitle")}</h3>
          <p className="m-0 text-xs text-fg-muted">{t("owner.archiveText")}</p>
        </div>
        <Button size="sm" variant="dangerSoft" loading={archive.isPending} onClick={() => void drop()}><Archive aria-hidden />{t("owner.archive")}</Button>
      </section>
    </div>
  );
}

function PrivacyTab({ club, allowed }: { club: CampusClub; allowed: boolean }) {
  const { t } = useTranslation("campusClub");
  const id = useId();
  const addToast = useToastStore((s) => s.addToast);
  const update = useUpdateClub(club.id);
  const errorText = useClubErrorText();
  const choose = (privacy: ClubPrivacy) => {
    if (privacy === club.privacy) return;
    update.mutate({ privacy }, { onSuccess: () => addToast(t("owner.privacySaved", { mode: t(privacy === "private" ? "owner.privacyPrivate" : "owner.privacyPublic").toLowerCase() }), "success") });
  };
  const options = [
    { value: "public" as const, Icon: Globe, label: t("owner.privacyPublic"), hint: t("owner.privacyPublicHint"), disabled: false },
    { value: "private" as const, Icon: Lock, label: t("owner.privacyPrivate"), hint: t("owner.privacyPrivateHint"), disabled: !allowed && club.privacy !== "private" },
  ];
  return (
    <div className="grid gap-4">
      <div role="radiogroup" aria-label={t("owner.tabPrivacy")} className="grid grid-cols-2 gap-2 max-sm:grid-cols-1">
        {options.map(({ value, Icon, label, hint, disabled }) => (
          <label key={value} className="flex cursor-pointer items-start gap-3 rounded-lg bg-surface p-3 shadow-xs ring-2 ring-line has-checked:ring-brand has-focus-visible:ring-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-60">
            <input type="radio" name={`${id}-privacy`} className="sr-only" checked={club.privacy === value} disabled={disabled || update.isPending} onChange={() => choose(value)} />
            <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-md", value === "private" ? "bg-ink text-white" : "bg-brand-subtle text-brand")}><Icon className="size-4" /></span>
            <span className="grid min-w-0 gap-0.5"><b className="text-sm">{label}</b><span className="text-xs text-fg-muted">{hint}</span></span>
          </label>
        ))}
      </div>
      {!allowed && club.privacy === "public" && (
        <p className="m-0 flex items-center gap-3 rounded-md bg-pop-subtle px-3 py-2">
          <Lock aria-hidden className="size-4 shrink-0 text-on-pop" />
          <span className="min-w-0 flex-1 text-sm font-semibold text-on-pop">{t("owner.privacyLocked")}</span>
          <Button asChild size="sm" className="bg-ink text-white hover:bg-ink/90"><Link to="/plans">{t("upgrade")}</Link></Button>
        </p>
      )}
      {update.isError && <p role="alert" className="m-0 flex items-start gap-2 text-sm font-medium text-bad-strong"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{errorText(update.error)}</p>}
      {club.privacy === "private" && <InviteCode clubId={club.id} />}
    </div>
  );
}

function InviteCode({ clubId }: { clubId: string }) {
  const { t } = useTranslation("campusClub");
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const errorText = useClubErrorText();
  const { code, rotate } = useClubCode(clubId);
  const make = async () => {
    if (code && !(await confirm({ title: t("owner.rotateConfirm"), message: t("owner.rotateConfirmText"), confirmText: t("owner.rotate"), type: "warning" }))) return;
    rotate.mutate(undefined, { onSuccess: () => addToast(t("owner.rotated"), "success"), onError: (e) => addToast(errorText(e), "error") });
  };
  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      addToast(t("owner.copied"), "success");
    } catch {
      addToast(t("errors.generic"), "error");
    }
  };
  return (
    <section className="campus-chunk-ink grid gap-3 p-4" aria-label={t("owner.code")}>
      <div className="flex items-center gap-2 text-sm font-bold"><KeyRound aria-hidden className="size-4 text-pop" />{t("owner.code")}</div>
      {code ? (
        <>
          <output aria-live="polite" className="select-all font-mono text-3xl font-extrabold tracking-widest">{code}</output>
          <p className="m-0 text-xs text-white/75">{t("owner.codeHint")}</p>
        </>
      ) : (
        <p className="m-0 text-sm text-white/80">{t("owner.codeNone")}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {code && <Button size="sm" className="bg-pop text-on-pop hover:bg-pop/90" onClick={() => void copy()}><Copy aria-hidden />{t("owner.copy")}</Button>}
        <Button size="sm" variant="secondary" loading={rotate.isPending} onClick={() => void make()}><RefreshCw aria-hidden />{code ? t("owner.rotate") : t("owner.codeMake")}</Button>
      </div>
    </section>
  );
}

/** Everyone in the room (the roster, kick and ban) and the club's bans (unban). */
function MembersTab({ people, bans }: { people: ComponentProps<typeof RoomRoster>; bans: BansView }) {
  return (
    <div className="grid gap-5">
      <RoomRoster {...people} />
      <BanList bans={bans} />
    </div>
  );
}
