import { Link } from "react-router";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSuggestion, useSuggestionOutcome } from "@/features/assistant";
import type { QnaDraftPayload, Suggestion } from "@/shared/types";
import { btn } from "../../ui/classes";

// a plan without lượt says so with the way up; any other skip stays silent, the composer works as before
const UPSELL = new Set(["QUOTA", "NOT_IN_PLAN", "DAILY_SHARE"]);

interface BackgroundDraftProps {
  questionId: string;
  /** puts the draft into the answer box; the composer reports ACCEPTED or EDITED when it is sent */
  onUse: (suggestion: Suggestion<QnaDraftPayload>) => void;
}

/** The answer CozX drafted when the learner asked, above the composer of a single question. */
export function BackgroundDraft({ questionId, onUse }: BackgroundDraftProps) {
  const { t } = useTranslation("studio");
  const query = useSuggestion<QnaDraftPayload>("QNA_DRAFT", questionId);
  const outcome = useSuggestionOutcome("QNA_DRAFT", questionId);
  const suggestion = query.data;
  if (!suggestion || suggestion.outcome) return null;

  if (suggestion.status === "PENDING") {
    return (
      <p className="flex items-center gap-1.5 text-xs font-medium text-fg-subtle">
        <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
        {t("questions.bgDraft.pending")}
      </p>
    );
  }
  if (suggestion.status === "SKIPPED" && UPSELL.has(suggestion.skipReason ?? "")) {
    return (
      <p className="text-xs font-medium text-fg-subtle">
        {t(`questions.bgDraft.skipped.${suggestion.skipReason}`)}{" "}
        <Link to="/plans?tab=creator" className="font-bold text-brand underline-offset-2 hover:underline">{t("questions.bgDraft.upgrade")}</Link>
      </p>
    );
  }
  if (suggestion.status !== "READY" || !suggestion.payload) return null;
  const draft = suggestion.payload;
  if (!draft.answer.trim()) {
    return draft.note ? <p className="text-xs font-medium text-fg-subtle">{t("questions.bgDraft.uncovered", { note: draft.note })}</p> : null;
  }

  return (
    <section aria-label={t("questions.bgDraft.label")} className="grid gap-2 rounded-lg bg-ai-subtle p-2.5">
      <b className="flex items-center gap-1.5 text-xs font-extrabold text-ai">
        <Sparkles aria-hidden className="size-3.5" />
        {t("questions.bgDraft.label")}
      </b>
      <p className="line-clamp-3 whitespace-pre-line text-sm text-fg">{draft.answer}</p>
      {draft.citations.length ? (
        <small className="text-xs text-fg-subtle">{draft.citations.map((c) => c.label).join(" · ")}</small>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={btn("soft", "sm")} onClick={() => onUse(suggestion)}>{t("questions.bgDraft.use")}</button>
        <button type="button" className={btn("plain", "sm")} disabled={outcome.isPending}
                onClick={() => outcome.mutate({ id: suggestion.id, outcome: "DISMISSED" })}>
          {t("questions.bgDraft.dismiss")}
        </button>
      </div>
    </section>
  );
}
