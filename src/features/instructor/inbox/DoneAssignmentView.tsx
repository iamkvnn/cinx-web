import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ClipboardCheck, CloudOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { score } from "../lib/studio-format";
import { useNow } from "../lib/use-now";
import { btn } from "../ui/classes";
import { Avatar } from "../ui/StudioBits";
import { useGrading } from "./inbox-data";
import { SubmissionViewer } from "./tools/SubmissionViewer";

/** Read-only history for the assignment lesson recorded by a handled grading activity. */
export function DoneAssignmentView({ lessonId }: { lessonId: string }) {
  const { t, i18n } = useTranslation("studio");
  const now = useNow();
  const grading = useGrading(lessonId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const submissions = (grading.data?.submissions ?? []).filter((submission) => submission.score !== null);
  const selected = submissions.find((submission) => submission.id === selectedId) ?? submissions[0];

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-thin">
      <div className="border-b border-line px-6 py-4 max-sm:px-4">
        <Link to="/instructor/inbox/done" className="mb-2 inline-flex items-center gap-1.5 text-sm font-bold text-fg-muted hover:text-fg">
          <ArrowLeft aria-hidden className="size-4" />{t("done.title")}
        </Link>
        <h1 className="m-0 text-lg font-extrabold">{t("done.assignmentTitle", { title: grading.data?.title ?? "" })}</h1>
        {grading.data ? <p className="m-0 mt-1 text-xs font-semibold text-fg-subtle">{t("done.assignmentCount", { count: submissions.length })}</p> : null}
      </div>

      {grading.isPending ? (
        <div className="grid gap-3 p-6" aria-busy="true">
          <div className="h-10 animate-pulse rounded-xl bg-soft" />
          <div className="h-52 animate-pulse rounded-xl bg-soft" />
        </div>
      ) : grading.isError || !grading.data ? (
        <div role="alert" className="m-6 grid justify-items-center gap-2.5 rounded-xl bg-soft p-8 text-center">
          <CloudOff aria-hidden className="size-8 text-fg-subtle" />
          <b className="text-sm">{t("done.assignmentError")}</b>
          <button type="button" onClick={() => void grading.refetch()} className={btn("ghost", "sm")}>{t("common.retry")}</button>
        </div>
      ) : !submissions.length ? (
        <div className="m-6 grid justify-items-center gap-2 rounded-xl bg-soft p-8 text-center">
          <ClipboardCheck aria-hidden className="size-8 text-fg-subtle" />
          <b className="text-sm">{t("done.assignmentEmpty")}</b>
        </div>
      ) : (
        <>
          <div role="group" aria-label={t("done.assignmentLearners")} className="flex gap-2 overflow-x-auto scrollbar-thin border-b border-line bg-surface px-6 py-2.5 max-sm:px-4">
            {submissions.map((submission) => {
              const current = submission.id === selected?.id;
              return (
                <button
                  key={submission.id}
                  type="button"
                  aria-pressed={current}
                  onClick={() => setSelectedId(submission.id)}
                  className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-2.5 text-xs font-bold ${current ? "bg-ink text-white" : "bg-soft text-fg-muted hover:text-fg"}`}
                >
                  <Avatar src={submission.learnerAvatarUrl} name={submission.learnerName} size={25} />
                  {submission.learnerName}
                  <b>{score(submission.score!, i18n.language)}</b>
                </button>
              );
            })}
          </div>
          {selected ? (
            <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
              <div className="mx-6 mt-4 rounded-xl bg-ok-subtle p-3.5 max-sm:mx-4">
                <div className="flex items-baseline justify-between gap-3">
                  <b className="text-sm font-extrabold text-ok-strong">{t("done.assignmentScore", { score: score(selected.score!, i18n.language) })}</b>
                  {selected.gradedAt ? <small className="text-xs font-semibold text-fg-subtle">{new Date(selected.gradedAt).toLocaleString(i18n.language)}</small> : null}
                </div>
                {selected.feedback ? <p className="m-0 mt-2 whitespace-pre-wrap text-sm leading-relaxed text-fg">{selected.feedback}</p> : <p className="m-0 mt-2 text-sm text-fg-muted">{t("done.assignmentNoFeedback")}</p>}
              </div>
              <SubmissionViewer key={selected.id} submission={selected} comments={selected.comments} readOnly now={now} />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
