import { useState } from "react";
import { CloudOff, Crown, PenLine, RefreshCw, Shield, UserRoundPlus, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/features/profile/api/queries";
import { toApiError } from "@/shared/api/errors";
import { CourseCollaboratorApi } from "@/shared/api/endpoints/instructor-courses-api";
import type { CollaboratorResponse, CourseRole } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { integer } from "../../lib/studio-format";
import { btn } from "../../ui/classes";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { useCourseTeam, useCoursesRefresh } from "../../courses/courses-data";
import { useCourse } from "../course-context";
import { InviteDialog } from "./InviteDialog";
import { TEAM_COLS, TeamTable } from "./TeamTable";

const ROLE_CARDS: { role: CourseRole; icon: LucideIcon }[] = [
  { role: "OWNER", icon: Crown },
  { role: "MANAGER", icon: Shield },
  { role: "EDITOR", icon: PenLine },
];

type Asking = { kind: "remove" | "revoke" | "transfer"; member: CollaboratorResponse };

/**
 * Đội ngũ of one course (kz-course ?team): the owner invites by exact email, changes roles in place, removes members,
 * cancels invitations and hands the course over. A MANAGER reads the same table without the controls.
 */
export function CourseTeamPage() {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const course = useCourse();
  const team = useCourseTeam(course.id);
  const { data: me } = useCurrentUser();
  const refresh = useCoursesRefresh();
  const addToast = useToastStore((s) => s.addToast);
  const [inviting, setInviting] = useState(false);
  const [asking, setAsking] = useState<Asking | null>(null);
  const canManage = course.myRole === "OWNER";

  const rank = (m: CollaboratorResponse) => (m.role === "OWNER" ? 0 : m.status === "ACTIVE" ? 1 : 2);
  const members = (team.data ?? []).filter((m) => m.status === "ACTIVE" || m.status === "PENDING").sort((a, b) => rank(a) - rank(b));
  const people = members.filter((m) => m.status === "ACTIVE").length;
  const invites = members.length - people;

  function fail(error: unknown) {
    const e = toApiError(error);
    addToast(e?.status === 403 ? t("courses.actions.forbidden") : t("courses.actions.failed"), "error");
  }

  async function changeRole(member: CollaboratorResponse, role: Exclude<CourseRole, "OWNER">) {
    try {
      await CourseCollaboratorApi.updateRole(course.id, member.instructorId, role);
      addToast(t("course.team.roleChanged", { name: member.name || "—" }), "success");
      await refresh(course.id);
    } catch (error) {
      fail(error);
      throw error;
    }
  }

  async function confirm() {
    if (!asking) return;
    const { kind, member } = asking;
    const name = member.name || "—";
    try {
      if (kind === "transfer") {
        await CourseCollaboratorApi.transferOwnership(course.id, member.instructorId);
        addToast(t("course.transfer.done"), "success");
      } else {
        await CourseCollaboratorApi.revoke(course.id, member.instructorId);
        addToast(t(kind === "remove" ? "course.team.removed" : "course.team.revoked", { name }), "success");
      }
    } catch (error) {
      fail(error);
      throw error;
    } finally {
      // a transfer changes your role: the course row is read again and the owner-only controls hide
      void refresh(course.id);
    }
  }

  let body;
  if (team.isPending) {
    body = [0, 1, 2].map((i) => (
      <div key={i} className={cn(TEAM_COLS, "min-h-14 border-b border-line")}>
        <span className="flex items-center gap-2.5"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-3.5 w-2/5" /></span>
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-16" />
        <span />
      </div>
    ));
  } else if (team.isError) {
    body = (
      <div role="alert" className="grid justify-items-center gap-2.5 px-6 py-16 text-center">
        <CloudOff aria-hidden className="size-10 text-line-strong" strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("course.team.error")}</b>
        <button type="button" onClick={() => void team.refetch()} className={btn("ghost", "md", "mt-1.5")}><RefreshCw aria-hidden />{t("common.retry")}</button>
      </div>
    );
  } else {
    body = (
      <TeamTable
        members={members}
        canManage={canManage}
        meId={me?.userId}
        onRole={changeRole}
        onRemove={(member) => setAsking({ kind: "remove", member })}
        onRevoke={(member) => setAsking({ kind: "revoke", member })}
        onTransfer={(member) => setAsking({ kind: "transfer", member })}
      />
    );
  }

  const askName = asking?.member.name || "—";

  return (
    <div className="px-7 pb-10 pt-[18px] max-md:px-4">
      <div className="mb-[18px] flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[22px] font-bold leading-tight">{t("course.team.title")}</h1>
        {team.data ? <span className="text-[13px] font-normal text-fg-muted">{t("course.team.sub", { n: integer(people, lang), m: integer(invites, lang) })}</span> : null}
        <span className="flex-1" />
        {canManage ? (
          <button type="button" onClick={() => setInviting(true)} className={btn("primary")}><UserRoundPlus aria-hidden />{t("course.team.invite")}</button>
        ) : null}
      </div>
      {body}
      <div className="mt-[22px] grid grid-cols-3 gap-4 max-md:grid-cols-1">
        {ROLE_CARDS.map(({ role, icon: Icon }) => (
          <div key={role} className="rounded-xl px-4 py-3.5 text-[12.5px] font-normal leading-relaxed text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)]">
            <b className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-fg [&_svg]:size-3.5"><Icon aria-hidden />{t(`courses.role.${role}`)}</b>
            {t(`course.team.roles.${role}`)}
          </div>
        ))}
      </div>
      {inviting ? <InviteDialog courseId={course.id} onClose={() => setInviting(false)} onInvited={() => refresh(course.id)} /> : null}
      {asking?.kind === "transfer" ? (
        <ConfirmDialog title={t("course.transfer.title", { name: askName })} confirmLabel={t("course.transfer.confirm")} onConfirm={confirm} onClose={() => setAsking(null)}>
          <ul className="m-0 grid gap-1 pl-[18px]">
            <li>{t("course.transfer.roles", { name: askName })}</li>
            <li>{t("course.transfer.revenue", { name: askName })}</li>
            <li>{t("course.transfer.back")}</li>
          </ul>
        </ConfirmDialog>
      ) : asking ? (
        <ConfirmDialog
          title={t(asking.kind === "remove" ? "course.team.removeConfirm" : "course.team.revokeConfirm", { name: askName })}
          confirmLabel={t(asking.kind === "remove" ? "course.team.remove" : "course.team.revoke")}
          tone="badSolid"
          onConfirm={confirm}
          onClose={() => setAsking(null)}
        />
      ) : null}
    </div>
  );
}
