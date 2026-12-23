import { useTranslation } from "react-i18next";
import { Armchair, Crown, Flame, Hand, Lock, Presentation, Trophy } from "lucide-react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Kbd } from "@/shared/ui/Kbd";
import { cn } from "@/shared/lib/utils";
import { CountdownRing } from "../components/bits";
import { LETTERS, SHAPES, TILE } from "../lib/answers";
import type { HudProps } from "./hud-types";
import { quizXp } from "../lib/xp";
import type { QuizGame } from "../scene/engine";
import { LectureVideo } from "../components/LectureVideo";

// What rises while the viewer stands in the lecture hall or the quiz arena, and the summary a game ends in.

/** An activity's card at the bottom right (on top on phones); `inline` leaves the placing to a column around it. */
function ActivityShell({ icon, label, badge, inline, children }: { icon: React.ReactNode; label: string; badge?: React.ReactNode; inline?: boolean; children: React.ReactNode }) {
  return (
    <section className={cn("campus-chunk p-4", inline ? "pointer-events-auto" : "absolute inset-x-4 top-20 md:inset-x-auto md:bottom-28 md:right-6 md:top-auto md:w-96")}>
      <header className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-fg-muted">
        <span className="grid size-6 place-items-center rounded-md bg-brand-subtle text-brand">{icon}</span>{label}<span className="ml-auto normal-case tracking-normal">{badge}</span>
      </header>
      {children}
    </section>
  );
}

/**
 * The lecture hall: the video floats above the card (on phones the two stack under the top bar), the card says what
 * runs and offers a seat and a raised hand; the host gets the controls instead of the hand.
 */
export function LectureCardA({ snap: s, lecture, handle, isHost, onHost, demo, below }: { below?: boolean; snap: NonNullable<HudProps["snap"]>; lecture: NonNullable<HudProps["snap"]>["lecture"]; handle: HudProps["handle"]; isHost: boolean; onHost: () => void; demo: boolean }) {
  const { t } = useTranslation("campus");
  const meta = [lecture.total ? t("lecture.slide", { n: lecture.slide + 1, total: lecture.total }) : "", t("lecture.viewers", { count: lecture.viewers })].filter(Boolean).join(" · ");
  return (
    <div className={cn("pointer-events-none absolute inset-x-4 top-20 flex flex-col gap-2 md:inset-x-auto md:bottom-28 md:right-6 md:w-96 md:justify-end xl:w-112", below && "max-md:top-34")}>
      {lecture.live && lecture.videoUrl && (
        <LectureVideo
          src={lecture.videoUrl} title={lecture.title} playing={lecture.playing} position={lecture.position}
          demo={demo} poster={demo ? "/watch-course/video-poster.png" : undefined} className="md:mb-auto"
        />
      )}
      <ActivityShell
        inline icon={<Presentation aria-hidden className="size-4" />} label={t("lecture.label")}
        badge={lecture.live ? <Badge tone="bad" className="gap-1.5"><span className="campus-live-dot size-1.5 rounded-full bg-bad text-bad" />{t("lecture.live")}</Badge> : undefined}
      >
        <b className="block text-lg leading-snug">{lecture.live ? lecture.title : t("lecture.idle")}</b>
        <p className="m-0 mt-1 text-sm text-fg-muted">{lecture.live ? meta : isHost ? t("lecture.hostIdleText") : t("lecture.idleText")}</p>
        {lecture.locked && (
          <div className="mt-3 rounded-ctl bg-soft p-3">
            <p className="m-0 flex gap-2 text-sm"><Lock aria-hidden className="mt-0.5 size-4 shrink-0" />{t("lecture.locked", { course: lecture.courseTitle })}</p>
            {/* a new tab, so the viewer keeps their place in the room */}
            <Button asChild variant="tactile" size="sm" className="pointer-events-auto mt-2"><a href={`/courses/${lecture.courseId}`} target="_blank" rel="noopener noreferrer">{t("lecture.seeCourse")}</a></Button>
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant={s.sitting || (isHost && !lecture.live) ? "secondary" : "tactile"} size="sm" disabled={!s.sitting && !s.canSit} onClick={() => handle?.toggleSit()}><Armchair aria-hidden />{s.sitting ? t("lecture.stand") : t("lecture.sit")}<Kbd className="ml-1">E</Kbd></Button>
          {isHost ? (
            <Button variant="tactile" size="sm" className="bg-ink text-white hover:bg-ink/90" onClick={onHost}><Crown aria-hidden className="text-pop" />{lecture.live ? t("lecture.control") : t("host.startLecture")}</Button>
          ) : lecture.live && (
            <Button variant={s.hand ? "soft" : "secondary"} size="sm" aria-pressed={s.hand} onClick={() => handle?.toggleHand()}><Hand aria-hidden />{s.hand ? t("lecture.handDown") : t("lecture.hand")}<Kbd className="ml-1">H</Kbd></Button>
          )}
        </div>
      </ActivityShell>
    </div>
  );
}

/** `below` drops a phone's card under the session bar. */
export function QuizCardA({ snap, isHost, below }: { snap: NonNullable<HudProps["snap"]>; isHost: boolean; below?: boolean }) {
  const { t } = useTranslation("campus");
  const q = snap.quiz;
  const reveal = q.phase === "reveal";
  if (q.phase === "idle") {
    return (
      <section className={cn("campus-chunk absolute inset-x-4 top-20 p-4 md:inset-x-auto md:bottom-28 md:right-6 md:top-auto md:w-104", below && "max-md:top-34")}>
        <span className="text-xs font-bold uppercase tracking-wide text-fg-muted">{t("quiz.label")}</span>
        <p className="m-0 mt-1 text-lg font-extrabold">{isHost ? t("quiz.hostIdle") : t("quiz.waiting")}</p>
        <p className="m-0 mt-1 text-sm text-fg-muted">{isHost ? t("quiz.hostIdleText") : t("quiz.waitingText")}</p>
      </section>
    );
  }
  // at the reveal the server's verdict counts, not where the viewer stands now
  const picked = reveal ? q.myAnswer : q.myPad;
  const status = isHost
    ? { tone: "bg-soft text-fg-muted", text: t("quiz.hostWatching") }
    : !reveal
      ? { tone: "bg-soft text-fg-muted", text: q.myPad < 0 ? t("quiz.standHint") : t("quiz.choosing", { letter: LETTERS[q.myPad] }) }
      : q.myAnswer < 0
        ? { tone: "bg-soft text-fg-muted", text: t("quiz.skipped") }
        : q.myAnswer === q.answer
          ? { tone: "bg-ok-subtle text-ok-strong", text: t("quiz.right") }
          : { tone: "bg-bad-subtle text-bad-strong", text: t("quiz.wrong") };
  return (
    <section className={cn("campus-chunk absolute inset-x-4 top-20 p-4 md:inset-x-auto md:bottom-28 md:right-6 md:top-auto md:w-104", below && "max-md:top-34")}>
      <header className="flex items-center gap-3">
        <span className="text-xs font-bold uppercase tracking-wide text-fg-muted">{t("quiz.label")} · {t("quiz.question", { n: q.index + 1, total: q.total })}</span>
        <span className="ml-auto">{reveal ? <Badge tone="ok">{t("quiz.answer")}: {LETTERS[q.answer]}</Badge> : <CountdownRing left={q.left} total={14} size={52} urgent={q.left < 4} />}</span>
      </header>
      <p className="m-0 mt-2 text-balance text-xl font-extrabold leading-snug">{q.question}</p>
      <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-2 p-0">
        {q.options.map((o, i) => {
          const Shape = SHAPES[i];
          return (
            <li key={o} data-picked={!isHost && picked === i} data-dim={reveal && i !== q.answer} className={cn("campus-tile flex min-h-14 items-center gap-2.5 px-3 py-3 text-base font-bold", TILE[i])}>
              <Shape aria-hidden className="size-5 shrink-0 fill-current" /><span className="sr-only">{LETTERS[i]}</span><span className="line-clamp-2">{o}</span>
            </li>
          );
        })}
      </ul>
      <p role="status" className={cn("m-0 mt-3 rounded-md px-3 py-2 text-sm font-semibold", status.tone)}>{status.text}</p>
      {q.leaderboard.length > 0 && (
        <ol className="m-0 mt-3 grid list-none gap-1 border-t border-line p-0 pt-3">
          {q.leaderboard.slice(0, 3).map((r, i) => (
            <li key={r.name} className={cn("flex items-center gap-2 text-sm", r.me && "font-bold text-brand")}>
              <Trophy aria-hidden className={cn("size-3.5", ["text-star", "text-fg-muted", "text-warn"][i])} />{r.name}<span className="ml-auto tabular-nums">{t("quiz.score", { score: r.score })}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * The end of a game the viewer played: right answers, the XP learning grants, the rank and podium when the plan has a
 * leaderboard, and the streak when there is one.
 */
export function SummaryA({ open, game, streakDays, onClose }: { open: boolean; game: QuizGame | null; streakDays: number; onClose: () => void }) {
  const { t } = useTranslation("campus");
  if (!game) return null;
  const xp = quizXp(game.correct);
  const order = [game.podium[1], game.podium[0], game.podium[2]];
  const skipped = game.total - game.answered;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={t("summary.title")} footer={<Button variant="tactile" className="w-full" onClick={onClose}>{t("summary.close")}</Button>}>
        <div className="relative">
          {game.correct > 0 && (
            <div className="campus-confetti" aria-hidden>
              {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: ["#ec6a5c", "#f4b942", "#55b86a", "#4f8fe8"][i % 4], animationDelay: `${(i % 6) * 90}ms` }} />)}
            </div>
          )}
          <div className="flex items-center justify-between gap-4 rounded-lg bg-soft p-4">
            <span className="min-w-0">
              <b className="block text-3xl font-extrabold tabular-nums">{t("summary.correct", { correct: game.correct, total: game.total })}</b>
              <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-fg">
                {game.rank !== null && <span className="inline-flex items-center gap-1.5"><Trophy aria-hidden className="size-4 text-star" />{t("summary.rank", { rank: game.rank, players: game.players })}</span>}
                {streakDays > 0 && <span className="inline-flex items-center gap-1.5"><Flame aria-hidden className="size-4 fill-current text-warn" />{t("summary.streak", { days: streakDays })}</span>}
              </span>
              {skipped > 0 && <span className="mt-1 block text-xs text-fg-muted">{t("summary.skipped", { count: skipped })}</span>}
            </span>
            <span className="campus-xp-rise grid size-20 shrink-0 place-items-center rounded-full bg-pop text-xl font-extrabold text-on-pop shadow-md">{t("summary.xp", { xp })}</span>
          </div>
          {game.podium.length > 0 && (
            <>
              <p className="m-0 mt-4 text-xs font-bold uppercase tracking-wide text-fg-muted">{t("summary.podium")}</p>
              <ol className="m-0 mt-2 grid list-none grid-cols-3 items-end gap-2 p-0">
                {order.map((p, i) => p && (
                  <li key={p.name} className="flex flex-col items-center gap-1">
                    <b className={cn("max-w-full truncate text-sm", p.me && "text-brand")}>{p.name}</b>
                    <span className={cn("grid w-full place-items-center rounded-t-lg font-extrabold text-ink", ["h-14 bg-line-strong", "h-20 bg-star", "h-10 bg-warn-subtle"][i])}>{[2, 1, 3][i]}</span>
                    <span className="text-xs tabular-nums text-fg-muted">{t("quiz.score", { score: p.score })}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
