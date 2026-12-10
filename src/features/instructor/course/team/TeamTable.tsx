import { useState } from "react";
import { ArrowRightLeft, Crown, Ellipsis, Mail, UserRoundX, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CollaboratorResponse, CourseRole } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Select, SelectItem } from "@/shared/ui/Field";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { dayMonth } from "../../lib/studio-format";
import { Avatar } from "../../ui/StudioBits";
import { monthFullYear } from "../../courses/courses-data";
import { serverDate } from "@/shared/lib/server-date";

export const TEAM_COLS = "grid grid-cols-[minmax(0,1.4fr)_180px_150px_140px_32px] items-center gap-[18px] px-2";

type InvitableRole = Exclude<CourseRole, "OWNER">;

interface TeamTableProps {
  /** ACTIVE and PENDING members, the owner first */
  members: CollaboratorResponse[];
  /** OWNER: role select, ⋯ */
  canManage: boolean;
  meId: string | undefined;
  onRole: (member: CollaboratorResponse, role: InvitableRole) => Promise<void>;
  onRemove: (member: CollaboratorResponse) => void;
  onTransfer: (member: CollaboratorResponse) => void;
  onRevoke: (member: CollaboratorResponse) => void;
}

const item = "h-[34px] gap-2.5 rounded-[7px] px-2.5 py-0 font-learn text-[13px] font-semibold text-fg focus:bg-soft focus:text-fg [&_svg]:size-[15px] [&_svg]:text-fg-muted";

/** The course team (kz-course ?team): people, their role, whether they accepted, since when. */
export function TeamTable({ members, canManage, meId, onRole, onRemove, onTransfer, onRevoke }: TeamTableProps) {
  const { t } = useTranslation("studio");

  return (
    <div className="overflow-x-auto">
      <div role="table" aria-label={t("course.team.title")} className="md:min-w-[720px]">
        <div role="row" className={cn(TEAM_COLS, "h-[42px] border-b border-line text-[12.5px] font-semibold text-fg-muted max-md:hidden")}>
          <span role="columnheader">{t("course.team.col.person")}</span>
          <span role="columnheader">{t("course.team.col.role")}</span>
          <span role="columnheader">{t("course.team.col.status")}</span>
          <span role="columnheader">{t("course.team.col.joined")}</span>
          <span role="columnheader" />
        </div>
        {members.map((m) => {
          const owner = m.role === "OWNER";
          const pending = m.status === "PENDING";
          const me = m.instructorId === meId;
          const name = m.name || "—";
          return (
            <div key={m.instructorId} role="row" className={cn(TEAM_COLS, "group min-h-14 border-b border-line text-[13px] font-normal hover:bg-canvas/70 max-md:grid-cols-[minmax(0,1fr)_32px] max-md:gap-x-3 max-md:gap-y-1 max-md:py-3")}>
              <span role="cell" className="flex min-w-0 items-center gap-2.5 max-md:col-start-1 max-md:row-start-1">
                {pending && !m.avatarUrl ? (
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-soft text-fg-subtle [&_svg]:size-4"><Mail /></span>
                ) : (
                  <Avatar src={m.avatarUrl} name={name} size={32} />
                )}
                <b className="min-w-0 truncate text-[13.5px] font-medium">
                  {name}
                  {me ? <span className="font-normal text-fg-subtle"> {t("course.team.you")}</span> : null}
                </b>
              </span>
              <span role="cell" className="max-md:col-start-1 max-md:pl-[42px]">
                {owner ? (
                  <span className="inline-flex items-center gap-[7px] font-medium [&_svg]:size-3.5 [&_svg]:text-fg-subtle"><Crown aria-hidden />{t("course.team.owner")}</span>
                ) : canManage && !pending ? (
                  <RoleSelect name={name} value={m.role as InvitableRole} onChange={(role) => onRole(m, role)} />
                ) : (
                  t(`courses.role.${m.role}`)
                )}
              </span>
              <span role="cell" className={cn("max-md:col-start-1 max-md:pl-[42px]", pending && "text-warn-strong")}>{pending ? t("course.team.pending") : t("course.team.active")}</span>
              <span role="cell" className="text-fg-subtle tabular-nums max-md:col-start-1 max-md:pl-[42px]">
                {pending
                  ? m.invitedAt ? t("course.team.invited", { date: dayMonth(serverDate(m.invitedAt)) }) : "—"
                  : monthFullYear(m.acceptedAt ?? m.invitedAt) ? t("course.team.since", { date: monthFullYear(m.acceptedAt ?? m.invitedAt) }) : "—"}
              </span>
              <span role="cell" className="max-md:col-start-2 max-md:row-start-1">
                {canManage && !owner && !me ? (
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger
                      aria-label={t("course.team.actions")}
                      className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 data-[state=open]:bg-soft [&_svg]:size-[17px]"
                    >
                      <Ellipsis aria-hidden />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[230px] rounded-[10px] border-line p-1.5 font-learn">
                      {pending ? (
                        <DropdownMenuItem className={cn(item, "text-bad focus:text-bad [&_svg]:text-bad")} onSelect={() => onRevoke(m)}><X aria-hidden />{t("course.team.revoke")}</DropdownMenuItem>
                      ) : (
                        <>
                          <DropdownMenuItem className={item} onSelect={() => onTransfer(m)}><ArrowRightLeft aria-hidden />{t("course.team.transfer")}</DropdownMenuItem>
                          <DropdownMenuSeparator className="mx-0.5 my-1.5 h-px bg-line" />
                          <DropdownMenuItem className={cn(item, "text-bad focus:text-bad [&_svg]:text-bad")} onSelect={() => onRemove(m)}><UserRoundX aria-hidden />{t("course.team.remove")}</DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Quản lý / Biên tập in place; shows the new role at once and goes back to the old one if the change fails. */
function RoleSelect({ name, value, onChange }: { name: string; value: InvitableRole; onChange: (role: InvitableRole) => Promise<void> }) {
  const { t } = useTranslation("studio");
  const [shown, setShown] = useState<InvitableRole | null>(null);
  const [busy, setBusy] = useState(false);

  async function change(role: InvitableRole) {
    if (role === value) return;
    setShown(role);
    setBusy(true);
    try {
      await onChange(role);
    } catch {
      // the caller toasts; the select shows the server's role again
    } finally {
      setShown(null);
      setBusy(false);
    }
  }

  return (
    <Select
      size="sm"
      value={shown ?? value}
      disabled={busy}
      onValueChange={(v) => void change(v as InvitableRole)}
      aria-label={t("course.team.roleOf", { name })}
      className="h-[30px] w-auto rounded-lg text-xs font-medium shadow-none ring-1 ring-inset ring-line focus:ring-brand disabled:opacity-60"
    >
      <SelectItem value="MANAGER">{t("courses.role.MANAGER")}</SelectItem>
      <SelectItem value="EDITOR">{t("courses.role.EDITOR")}</SelectItem>
    </Select>
  );
}
