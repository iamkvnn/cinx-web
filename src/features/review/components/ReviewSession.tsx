import { useRef } from "react";
import { Link } from "react-router";
import { ArrowRight, CornerDownLeft, GraduationCap, RotateCcw, X } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { ReviewItem } from "@/shared/types/review";
import { Button } from "@/shared/ui/Button";
import { Kbd } from "@/shared/ui/Kbd";
import { RollingNumber } from "@/shared/ui/RollingNumber";
import { useCollapsingTitle } from "@/shared/ui/use-collapsing-title";
import { Tooltip } from "@/shared/ui/Tooltip";
import { INTERVALS, byReturnDay, dayName } from "../lib/schedule";
import { BoxPips, VerdictLine } from "./ReviewParts";
import { ReviewQuestion, WhyNote } from "./ReviewQuestion";
import { useReviewKeys, useReviewSession, type ReviewOutcome } from "../lib/use-review-session";
import "../review.css";

/**
 * /review's visit as a deck ("Xấp thẻ", ui-spec in claude-dev/2026-11-01-ui-v2-review). One card at a time on a quiet stage, the cards still to come as edges
 * behind it; checking turns the same card into its answer, and the next card rises from the deck.
 */
export function ReviewSession({ items, dueTotal }: { items: ReviewItem[]; dueTotal: number }) {
  const session = useReviewSession(items);
  useReviewKeys(session);
  if (session.done) return <Summary outcomes={session.outcomes} dueTotal={dueTotal} />;
  return <Deck session={session} items={items} />;
}

function Deck({ session, items }: { session: ReturnType<typeof useReviewSession>; items: ReviewItem[] }) {
  const { t } = useTranslation("review");
  const { item, question, answer, setAnswer, result, check, index, outcomes } = session;
  const heading = useRef<HTMLHeadingElement>(null);
  useCollapsingTitle(heading, t("title"));
  const left = items.length - index - 1;
  const last = index + 1 >= items.length;

  return (
    <div className="rv-stage -mx-8 px-8 pb-24 pt-6 max-sm:-mx-4 max-sm:px-4 sm:pb-16 sm:pt-10 2xl:pt-16">
      <div className="mx-auto grid max-w-3xl grid-cols-1 gap-5 xl:max-w-4xl 2xl:max-w-5xl">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <h1 ref={heading} className="m-0 text-lg font-bold text-fg">{t("title")}</h1>
            <p className="m-0 text-sm tabular-nums text-fg-muted">{t("progress", { n: index + 1, total: items.length })}</p>
          </div>
          <ol aria-label={t("progressLabel")} className="col-span-2 row-start-2 m-0 flex list-none gap-1 p-0 sm:col-span-1 sm:row-start-1 sm:col-start-2 sm:justify-end">
            {items.map((it, k) => {
              const done = outcomes[k]?.answer;
              return <li key={it.reviewItemId} aria-current={k === index ? "step" : undefined} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-base sm:max-w-8", done ? (done.correct ? "bg-ok" : "bg-bad") : k === index ? "bg-brand" : "bg-line")} />;
            })}
          </ol>
          <Tooltip content={t("v2.summary.back")}>
            <Button asChild variant="ghost" size="iconSm" aria-label={t("v2.summary.back")}><Link to="/my-learning"><X aria-hidden /></Link></Button>
          </Tooltip>
        </header>

        <div className="relative">
          {left > 0 ? <span aria-hidden className="rv-edge rv-edge-1" /> : null}
          {left > 1 ? <span aria-hidden className="rv-edge rv-edge-2" /> : null}
          <article key={item.reviewItemId} className="rv-card relative grid grid-cols-1 gap-5 rounded-xl bg-surface p-5 shadow-lg sm:p-8 2xl:gap-6 2xl:p-10">
            <div className="flex items-center gap-3 text-sm">
              <span className="min-w-0 flex-1 truncate text-fg-muted">
                <b className="font-semibold text-fg">{item.courseTitle}</b>{item.lessonTitle ? <> · {item.lessonTitle}</> : null}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-fg-muted">
                <BoxPips box={result && !result.graduated ? result.box : item.box} />{result?.graduated ? t("v2.graduated") : t("v2.box", { n: result ? result.box : item.box })}
              </span>
            </div>
            <h2 className="m-0 text-xl font-bold leading-snug text-fg sm:text-2xl 2xl:text-3xl">{item.questionText}</h2>
            <ReviewQuestion question={question} value={answer} onChange={setAnswer} result={result} keys />
            {result ? <WhyNote text={result.explanation} /> : null}

            <div data-pinned-bar="" className="flex items-center gap-3 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-(--bottom-offset) max-sm:z-sticky max-sm:bg-surface/95 max-sm:px-4 max-sm:py-3 max-sm:shadow-md max-sm:backdrop-blur">
              <div className="mr-auto min-w-0">
                {result ? <VerdictLine answer={result} from={item.box} className="max-sm:text-sm" />
                  : check.isError ? <p role="alert" className="m-0 text-sm font-semibold text-bad-strong">{t("failed")}</p>
                  : <KeyHint />}
              </div>
              {result ? (
                <Button variant="tactile" size="lg" className="shape-morph" data-state={result.correct ? "correct" : "wrong"} onClick={session.next} autoFocus>
                  {last ? t("finish") : t("nextQuestion")}<ArrowRight aria-hidden />
                </Button>
              ) : (
                <Button variant="tactile" size="lg" className="shape-morph" onClick={session.submit} disabled={!session.answered} loading={check.isPending}>
                  {check.isError ? <RotateCcw aria-hidden /> : null}{check.isError ? t("tryAgain") : t("check")}
                </Button>
              )}
            </div>
          </article>
        </div>
        {left > 0 ? <p className="m-0 text-center text-sm text-fg-subtle"><RollingNumber value={left} format={(n) => t("v2.left", { count: n })} /></p> : null}
      </div>
    </div>
  );
}

function KeyHint() {
  const { t } = useTranslation("review");
  return (
    <span className="flex items-center gap-3 text-xs text-fg-muted max-md:hidden">
      <span className="inline-flex items-center gap-1"><Kbd>1</Kbd>–<Kbd>4</Kbd>{t("v2.keys.pick")}</span>
      <span className="inline-flex items-center gap-1"><Kbd><CornerDownLeft className="size-3" /></Kbd>{t("v2.keys.check")}</span>
    </span>
  );
}

/** The end of a visit: the score, then this visit's cards dropped into the five boxes, then when they come back. */
function Summary({ outcomes, dueTotal }: { outcomes: ReviewOutcome[]; dueTotal: number }) {
  const { t, i18n } = useTranslation("review");
  const right = outcomes.filter((o) => o.answer.correct).length;
  const graduated = outcomes.filter((o) => o.answer.graduated);
  const days = byReturnDay(outcomes);
  const left = Math.max(0, dueTotal - outcomes.length);
  return (
    <div className="rv-stage -mx-8 px-8 pb-20 pt-10 max-sm:-mx-4 max-sm:px-4">
      <section aria-labelledby="rv-done" className="rv-card mx-auto grid max-w-3xl grid-cols-1 gap-7 rounded-xl xl:max-w-4xl 2xl:max-w-5xl bg-surface p-6 shadow-lg sm:p-10">
        <header className="grid gap-1 text-center">
          <h1 id="rv-done" className="m-0 text-lg font-bold text-fg-muted">{t("v2.summary.title")}</h1>
          <p className="m-0 text-3xl font-bold tabular-nums text-fg"><Trans t={t} i18nKey="v2.summary.score" values={{ right, total: outcomes.length }} components={{ b: <b className="text-4xl font-extrabold text-brand" /> }} /></p>
          {left > 0 ? <p className="m-0 text-sm text-fg-muted">{t("v2.summary.left", { count: left })}</p> : null}
        </header>

        <div className="grid gap-3">
          <h2 className="m-0 text-sm font-semibold text-fg">{t("v2.summary.boxes")}</h2>
          <ol className="m-0 grid list-none grid-cols-3 gap-2 p-0 sm:grid-cols-6">
            {INTERVALS.map((days, k) => {
              const here = outcomes.filter((o) => !o.answer.graduated && o.answer.box === k + 1);
              return (
                <li key={k} className="grid content-start gap-2 rounded-md bg-soft p-2.5">
                  <span className="grid text-xs text-fg-muted"><b className="text-sm font-semibold text-fg">{t("v2.box", { n: k + 1 })}</b>{t("v2.interval", { count: days })}</span>
                  <span className="flex min-h-8 flex-wrap gap-1">
                    {here.map((o) => <Chip key={o.item.reviewItemId} o={o} />)}
                  </span>
                </li>
              );
            })}
            <li className="grid content-start gap-2 rounded-md bg-ok-subtle p-2.5">
              <span className="flex items-center gap-1 text-sm font-bold text-ok-strong"><GraduationCap aria-hidden className="size-4" />{t("v2.graduated")}</span>
              <span className="flex min-h-8 flex-wrap gap-1">{graduated.map((o) => <Chip key={o.item.reviewItemId} o={o} />)}</span>
            </li>
          </ol>
        </div>

        <div className="grid gap-3">
          <h2 className="m-0 text-sm font-semibold text-fg">{t("v2.summary.next")}</h2>
          {days.length ? (
            <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-3">
              {days.map(({ day, count }) => (
                <li key={day} className="flex items-baseline justify-between gap-2 rounded-md px-3 py-2.5 ring-1 ring-line">
                  <span className="text-sm font-semibold text-fg">{dayName(day, i18n.language, t("v2.summary.tomorrow"))}</span>
                  <span className="text-sm tabular-nums text-fg-muted">{t("v2.summary.count", { count })}</span>
                </li>
              ))}
            </ul>
          ) : <p className="m-0 text-sm text-fg-muted">{t("v2.summary.none")}</p>}
        </div>

        <div className="flex justify-center">
          <Button asChild variant="tactile" size="lg"><Link to="/my-learning">{t("v2.summary.back")}<ArrowRight aria-hidden /></Link></Button>
        </div>
      </section>
    </div>
  );
}

/** A dropped card: green when it moved up, red when it went back to box 1; the question in a tooltip. */
function Chip({ o }: { o: ReviewOutcome }) {
  return (
    <Tooltip content={o.item.questionText}>
      <span tabIndex={0} aria-label={o.item.questionText} className={cn("rv-drop block h-6 w-4 rounded-xs shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-brand/40", o.answer.correct ? "bg-ok" : "bg-bad")} />
    </Tooltip>
  );
}
