import { ArrowRight, FileText } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { cn } from "@/shared/lib/utils";
import { UserApi } from "@/shared/api/endpoints/user-api";
import { openSignedLink } from "@/shared/lib/open-signed-link";
import { useToastStore } from "@/shared/stores/toast-store";
import { Button } from "@/shared/ui/Button";
import type { UserDto } from "@/shared/types";
import type { ApplicationStage, Draft } from "../lib/application";
import { formatDate } from "../lib/date";
import { ApplicationForm } from "./ApplicationForm";

export interface StageProps {
  stage: ApplicationStage | "guest";
  profile?: UserDto;
  draft: Draft;
  onChange: (draft: Draft) => void;
  onSubmit: () => void;
  onSignIn: () => void;
  /** The application is being uploaded and sent. */
  sending?: boolean;
  /** The last send failed; the form keeps what was typed. */
  failed?: boolean;
}

const DOT = { brand: "bg-brand", ok: "bg-ok-strong", warn: "bg-warn-strong" } as const;

/** A status line: a coloured dot, what is true now, and when. */
function Status({ tone, title, meta }: { tone: keyof typeof DOT; title: string; meta?: string }) {
  return (
    <div className="grid gap-1">
      <p className="m-0 flex items-center gap-2 text-lg font-extrabold">
        <span aria-hidden className={cn("size-2.5 rounded-full", DOT[tone], tone === "brand" && "animate-pulse motion-reduce:animate-none")} />
        {title}
      </p>
      {meta ? <p className="m-0 pl-4.5 text-sm text-fg-muted">{meta}</p> : null}
    </div>
  );
}

/** "Xem CV": the CV is private, so a 10-minute link is fetched on click. */
export function ViewCvButton() {
  const { t } = useTranslation("teach");
  const [opening, setOpening] = useState(false);
  async function open() {
    setOpening(true);
    const opened = await openSignedLink(async () => (await UserApi.ownCvLink()).data?.url);
    setOpening(false);
    if (!opened) useToastStore.getState().addToast(t("summary.cvFailed"), "error");
  }
  return <Button variant="ghost" size="sm" loading={opening} onClick={() => void open()}>{t("summary.viewCv")}</Button>;
}

/** The application as sent: the CV and the introduction, so the person sees what is being reviewed. */
function Sent({ profile, draft }: { profile?: UserDto; draft: Draft }) {
  const { t } = useTranslation("teach");
  const bio = draft.bio || profile?.bio;
  const rows: [string, ReactNode][] = [
    [t("summary.cv"), (
      <span className="flex items-center gap-2">
        <FileText className="size-4 text-fg-subtle" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{t("summary.cvSent")}</span>
        {profile?.hasCv ? <ViewCvButton /> : null}
      </span>
    )],
    [t("summary.bio"), <span className="line-clamp-3">{bio || "—"}</span>],
  ];
  return (
    <dl className="m-0 divide-inset-4 rounded-lg bg-soft">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 px-4 py-3 sm:grid-cols-[7rem_1fr] sm:gap-4">
          <dt className="text-sm text-fg-subtle">{label}</dt>
          <dd className="m-0 min-w-0 text-sm text-fg">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What the person can do now: sign in, apply, wait, fix and resend, or go to the Studio. */
export function StagePanel({ stage, profile, draft, onChange, onSubmit, onSignIn, sending, failed }: StageProps) {
  const { t, i18n } = useTranslation("teach");

  if (stage === "guest") {
    return (
      <div className="grid gap-4">
        <Status tone="brand" title={t("guest.title")} />
        <p className="m-0 text-sm text-fg-muted">{t("guest.text")}</p>
        <Button variant="tactile" className="justify-self-start" onClick={onSignIn}>{t("guest.action")}<ArrowRight aria-hidden /></Button>
      </div>
    );
  }
  if (stage === "pending" || stage === "approved") {
    const pending = stage === "pending";
    const date = formatDate(profile?.instructorApplicationSubmittedAt, i18n.language);
    return (
      <div className="grid gap-5">
        <Status tone={pending ? "brand" : "ok"} title={t(`${stage}.title`)} meta={date ? t("summary.sentOn", { date }) : undefined} />
        <Sent profile={profile} draft={draft} />
        <p className="m-0 text-sm text-fg-muted">{t(`${stage}.text`)}</p>
        {pending ? (
          <Button asChild variant="secondary" className="justify-self-start"><Link to="/courses">{t("pending.action")}</Link></Button>
        ) : (
          <Button variant="tactile" className="justify-self-start" onClick={onSignIn}>{t("approved.action")}<ArrowRight aria-hidden /></Button>
        )}
      </div>
    );
  }

  const reason = stage === "rejected" ? profile?.instructorApplicationRejectionReason : stage === "terminated" ? profile?.partnershipTerminationReasonDetail : undefined;
  return (
    <div className="grid gap-6">
      {stage === "rejected" || stage === "terminated" ? (
        <div role="status" className="grid gap-2 border-l-4 border-warn-strong pl-4">
          <Status tone="warn" title={t(`${stage}.title`)} />
          {reason ? <p className="m-0 pl-4.5 text-sm text-fg"><span className="font-semibold">{t("summary.reason")}</span> {reason}</p> : null}
          <p className="m-0 pl-4.5 text-sm text-fg-muted">{t(`${stage}.next`)}</p>
        </div>
      ) : null}
      <ApplicationForm draft={draft} onChange={onChange} onSubmit={onSubmit} again={stage === "rejected" || stage === "terminated"} hasCv={Boolean(profile?.hasCv)} sending={sending} failed={failed} />
    </div>
  );
}
