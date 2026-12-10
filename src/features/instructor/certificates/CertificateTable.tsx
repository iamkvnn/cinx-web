import { CircleCheck, CircleX, ExternalLink, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CertificateChecks, CertificateConditions, CertificateRequestResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { fullDate } from "../courses/courses-data";
import { RejectReasonPicker } from "../inbox/tools/RejectReasonPicker";
import { passes } from "../inbox/tools/certificate-rules";
import { agoLabel } from "../lib/studio-format";
import { btn, checkHit } from "../ui/classes";
import { Avatar } from "../ui/StudioBits";
import type { CertStatus } from "./certificate-data";

/** A request with what the table needs next to it: the learner, the course, the course's conditions. */
export interface CertRowView {
  id: string;
  request: CertificateRequestResponse;
  name: string;
  avatarUrl?: string;
  courseTitle: string;
  courseImage: string | null;
  checks?: CertificateChecks;
  cond?: CertificateConditions;
  eligible: boolean;
  lowercase: boolean;
}

interface CertificateTableProps {
  status: CertStatus;
  rows: CertRowView[];
  selected: Set<string>;
  onSelect: (id: string, on: boolean) => void;
  onSelectAll: (on: boolean) => void;
  /** the id whose reject panel is open */
  rejecting: string | null;
  onOpenReject: (id: string | null) => void;
  busy: Set<string>;
  rowErrors: Record<string, string>;
  onApprove: (id: string) => void;
  onReject: (id: string, reason: string) => Promise<void>;
  now: number;
}

const COLS: Record<CertStatus, string> = {
  PENDING: "grid-cols-[24px_minmax(180px,1.1fr)_minmax(220px,1.5fr)_92px_150px_210px_112px_160px]",
  APPROVED: "grid-cols-[minmax(180px,1.1fr)_minmax(220px,1.5fr)_130px_190px]",
  REJECTED: "grid-cols-[minmax(180px,1.1fr)_minmax(220px,1.5fr)_130px_minmax(240px,1.6fr)_150px]",
};
const rowBase = "grid items-center gap-[18px] px-2";

function Result({ ok, children }: { ok: boolean; children: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold", ok ? "text-fg-muted" : "text-bad-strong")} title={children}>
      {ok ? <CircleCheck aria-hidden className="size-[15px] shrink-0 text-ok" /> : <CircleX aria-hidden className="size-[15px] shrink-0 text-bad" />}
      <span className="truncate">{children}</span>
    </span>
  );
}

function Learner({ row }: { row: CertRowView }) {
  const { t } = useTranslation("studio");
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar src={row.avatarUrl} name={row.name} size={32} />
      <b className="truncate text-[13.5px] font-bold">{row.name}</b>
      {row.lowercase ? (
        <span title={t("certPage.lowercaseHint")} className="inline-flex shrink-0 items-center gap-1 rounded-md bg-warn-subtle px-1.5 py-0.5 text-xs font-bold text-warn-strong">
          <TriangleAlert aria-hidden className="size-3" />{t("cert.lowercase")}
        </span>
      ) : null}
    </span>
  );
}

function Course({ row }: { row: CertRowView }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {row.courseImage ? <img src={row.courseImage} alt="" className="h-[26px] w-11 shrink-0 rounded-md object-cover" /> : <span aria-hidden className="h-[26px] w-11 shrink-0 rounded-md bg-soft" />}
      <span className="line-clamp-2 text-[13px] font-semibold leading-snug">{row.courseTitle}</span>
    </span>
  );
}

/** Lessons, quiz and assignment of a pending row against its course's conditions; before the conditions arrive the server's verdict stands in. */
function PendingCells({ row }: { row: CertRowView }) {
  const { t } = useTranslation("studio");
  const c = row.checks;
  if (!c) return <><span /><span /><span /></>;
  const p = row.cond ? passes(c, row.cond) : undefined;
  const lessonsOk = p ? p.lessons : row.eligible || Boolean(c.failingQuiz || c.failingAssignment);
  const quizOk = p ? p.quiz : !c.failingQuiz;
  const asgOk = p ? p.assignments : !c.failingAssignment;
  return (
    <>
      {/* min-w-0 lets a grid cell shrink to its track, so a long quiz or assignment title truncates instead of spilling over */}
      <span className="flex min-w-0"><Result ok={lessonsOk}>{`${c.lessonsDone}/${c.lessonsTotal}`}</Result></span>
      <span className="flex min-w-0">{c.minQuizScore === null ? <span className="text-[12.5px] text-fg-subtle">{t("cert.noQuiz")}</span> : <Result ok={quizOk}>{quizOk ? t("cert.pass") : c.failingQuiz || t("cert.fail")}</Result>}</span>
      <span className="flex min-w-0">{c.minAssignmentScore === null ? <span className="text-[12.5px] text-fg-subtle">{t("cert.noAssignment")}</span> : <Result ok={asgOk}>{asgOk ? t("cert.pass") : c.failingAssignment || t("cert.fail")}</Result>}</span>
    </>
  );
}

export function CertificateTable({ status, rows, selected, onSelect, onSelectAll, rejecting, onOpenReject, busy, rowErrors, onApprove, onReject, now }: CertificateTableProps) {
  const { t } = useTranslation("studio");
  const pending = status === "PENDING";
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const head = "border-b border-line text-[12.5px] font-semibold text-fg-muted";

  return (
    <div className="overflow-x-auto">
      <div role="table" aria-label={t("certPage.tableLabel")} className="min-w-[1180px]">
        <div role="row" className={cn(rowBase, COLS[status], head, "h-11")}>
          {pending ? <label className={checkHit}><input type="checkbox" checked={allOn} onChange={(e) => onSelectAll(e.target.checked)} aria-label={t("cert.pickAll")} className="size-4 accent-brand" /></label> : null}
          <span role="columnheader">{t("cert.colLearner")}</span>
          <span role="columnheader">{t("certPage.cols.course")}</span>
          {pending ? (
            <>
              <span role="columnheader">{t("cert.colLessons")}</span>
              <span role="columnheader">{t("cert.colQuiz")}</span>
              <span role="columnheader">{t("cert.colAssignment")}</span>
              <span role="columnheader">{t("cert.colAt")}</span>
              <span role="columnheader" className="text-right">{t("cert.colActions")}</span>
            </>
          ) : status === "APPROVED" ? (
            <span role="columnheader">{t("certPage.cols.issuedAt")}</span>
          ) : (
            <>
              <span role="columnheader">{t("certPage.cols.rejectedAt")}</span>
              <span role="columnheader">{t("certPage.cols.reason")}</span>
              <span />
            </>
          )}
          {status === "APPROVED" ? <span /> : null}
        </div>
        {rows.map((row) => {
          const isBusy = busy.has(row.id);
          const open = rejecting === row.id;
          const c = row.checks;
          return (
            <div key={row.id}>
              <div role="row" className={cn(rowBase, COLS[status], "min-h-16 border-b border-line hover:bg-canvas/70", pending && selected.has(row.id) && "bg-brand-subtle/45")}>
                {pending ? (
                  <label className={checkHit}><input type="checkbox" checked={selected.has(row.id)} disabled={isBusy} onChange={(e) => onSelect(row.id, e.target.checked)} aria-label={t("certPage.select", { name: row.name })} className="size-4 accent-brand" /></label>
                ) : null}
                <Learner row={row} />
                <Course row={row} />
                {pending ? (
                  <>
                    <PendingCells row={row} />
                    <span className="text-[13px] tabular-nums text-fg-muted">{row.request.requestedAt ? agoLabel(row.request.requestedAt, now, t) : "—"}</span>
                    <span className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-expanded={open}
                        aria-controls={`reject-${row.id}`}
                        onClick={() => onOpenReject(open ? null : row.id)}
                        className={btn("ghost", "sm")}
                      >
                        {t("cert.reject")}
                      </button>
                      <button type="button" disabled={isBusy} aria-busy={isBusy} onClick={() => onApprove(row.id)} className={btn("primary", "sm")}>
                        {isBusy ? <LoaderCircle aria-hidden className="animate-spin" /> : null}
                        {isBusy ? t("certPage.approving") : t("cert.approve")}
                      </button>
                    </span>
                  </>
                ) : status === "APPROVED" ? (
                  <>
                    <span className="text-[13px] tabular-nums text-fg-muted">{fullDate(row.request.approvedAt) ?? "—"}</span>
                    <span>
                      {row.request.certificateUrl ? (
                        <a href={row.request.certificateUrl} target="_blank" rel="noreferrer" className={btn("ghost", "sm")}>
                          {t("certPage.viewCertificate")}<ExternalLink aria-hidden />
                        </a>
                      ) : null}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[13px] tabular-nums text-fg-muted">{fullDate(row.request.rejectedAt) ?? "—"}</span>
                    <span className="line-clamp-2 text-[13px] leading-snug" title={row.request.rejectionReason ?? undefined}>{row.request.rejectionReason}</span>
                    <span className="flex items-center gap-2">
                      <span className="inline-flex h-[22px] items-center gap-1 rounded-full bg-bad-subtle px-2 text-xs font-bold text-bad-strong"><X aria-hidden className="size-3" />{t("certPage.rejectedTag")}</span>
                      <span className="text-[12.5px] text-fg-subtle">{t("certPage.resendable")}</span>
                    </span>
                  </>
                )}
              </div>
              {rowErrors[row.id] ? (
                <p role="alert" className="m-0 flex items-center gap-1.5 border-b border-line bg-bad-subtle py-2 pl-[50px] pr-2 text-[12.5px] font-semibold text-bad-strong">
                  <TriangleAlert aria-hidden className="size-3.5 shrink-0" />{rowErrors[row.id]}
                </p>
              ) : null}
              {open ? (
                <div id={`reject-${row.id}`} className="border-b border-line bg-bad-subtle/55 py-4 pl-[50px] pr-5">
                  <RejectReasonPicker
                    name={row.name}
                    presets={[
                      c?.failingQuiz ? t("cert.reasons.quiz", { quiz: c.failingQuiz }) : t("cert.reasons.quizAny"),
                      t("cert.reasons.name"),
                      t("cert.reasons.assignment"),
                      t("cert.reasons.cheating"),
                    ]}
                    onSubmit={(reason) => onReject(row.id, reason)}
                    onCancel={() => onOpenReject(null)}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
