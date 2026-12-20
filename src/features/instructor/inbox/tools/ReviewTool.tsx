import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Flag, LoaderCircle, Pencil, RotateCcw, Send, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { ReviewApi } from "@/shared/api/endpoints/social-api";
import type { ReviewResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { studioKeys, useStudioRefresh } from "../../lib/studio-keys";
import { agoLabel } from "../../lib/studio-format";
import { btn, chip, field, label } from "../../ui/classes";
import { Avatar } from "../../ui/StudioBits";
import { useCommentTemplates, useUnrepliedReviews } from "../inbox-data";
import { TemplatePopover } from "./Templates";
import { ToolHeader } from "./ToolHeader";
import type { ToolProps } from "./tool-props";
import { useKeptState } from "./use-kept-state";

function Stars({ n, label: text }: { n: number; label: string }) {
  return (
    <span role="img" aria-label={text} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden className={cn("size-[15px]", i <= n ? "fill-star text-star" : "fill-[#e3e3ee] text-[#e3e3ee]")} />
      ))}
    </span>
  );
}

const NO_TEXTS: Record<string, string> = {};

/**
 * Đánh giá (sg-studio ?review): unreplied reviews of the course, answered in place and publicly. "Cảm ơn nhanh"
 * sends a template after a confirm; "Báo vi phạm" reports the review to moderation (POST …/report).
 */
export function ReviewTool({ group, now, onFinished }: ToolProps) {
  const { t } = useTranslation("studio");
  const queryClient = useQueryClient();
  const refresh = useStudioRefresh();
  const confirm = useConfirmStore((s) => s.confirm);
  const addToast = useToastStore((s) => s.addToast);
  const reviews = useUnrepliedReviews(group.courseId);
  const templates = useCommentTemplates("REVIEW");
  const [openId, setOpenId] = useState<string | null>(null);
  const [texts, setTexts] = useKeptState("review:texts", NO_TEXTS);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reporting, setReporting] = useState<string | null>(null);
  const [reportText, setReportText] = useState("");
  const [repliedHere, setRepliedHere] = useState(0);

  const list = (reviews.data ?? []).filter((r) => r.id);
  const open = list.find((r) => r.id === openId) ?? list.find((r) => !r.reply) ?? list[0];

  async function reply(review: ReviewResponse, content: string) {
    const id = review.id!;
    if (!content.trim()) return;
    setBusy(id);
    setErrors(({ [id]: _e, ...rest }) => rest);
    try {
      if (review.reply?.id) await ReviewApi.updateReviewReply(review.reply.id, { content: content.trim() });
      else await ReviewApi.createReviewReply(id, { content: content.trim() });
      setRepliedHere((n) => n + 1);
      setTexts(({ [id]: _sent, ...rest }) => rest);
      const left = list.filter((r) => r.id !== id);
      queryClient.setQueryData<ReviewResponse[]>(studioKeys.reviews(group.courseId), (old) => old?.filter((r) => r.id !== id));
      void refresh();
      setOpenId(left[0]?.id ?? null);
      if (!left.length) {
        const next = await reviews.refetch();
        if (next.isSuccess && !next.data.length) onFinished();
      }
    } catch (e) {
      if (toApiError(e)?.status === 409) {
        addToast(t("reviews.alreadyReplied"), "info");
        void queryClient.invalidateQueries({ queryKey: studioKeys.reviews(group.courseId) });
      } else setErrors((all) => ({ ...all, [id]: t("reviews.failed") }));
    } finally {
      setBusy(null);
    }
  }

  async function quickThanks(review: ReviewResponse) {
    const content = templates.data?.[0]?.content ?? t("reviews.thanksText");
    const ok = await confirm({ title: t("reviews.thanksConfirmTitle"), message: content, confirmText: t("reviews.send"), cancelText: t("common.cancel"), type: "info" });
    if (ok) await reply(review, content);
  }

  async function report(review: ReviewResponse) {
    if (reportText.trim().length < 5) return;
    try {
      await ReviewApi.reportReview(review.id!, { reason: reportText.trim() });
      addToast(t("reviews.reported"), "success");
      setReporting(null);
      setReportText("");
    } catch {
      addToast(t("reviews.reportFailed"), "error");
    }
  }

  const header = (
    <ToolHeader
      kind="REVIEWS"
      title={t("kindLong.REVIEWS")}
      focusKey={group.key}
      subtitle={`${group.courseTitle} · ${t("inbox.count.REVIEWS", { count: list.length })}`}
      progress={{ label: t("tool.progressReply", { done: repliedHere, total: repliedHere + list.length }), value: repliedHere / Math.max(1, repliedHere + list.length) }}
    />
  );

  if (reviews.isPending) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        {header}
        <div className="grid gap-3.5 p-[22px]">{[0, 1].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      </section>
    );
  }
  if (reviews.isError) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        {header}
        <StateCard tone="error" icon={<RotateCcw />} title={t("tool.loadError")} actions={<button type="button" onClick={() => void reviews.refetch()} className={btn("ghost")}>{t("common.retry")}</button>} />
      </section>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      {header}
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-[22px] py-[18px]">
        {list.length === 0 ? <StateCard icon={<Star />} title={t("reviews.none")} /> : null}
        {list.map((r) => {
          const id = r.id!;
          const isOpen = open?.id === id;
          const name = r.user?.name || t("reviews.learner");
          const text = texts[id] ?? r.reply?.content ?? "";
          return (
            <article
              key={id}
              className={cn(
                "grid gap-2.5 rounded-[14px] bg-surface p-4 shadow-[inset_0_0_0_1px_var(--color-line)]",
                isOpen && "shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-brand)_45%,var(--color-line))]",
              )}
            >
              <div className="flex items-center gap-2.5">
                <Avatar src={r.user?.avatarUrl} name={name} size={34} />
                <div className="min-w-0">
                  <b className="block truncate text-[13.5px] font-extrabold">{name}</b>
                  {r.createdAt ? <small className="text-xs font-medium text-fg-subtle">{agoLabel(r.createdAt, now, t)}</small> : null}
                </div>
                <span className="flex-1" />
                <Stars n={r.rating ?? 0} label={t("reviews.stars", { n: r.rating ?? 0 })} />
              </div>
              <p className="m-0 whitespace-pre-wrap text-sm font-medium leading-relaxed text-fg">{r.content}</p>
              {r.reply && !isOpen ? (
                <div className="rounded-[10px] bg-soft px-3 py-2 text-[13px] font-medium">
                  <small className={label}>{t("reviews.yourReply")}</small>
                  <p className="m-0 mt-1 whitespace-pre-wrap text-[13px] font-medium text-fg">{r.reply.content}</p>
                </div>
              ) : null}
              {isOpen ? (
                <div className="grid gap-2 border-t border-line pt-2.5">
                  <label className="grid gap-2">
                    <small className={label}>{t("reviews.replyLabel")}</small>
                    <textarea
                      value={text}
                      rows={3}
                      onChange={(e) => setTexts((all) => ({ ...all, [id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                          e.preventDefault();
                          void reply(r, text);
                        }
                      }}
                      className={cn(field, "min-h-16 resize-y")}
                    />
                  </label>
                  {errors[id] ? <p role="alert" className="m-0 text-xs font-bold text-bad">{errors[id]}</p> : null}
                  {reporting === id ? (
                    <div className="grid gap-2 rounded-[10px] bg-bad-subtle/60 p-2.5">
                      <label className="grid gap-1 text-xs font-bold text-fg-muted">
                        {t("reviews.reportReason")}
                        <input value={reportText} onChange={(e) => setReportText(e.target.value)} className={cn(field, "h-8 py-1")} />
                      </label>
                      <span className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => setReporting(null)} className={btn("ghost", "sm")}>{t("common.cancel")}</button>
                        <button type="button" onClick={() => void report(r)} disabled={reportText.trim().length < 5} className={btn("badSolid", "sm")}>{t("reviews.reportSend")}</button>
                      </span>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <TemplatePopover kind="REVIEW" current={text} onInsert={(c) => setTexts((all) => ({ ...all, [id]: text.trim() ? `${text.trimEnd()}\n${c}` : c }))} />
                    <button type="button" onClick={() => setReporting(reporting === id ? null : id)} className={chip(reporting === id, "h-[30px]")}>
                      <Flag aria-hidden />
                      {t("reviews.report")}
                    </button>
                    <span className="flex-1" />
                    <button type="button" onClick={() => setOpenId(list.find((x) => x.id !== id)?.id ?? null)} className={btn("ghost")}>{t("common.later")}</button>
                    <button type="button" onClick={() => void reply(r, text)} disabled={!text.trim() || busy === id} aria-busy={busy === id} className={btn("primary")}>
                      {busy === id ? <LoaderCircle aria-hidden className="animate-spin" /> : <Send aria-hidden />}
                      {t("reviews.send")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="flex-1" />
                  <button type="button" onClick={() => void quickThanks(r)} disabled={busy === id} className={btn("ghost")}>{t("reviews.quickThanks")}</button>
                  <button type="button" onClick={() => setOpenId(id)} className={btn("soft")}>
                    <Pencil aria-hidden />
                    {r.reply ? t("reviews.edit") : t("reviews.reply")}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
