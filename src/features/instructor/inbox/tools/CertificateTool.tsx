import { selectedVisibleIds } from "../../certificates/pending-page";
import { Fragment, useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Award, Check, CircleCheck, ListChecks, LoaderCircle, RotateCcw, TriangleAlert, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CertificateApi } from "@/shared/api/endpoints/learning-api";
import type { CertificateConditionsImpact, CertificateConditionsRequest, CertificateRequestResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { studioKeys, useStudioRefresh } from "../../lib/studio-keys";
import { agoLabel, score } from "../../lib/studio-format";
import { btn, checkHit } from "../../ui/classes";
import { Avatar, Kbd } from "../../ui/StudioBits";
import { useCertificateConditions, useLearnerNames, usePendingCertificates } from "../inbox-data";
import { CertificateConditionsDialog } from "./CertificateConditionsDialog";
import { looksLowercase, passes } from "./certificate-rules";
import { RejectReasonPicker } from "./RejectReasonPicker";
import { ToolHeader } from "./ToolHeader";
import type { ToolProps } from "./tool-props";
import { useHotkey } from "@/shared/ui/use-hotkey";

type Segment = "all" | "eligible" | "review";

const DEFAULTS: CertificateConditionsRequest = { minCompletionPercent: 100, minQuizScore: 5, minAssignmentScore: 5, minLabScore: 5, autoApprove: false };
const box = "size-4 rounded border-[1.5px] border-line-strong text-brand focus:ring-brand/30";

/**
 * Chứng chỉ (sg-studio ?cert): the pending requests checked against the course's conditions. Eligible rows are
 * pre-selected for one "Duyệt n đã chọn" (or A) via approve-batch with per-row results; a reject needs a reason.
 */
export function CertificateTool({ group, now, onFinished }: ToolProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const queryClient = useQueryClient();
  const refresh = useStudioRefresh();
  const addToast = useToastStore((s) => s.addToast);
  const courseId = group.courseId;
  const requests = usePendingCertificates(courseId);
  const conditions = useCertificateConditions(courseId);
  const list = (requests.data ?? []).filter((r) => r.id && r.status === "PENDING");
  const names = useLearnerNames(courseId, list.map((r) => r.userId ?? ""));
  const [segment, setSegment] = useState<Segment>("all");
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<{ ok: number; n: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  const cond: CertificateConditionsRequest = conditions.data ?? DEFAULTS;
  const eligible = list.filter((r) => r.checks?.eligible);
  const review = list.filter((r) => !r.checks?.eligible);
  const shown = segment === "eligible" ? eligible : segment === "review" ? review : list;
  const selected = picked ?? new Set(eligible.map((r) => r.id!));
  const selectedIds = selectedVisibleIds(shown, selected);
  const nameOf = (r: CertificateRequestResponse) => names.data?.get(r.userId ?? "")?.name || t("reviews.learner");

  const drop = async (ids: Set<string>) => {
    queryClient.setQueryData<CertificateRequestResponse[]>(studioKeys.certRequests(courseId), (old) => old?.filter((r) => !ids.has(r.id!)));
    setPicked((prev) => (prev ? new Set([...prev].filter((id) => !ids.has(id))) : prev));
    void refresh();
    void queryClient.invalidateQueries({ queryKey: ["studio", "certificates"] });
    if (list.every((r) => ids.has(r.id!))) {
      const next = await requests.refetch();
      if (next.isSuccess && !next.data.length) onFinished();
    }
  };

  async function approve(ids: string[]) {
    if (!ids.length || busy) return;
    setBusy(true);
    setResults({});
    try {
      if (ids.length === 1) {
        await CertificateApi.approveCertificate(ids[0]);
        setSummary(null);
        await drop(new Set(ids));
      } else {
        const res = (await CertificateApi.approveBatch(ids)).data?.results ?? [];
        const ok = new Set(res.filter((r) => r.ok).map((r) => r.requestId));
        setResults(Object.fromEntries(res.filter((r) => !r.ok).map((r) => [r.requestId, r.error || t("cert.approveFailed")])));
        setSummary({ ok: ok.size, n: ids.length });
        if (ok.size) await drop(ok);
      }
    } catch {
      setResults(Object.fromEntries(ids.map((id) => [id, t("cert.approveFailed")])));
      setSummary({ ok: 0, n: ids.length });
    } finally {
      setBusy(false);
    }
  }

  async function reject(id: string, reason: string) {
    await CertificateApi.rejectCertificate(id, reason);
    setRejecting(null);
    await drop(new Set([id]));
  }

  async function saveConditions(v: CertificateConditionsRequest) {
    const res = (await CertificateApi.saveConditions(courseId, v)).data;
    if (res) queryClient.setQueryData(studioKeys.certConditions(courseId), res.conditions);
    setEditing(false);
    setPicked(null);
    if (res?.autoApproved) addToast(t("cond.autoApproved", { n: res.autoApproved }), "success");
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: studioKeys.certRequests(courseId) }),
      queryClient.invalidateQueries({ queryKey: ["studio", "certificates"] }),
    ]);
    void refresh();
  }

  const previewConditions = useCallback(async (v: CertificateConditionsRequest): Promise<CertificateConditionsImpact> => {
    const result = (await CertificateApi.previewConditions(courseId, v)).data;
    if (!result) throw new Error("Certificate condition preview was empty");
    return result;
  }, [courseId]);

  // A approves the selection when focus is not in a field and no dialog is open
  useHotkey("a", () => void approve(selectedIds), true, {
    inside: "[role=dialog], [role=alertdialog], [aria-modal=true], [role=menu], [role=listbox]",
    open: "[role=dialog], [role=alertdialog]",
  });

  const segmentBar = (
    <div role="radiogroup" aria-label={t("cert.filter")} className="flex rounded-[10px] bg-soft p-[3px]">
      {(
        [
          ["all", t("cert.all", { n: list.length })],
          ["eligible", t("cert.eligible", { n: eligible.length })],
          ["review", t("cert.review", { n: review.length })],
        ] as const
      ).map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={segment === key}
          onClick={() => { setSegment(key); setPicked(null); }}
          className={cn("h-[30px] rounded-lg px-3 text-[12.5px] font-bold", segment === key ? "bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-fg-muted")}
        >
          {text}
        </button>
      ))}
    </div>
  );

  const header = (
    <ToolHeader
      kind="CERTIFICATES"
      title={t("kindLong.CERTIFICATES")}
      focusKey={group.key}
      subtitle={`${group.courseTitle} · ${t("inbox.count.CERTIFICATES_short", { count: list.length })}`}
      aside={requests.data ? segmentBar : undefined}
    />
  );

  if (requests.isPending) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        {header}
        <div className="grid gap-2 p-[22px]">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[52px] rounded-lg" />)}</div>
      </section>
    );
  }
  if (requests.isError) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        {header}
        <StateCard tone="error" icon={<RotateCcw />} title={t("tool.loadError")} actions={<button type="button" onClick={() => void requests.refetch()} className={btn("ghost")}>{t("common.retry")}</button>} />
      </section>
    );
  }

  const check = (ok: boolean, text: string) => (
    <span className={cn("inline-flex items-center gap-[5px] whitespace-nowrap text-[12.5px] font-bold [&_svg]:size-3.5", ok ? "text-ok-strong" : "font-extrabold text-warn-strong")}>
      {ok ? <CircleCheck aria-hidden /> : <TriangleAlert aria-hidden />}
      <span className="sr-only">{ok ? t("cert.pass") : t("cert.fail")}: </span>
      {text}
    </span>
  );

  const allShownPicked = shown.length > 0 && shown.every((r) => selected.has(r.id!));

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {header}
      <div className="mx-[22px] mb-2.5 mt-4 flex flex-wrap items-center gap-2 text-[12.5px] font-bold text-fg-muted [&>svg]:size-4 [&>svg]:text-ok">
        <ListChecks aria-hidden />
        <b className="mr-1 text-ink">{t("cert.conditions")}</b>
        {[
          t("cert.condCompletion", { p: cond.minCompletionPercent }),
          t("cert.condQuiz", { s: score(cond.minQuizScore, lang) }),
          t("cert.condAssignment", { s: score(cond.minAssignmentScore, lang) }),
          t("cert.condLab", { s: score(cond.minLabScore, lang) }),
          cond.autoApprove ? t("cert.condAutoOn") : t("cert.condAutoOff"),
        ].map((c) => (
          <span key={c} className="h-[26px] rounded-[7px] bg-surface px-[9px] leading-[26px] shadow-[inset_0_0_0_1px_var(--color-line)]">{c}</span>
        ))}
        <button type="button" onClick={() => setEditing(true)} disabled={!conditions.data} className="ml-1.5 inline-flex min-h-6 items-center font-bold text-brand hover:underline disabled:text-fg-subtle">{t("cert.editConditions")}</button>
      </div>

      {list.length === 0 ? (
        <StateCard icon={<Award />} title={t("cert.none")} />
      ) : (
        <div className="mx-[22px] mb-4 overflow-x-auto rounded-[14px] bg-surface shadow-[inset_0_0_0_1px_var(--color-line)]">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="h-[38px] bg-[#fbfbfd] text-[11px] font-bold uppercase tracking-[.03em] text-fg-subtle [&>th]:px-3 [&>th]:font-bold">
                <th className="w-11 !pl-4">
                  <label className={checkHit}>
                    <input
                      type="checkbox"
                      checked={allShownPicked}
                      onChange={() => {
                        const next = new Set(selected);
                        shown.forEach((r) => (allShownPicked ? next.delete(r.id!) : next.add(r.id!)));
                        setPicked(next);
                      }}
                      aria-label={t("cert.pickAll")}
                      className={box}
                    />
                  </label>
                </th>
                <th>{t("cert.colLearner")}</th>
                <th>{t("cert.colName")}</th>
                <th>{t("cert.colLessons")}</th>
                <th>{t("cert.colQuiz")}</th>
                <th>{t("cert.colAssignment")}</th>
                <th>{t("cert.colAt")}</th>
                <th><span className="sr-only">{t("cert.colActions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const id = r.id!;
                const name = nameOf(r);
                const checks = r.checks;
                const p = checks ? passes(checks, cond) : null;
                const flagged = !r.checks?.eligible;
                const failure = results[id];
                return (
                  <Fragment key={id}>
                    <tr className={cn("h-[60px] border-t border-line text-[13px] font-bold [&>td]:px-3", (flagged || failure) && "bg-[color-mix(in_srgb,var(--color-warn)_6%,var(--color-surface))]")}>
                      <td className="!pl-4">
                        <label className={checkHit}>
                          <input
                            type="checkbox"
                            checked={selected.has(id)}
                            onChange={() => {
                              const next = new Set(selected);
                              if (next.has(id)) next.delete(id);
                              else next.add(id);
                              setPicked(next);
                            }}
                            aria-label={name}
                            className={box}
                          />
                        </label>
                      </td>
                      <td>
                        <span className="flex min-w-0 max-w-[240px] items-center gap-2.5">
                          <Avatar src={names.data?.get(r.userId ?? "")?.avatarUrl} name={name} size={30} />
                          <span className="min-w-0 truncate">{name}</span>
                        </span>
                        {failure ? <small role="alert" className="mt-0.5 block text-[11.5px] font-bold text-bad-strong">{failure}</small> : null}
                      </td>
                      <td className="font-medium">
                        {looksLowercase(name) ? <span className="mr-1.5">{check(false, t("cert.lowercase"))}</span> : null}
                        {name}
                      </td>
                      <td>{checks && p ? check(p.lessons, `${checks.lessonsDone}/${checks.lessonsTotal}`) : <span className="text-fg-subtle">—</span>}</td>
                      <td>
                        {checks && p ? (
                          checks.minQuizScore === null ? (
                            <span className="text-fg-subtle">{t("cert.noQuiz")}</span>
                          ) : (
                            check(p.quiz, p.quiz || !checks.failingQuiz ? score(checks.minQuizScore, lang) : `${checks.failingQuiz}: ${score(checks.minQuizScore, lang)}`)
                          )
                        ) : <span className="text-fg-subtle">—</span>}
                      </td>
                      <td>
                        {checks && p ? (
                          checks.minAssignmentScore === null ? (
                            <span className="text-fg-subtle">{t("cert.noAssignment")}</span>
                          ) : (
                            check(p.assignments, p.assignments || !checks.failingAssignment ? score(checks.minAssignmentScore, lang) : `${checks.failingAssignment}: ${score(checks.minAssignmentScore, lang)}`)
                          )
                        ) : <span className="text-fg-subtle">—</span>}
                      </td>
                      <td className="whitespace-nowrap font-medium text-fg-subtle">{r.requestedAt ? agoLabel(r.requestedAt, now, t) : "—"}</td>
                      <td className="!pr-4">
                        <span className="flex justify-end gap-1.5">
                          <button type="button" onClick={() => setRejecting(rejecting === id ? null : id)} aria-expanded={rejecting === id} className={btn("bad", "sm")}>
                            <X aria-hidden />
                            {t("cert.reject")}
                          </button>
                          <button type="button" onClick={() => void approve([id])} disabled={busy} className={btn(r.checks?.eligible ? "ok" : "ghost", "sm")}>
                            <Check aria-hidden />
                            {t("cert.approve")}
                          </button>
                        </span>
                      </td>
                    </tr>
                    {rejecting === id ? (
                      <tr className="border-t border-dashed border-line bg-[color-mix(in_srgb,var(--color-warn)_6%,var(--color-surface))]">
                        <td colSpan={8} className="py-3.5 pl-14 pr-4">
                          <RejectReasonPicker
                            name={name}
                            presets={[
                              checks?.failingQuiz ? t("cert.reasons.quiz", { quiz: checks.failingQuiz }) : t("cert.reasons.quizAny"),
                              t("cert.reasons.name"),
                              t("cert.reasons.assignment"),
                              t("cert.reasons.cheating"),
                            ]}
                            onSubmit={(reason) => reject(id, reason)}
                            onCancel={() => setRejecting(null)}
                          />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {list.length ? (
        <div className="sticky bottom-0 z-[1] mt-auto flex flex-wrap items-center gap-2.5 bg-surface px-[22px] py-3 shadow-[0_-1px_0_var(--color-line)]">
          <span aria-live="polite" className="inline-flex min-w-0 items-center gap-1.5 text-xs max-sm:basis-full font-medium text-fg-subtle [&>svg]:size-[13px]">
            <CircleCheck aria-hidden className="text-ok" />
            {summary
              ? t("cert.batchResult", { ok: summary.ok, n: summary.n, f: summary.n - summary.ok })
              : t("cert.preselected", { n: eligible.length, m: review.length })}
          </span>
          <span className="flex-1" />
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-fg-subtle max-sm:hidden"><Kbd>A</Kbd>{t("cert.approveKey")}</span>
          <button type="button" onClick={() => void approve(selectedIds)} disabled={!selectedIds.length || busy} aria-busy={busy} className={btn("ok")}>
            {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : <Check aria-hidden />}
            {t("cert.approveSelected", { n: selectedIds.length })}
          </button>
        </div>
      ) : null}

      {editing && conditions.data ? (
        <CertificateConditionsDialog
          courseId={courseId}
          courseTitle={group.courseTitle}
          value={conditions.data}
          onPreview={previewConditions}
          onSave={saveConditions}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </section>
  );
}
