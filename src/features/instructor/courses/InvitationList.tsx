import { useState } from "react";
import { BookOpen, LoaderCircle, MailOpen, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CourseCollaboratorApi } from "@/shared/api/endpoints/instructor-courses-api";
import { serverDate } from "@/shared/lib/server-date";
import type { CourseInvitation } from "@/shared/types";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { dayMonth } from "../lib/studio-format";
import { btn } from "../ui/classes";
import { Avatar } from "../ui/StudioBits";
import { useCoursesRefresh, useInvitations } from "./courses-data";

const ROW = "grid grid-cols-[120px_minmax(0,1fr)_200px_auto] items-center gap-[18px] border-b border-line px-2 py-3.5 max-md:grid-cols-[80px_minmax(0,1fr)]";

/** The Lời mời tab (ky-courses ?inv): one row per pending invitation, declined or accepted in place. */
export function InvitationList() {
  const { t } = useTranslation("studio");
  const invitations = useInvitations();
  const refresh = useCoursesRefresh();
  const addToast = useToastStore((s) => s.addToast);
  const [busy, setBusy] = useState<string | null>(null);

  async function answer(invite: CourseInvitation, accept: boolean) {
    if (busy) return;
    setBusy(invite.courseId);
    try {
      if (accept) await CourseCollaboratorApi.accept(invite.courseId);
      else await CourseCollaboratorApi.decline(invite.courseId);
      if (accept) addToast(t("courses.invitations.accepted"), "success");
      await refresh();
    } catch {
      addToast(t("courses.actions.failed"), "error");
      void refresh();
    } finally {
      setBusy(null);
    }
  }

  let body;
  if (invitations.isPending) {
    body = [0, 1].map((i) => (
      <div key={i} className={ROW}>
        <Skeleton className="h-[68px] w-[120px] max-md:h-[45px] max-md:w-20" />
        <span className="grid gap-2"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-2.5 w-1/3" /></span>
        <Skeleton className="h-3 w-24 max-md:hidden" />
        <Skeleton className="h-8 w-40 max-md:hidden" />
      </div>
    ));
  } else if (invitations.isError) {
    body = (
      <p role="alert" className="m-0 flex flex-wrap items-center gap-2.5 px-2 py-8 text-[13.5px] font-semibold text-fg-muted">
        {t("courses.invitations.error")}
        <button type="button" onClick={() => void invitations.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
      </p>
    );
  } else if (!invitations.data.length) {
    body = (
      <div className="grid justify-items-center gap-2.5 px-6 py-20 text-center">
        <MailOpen aria-hidden className="size-10 text-line-strong" strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("courses.invitations.empty")}</b>
        <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("courses.invitations.lead")}</p>
      </div>
    );
  } else {
    body = invitations.data.map((invite) => {
      const name = invite.invitedBy.name || t("nav.role");
      const working = busy === invite.courseId;
      return (
        <div key={invite.courseId} className={ROW}>
          {invite.thumbnailUrl ? (
            <img src={invite.thumbnailUrl} alt="" className="h-[68px] w-[120px] rounded-lg object-cover max-md:h-[45px] max-md:w-20" />
          ) : (
            <span aria-hidden className="grid h-[68px] w-[120px] place-items-center rounded-lg bg-soft text-fg-subtle max-md:h-[45px] max-md:w-20 [&_svg]:size-6"><BookOpen /></span>
          )}
          <span className="min-w-0">
            <b className="block truncate text-sm font-semibold">{invite.courseTitle}</b>
            <span className="mt-1.5 flex items-center gap-2 text-[13px] font-normal text-fg-muted">
              <Avatar src={invite.invitedBy.avatarUrl} name={name} size={20} />
              {t("courses.invitations.from", { name, when: dayMonth(serverDate(invite.invitedAt)) })}
            </span>
          </span>
          <span className="text-[13px] font-medium text-fg-muted max-md:col-start-2">
            {t(`courses.role.${invite.role}`)}
            <small className="mt-0.5 block text-xs font-normal text-fg-subtle">{t(`courses.invitations.roleHint.${invite.role}`)}</small>
          </span>
          <span className="flex min-w-0 flex-wrap gap-2 max-md:col-start-2">
            <button type="button" onClick={() => void answer(invite, false)} disabled={Boolean(busy)} className={btn("ghost")}>{t("courses.invitations.decline")}</button>
            <button type="button" onClick={() => void answer(invite, true)} disabled={Boolean(busy)} aria-busy={working} className={btn("primary")}>
              {working ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
              {t("courses.invitations.accept")}
            </button>
          </span>
        </div>
      );
    });
  }

  return (
    <section aria-label={t("courses.tabs.invitations")}>
      {invitations.data?.length ? (
        <p className="m-0 flex min-h-12 items-center border-b border-line text-[13.5px] font-normal text-fg-subtle">{t("courses.invitations.lead")}</p>
      ) : null}
      {body}
    </section>
  );
}
