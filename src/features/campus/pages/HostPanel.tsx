import { useState, type ComponentProps, type Dispatch, type SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight, FastForward, Hand, ImagePlus, Lock, Pause, Play, Plus, Rewind, Square, Trash2 } from "lucide-react";
import { previewProposal } from "@/shared/config/preview";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Field, Select, SelectItem, Textarea } from "@/shared/ui/Field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { SLIDES } from "../demo";
import { useClubLessons } from "../api/clubs";
import { useMyZoneLessons } from "../api/queries";
import { LETTERS, SHAPES, TILE } from "../lib/answers";
import { playbackTime, useLectureDuration } from "../lib/lecture-media";
import type { CampusSnapshot } from "../scene/engine";
import { RoomRoster } from "../components/RoomRoster";

type Draft = { question: string; options: [string, string, string, string]; answer: number };

const MAX_QUESTIONS = 10;
const emptyDraft = (): Draft => ({ question: "", options: ["", "", "", ""], answer: 0 });
/** The offline demo's lecture length, in seconds: it has no video to measure. */
const DEMO_LENGTH = 45 * 60;

/**
 * The controls of a zone's or a club's owner (`clubId`), in one dialog: write and start a quiz game, run the lecture (lesson video, slides,
 * playback), and remove someone. The room enforces the plan; the panel only shows it.
 */
/**
 * `send` reaches the room online (the host's commands); offline previews leave it out and only show the panel.
 * `tab` is the tab it opens on (the zone's event banner opens the one its event needs).
 */
export function HostPanel({ clubId, open, onClose, snap, quizLeft, lectureHall, send, tab = "quiz", people }: { clubId?: string; open: boolean; onClose: () => void; snap: CampusSnapshot | null; quizLeft: number | null; lectureHall: boolean; send?: (type: string, payload?: unknown) => void; tab?: "quiz" | "lecture" | "people"; people?: ComponentProps<typeof RoomRoster> }) {
  const { t } = useTranslation("campus");
  // kept here, above the tabs and the dialog, so a half-written game survives both
  const [drafts, setDrafts] = useState<Draft[]>(() => [emptyDraft()]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={t(clubId ? "host.titleClub" : "host.title")} description={t("host.hint")}>
        <Tabs defaultValue={tab} className="min-w-0">
          <TabsList look="line">
            <TabsTrigger value="quiz">{t("host.tabQuiz")}</TabsTrigger>
            <TabsTrigger value="lecture">{t("host.tabLecture")}{!lectureHall && <Lock aria-hidden className="size-3.5" />}</TabsTrigger>
            <TabsTrigger value="people">{t("host.tabPeople")}{snap && snap.online > 1 ? <Badge size="sm">{snap.online - 1}</Badge> : null}</TabsTrigger>
          </TabsList>
          <TabsContent value="quiz" className="pt-4"><QuizTab daily={!!clubId} drafts={drafts} setDrafts={setDrafts} snap={snap} left={quizLeft} onDone={onClose} send={send} /></TabsContent>
          <TabsContent value="lecture" className="min-w-0 pt-4"><LectureTab clubId={clubId} snap={snap} allowed={lectureHall} send={send} /></TabsContent>
          <TabsContent value="people" className="pt-4"><PeopleTab people={people} /></TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function QuizTab({ daily, drafts, setDrafts, snap, left, onDone, send }: { daily: boolean; drafts: Draft[]; setDrafts: Dispatch<SetStateAction<Draft[]>>; snap: CampusSnapshot | null; left: number | null; onDone: () => void; send?: (type: string, payload?: unknown) => void }) {
  const { t } = useTranslation("campus");
  const confirm = useConfirmStore((s) => s.confirm);
  const out = left !== null && left <= 0;
  const ready = drafts.length > 0 && drafts.every((d) => d.question.trim() && d.options.every((o) => o.trim()));
  const update = (i: number, patch: Partial<Draft>) => setDrafts((list) => list.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const running = snap?.quiz.phase === "question" || snap?.quiz.phase === "reveal";

  return (
    <div className="grid gap-4">
      {running && snap && (
        <div className="flex items-center gap-3 rounded-md bg-warn-subtle px-3 py-2 text-sm font-semibold text-warn-strong">
          <span className="campus-live-dot size-2 rounded-full bg-warn text-warn" />{t("host.running", { n: snap.quiz.index + 1, total: snap.quiz.total })}
          <Button size="sm" variant="secondary" className="ml-auto" onClick={async () => {
            if (await confirm({ title: t("host.stopConfirm"), message: t("host.stopText"), confirmText: t("host.stop"), type: "danger" })) send?.("quiz:stop");
          }}><Square aria-hidden />{t("host.stop")}</Button>
        </div>
      )}
      <ol className="m-0 grid max-h-[52vh] list-none gap-3 overflow-y-auto p-0 pr-1">
        {drafts.map((d, i) => (
          <li key={i} className="rounded-lg bg-soft/70 p-3">
            <div className="flex items-center gap-2">
              <b className="text-xs uppercase tracking-wide text-fg-muted">{t("host.question", { n: i + 1 })}</b>
              <Tooltip content={t("host.remove")}>
                <Button variant="ghost" size="iconSm" aria-label={t("host.remove")} className="ml-auto" onClick={() => setDrafts((list) => list.filter((_, k) => k !== i))}><Trash2 aria-hidden /></Button>
              </Tooltip>
            </div>
            <Textarea className="mt-1.5 min-h-0 resize-none" rows={2} value={d.question} maxLength={140} placeholder={t("host.questionPlaceholder")} aria-label={t("host.question", { n: i + 1 })} onChange={(e) => update(i, { question: e.target.value })} />
            <div className="mt-2 grid grid-cols-2 gap-2 max-sm:grid-cols-1" role="radiogroup" aria-label={t("host.correct")}>
              {d.options.map((o, k) => {
                const Shape = SHAPES[k];
                return (
                  <div key={k} className={cn("flex items-center gap-2 rounded-md bg-surface p-1.5 pl-2 shadow-xs", d.answer === k && "ring-2 ring-ok")}>
                    <span className={cn("campus-tile grid size-7 shrink-0 place-items-center rounded-md shadow-none", TILE[k])}><Shape aria-hidden className="size-3.5 fill-current" /></span>
                    <input
                      value={o} maxLength={40} placeholder={t("host.optionPlaceholder", { letter: LETTERS[k] })} aria-label={t("host.optionPlaceholder", { letter: LETTERS[k] })}
                      onChange={(e) => update(i, { options: d.options.map((x, j) => (j === k ? e.target.value : x)) as Draft["options"] })}
                      className="h-8 min-w-0 flex-1 border-0 bg-transparent p-0 text-sm outline-none placeholder:text-fg-muted focus:ring-0"
                    />
                    <Tooltip content={t("host.correct")}>
                      <button type="button" role="radio" aria-checked={d.answer === k} aria-label={`${t("host.correct")} ${LETTERS[k]}`} onClick={() => update(i, { answer: k })} className={cn("grid size-6 shrink-0 place-items-center rounded-full ring-2", d.answer === k ? "bg-ok text-white ring-ok" : "ring-line-strong")}>
                        {d.answer === k && <span className="size-2 rounded-full bg-white" />}
                      </button>
                    </Tooltip>
                  </div>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" disabled={drafts.length >= MAX_QUESTIONS} onClick={() => setDrafts((list) => [...list, emptyDraft()])}><Plus aria-hidden />{t("host.add")}</Button>
        <span className={cn("ml-auto text-xs", out ? "font-semibold text-bad-strong" : "text-fg-muted")}>{out ? t(daily ? "host.quizOutClub" : "host.quizOut") : left === null ? null : t(daily ? "host.quizLeftClub" : "host.quizLeft", { n: left })}</span>
        <Button variant="tactile" disabled={!ready || out || running} onClick={() => {
          // the HUD says "started" once the room runs it, or why the room refused
          send?.("quiz:start", { questions: drafts.map((d) => ({ question: d.question.trim(), options: d.options.map((o) => o.trim()), answer: d.answer })) });
          onDone();
        }}>{t("host.start")}</Button>
      </div>
    </div>
  );
}

function LectureTab({ clubId, snap, allowed, send }: { clubId?: string; snap: CampusSnapshot | null; allowed: boolean; send?: (type: string, payload?: unknown) => void }) {
  const { t } = useTranslation("campus");
  // a zone lectures from the courses its host teaches, a club from the ones its owner holds
  const zoneQ = useMyZoneLessons(allowed && !clubId);
  const clubQ = useClubLessons(clubId ?? "", allowed && !!clubId);
  const lessonsQ = clubId ? clubQ : zoneQ;
  // "course:lesson", the pair `lecture:start` takes
  const lessons = (lessonsQ.data?.courses ?? []).flatMap((c) => c.lessons.map((l) => ({ id: `${c.courseId}:${l.lessonId}`, label: `${c.title} · ${l.title}` })));
  const [picked, setLesson] = useState<string | null>(null);
  const lesson = picked ?? lessons[0]?.id ?? "";
  // the sample slides are an offline demo; online a lecture plays the lesson video
  const slides = send ? [] : SLIDES;
  const lecture = useLecture(snap, send);
  const { live, slide, setSlide } = lecture;
  const setLive = (on: boolean) => {
    if (!on) return lecture.end();
    const [courseId, lessonId] = lesson.split(":");
    lecture.start({ title: lessons.find((l) => l.id === lesson)?.label ?? "", courseId, lessonId });
  };
  if (!allowed) return <LectureLocked clubId={clubId} />;
  const hintKey = lessonsHint({ error: lessonsQ.isError, empty: !lessonsQ.isPending && !lessons.length, club: !!clubId });
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <Field label={t("host.lesson")} hint={t(hintKey)}>
        <Select value={lesson} onValueChange={setLesson} disabled={live || !lessons.length} placeholder={lessonsQ.isPending ? t("host.lessonsLoading") : undefined}>
          {lessons.map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}
        </Select>
      </Field>
      {!!slides.length && <SlideStrip current={live ? slide : null} onPick={setSlide} />}
      {live ? (
        <div className="grid gap-2 rounded-md bg-soft/70 p-2">
          <LecturePlayer lecture={lecture} />
          <LectureBar lecture={lecture} slides={slides.length} hands={snap?.lecture.hands ?? 0} onEnd={() => setLive(false)} />
        </div>
      ) : (
        <Button variant="tactile" className="justify-self-end" disabled={!lesson} onClick={() => setLive(true)}><Play aria-hidden />{t("host.startLecture")}</Button>
      )}
    </div>
  );
}

function lessonsHint({ error, empty, club }: { error: boolean; empty: boolean; club: boolean }) {
  if (error) return "host.lessonsError";
  if (empty) return club ? "host.noLessonsClub" : "host.noLessons";
  return club ? "host.lessonHintClub" : "host.lessonHint";
}

/** The lecture as it stands, and the host's controls: online the room is the truth, offline the panel plays a demo. */
function useLecture(snap: CampusSnapshot | null, send?: (type: string, payload?: unknown) => void) {
  const [demo, setDemo] = useState(() => {
    const shown = previewProposal("cmp-hostlecture");
    return { live: shown, playing: true, position: shown ? 754 : 0, slide: 0 };
  });
  const state = send ? roomState(snap?.lecture) : { ...demo, hasVideo: true };
  // known once a lecture panel has loaded the video's metadata; the room does not send it
  const duration = useLectureDuration(snap?.lecture?.videoUrl ?? "") ?? (send ? null : DEMO_LENGTH);
  // where the slider is while it is dragged; the room hears only where it is let go
  const [scrub, setScrub] = useState<number | null>(null);
  const control = (change: { playing?: boolean; position?: number; slide?: number }) => {
    setDemo((d) => ({ ...d, ...change }));
    send?.("lecture:control", change);
  };
  const seek = (to: number) => control({ position: Math.round(Math.max(0, duration ? Math.min(duration, to) : to)) });
  return {
    ...state, duration, scrub, setScrub, seek,
    setPlaying: (playing: boolean) => control({ playing }),
    setSlide: (slide: number) => control({ slide }),
    commitScrub: () => {
      if (scrub !== null) seek(scrub);
      setScrub(null);
    },
    start: (lecture: { title: string; courseId: string; lessonId: string }) => {
      setDemo((d) => ({ ...d, live: true }));
      send?.("lecture:start", lecture);
    },
    end: () => {
      setDemo((d) => ({ ...d, live: false }));
      send?.("lecture:end");
    },
  };
}

function roomState(room: CampusSnapshot["lecture"] | undefined) {
  return { live: !!room?.live, playing: !!room?.playing, position: room?.position ?? 0, slide: room?.slide ?? 0, hasVideo: !!room?.hasVideo };
}

type Lecture = ReturnType<typeof useLecture>;

function LectureLocked({ clubId }: { clubId?: string }) {
  const { t } = useTranslation("campus");
  return (
    <div className="flex items-center gap-3 rounded-md bg-pop-subtle p-4">
      <Lock aria-hidden className="size-5 shrink-0 text-on-pop" />
      <span className="min-w-0 flex-1 text-sm font-semibold text-on-pop">{t("host.lectureLocked")}</span>
      <Button asChild size="sm" className="bg-ink text-white hover:bg-ink/90"><Link to={clubId ? "/plans" : "/plans?tab=creator"}>{t("host.upgrade")}</Link></Button>
    </div>
  );
}

function SlideStrip({ current, onPick }: { current: number | null; onPick: (slide: number) => void }) {
  const { t } = useTranslation("campus");
  return (
    <div>
      <p className="m-0 mb-2 text-sm font-semibold">{t("host.slides")}</p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {SLIDES.map((s, i) => (
          <li key={s.title} className="shrink-0">
            <button type="button" onClick={() => onPick(i)} className={cn("block aspect-video w-32 overflow-hidden rounded-md bg-ink p-2 text-left text-xs text-white", current === i && "ring-2 ring-pop ring-offset-2")}>
              <span className="line-clamp-3 leading-snug"><span className="text-white/60">{i + 1} </span><b>{s.title}</b></span>
            </button>
          </li>
        ))}
        <li className="shrink-0">
          <button type="button" className="grid aspect-video w-32 place-items-center rounded-md bg-soft text-fg-muted hover:text-brand"><span className="grid justify-items-center gap-1 text-xs font-semibold"><ImagePlus aria-hidden className="size-5" />{t("host.upload")}</span></button>
        </li>
      </ul>
    </div>
  );
}

function LecturePlayer({ lecture }: { lecture: Lecture }) {
  const { t } = useTranslation("campus");
  const { hasVideo, playing, position, duration, scrub, setScrub, setPlaying, seek, commitScrub } = lecture;
  if (!hasVideo) return <p className="m-0 px-1 text-sm text-fg-muted">{t("host.slidesOnly")}</p>;
  return (
    <div className="flex min-w-0 items-center gap-1">
      <Tooltip content={playing ? t("host.pause") : t("host.play")}>
        <Button size="icon" variant="secondary" aria-label={playing ? t("host.pause") : t("host.play")} onClick={() => setPlaying(!playing)}>{playing ? <Pause aria-hidden /> : <Play aria-hidden />}</Button>
      </Tooltip>
      <Tooltip content={t("host.back10")}>
        <Button size="iconSm" variant="ghost" aria-label={t("host.back10")} disabled={position <= 0} onClick={() => seek(position - 10)}><Rewind aria-hidden /></Button>
      </Tooltip>
      <Tooltip content={t("host.ahead10")}>
        <Button size="iconSm" variant="ghost" aria-label={t("host.ahead10")} disabled={duration !== null && position >= duration} onClick={() => seek(position + 10)}><FastForward aria-hidden /></Button>
      </Tooltip>
      <span className="shrink-0 px-1 text-sm font-semibold tabular-nums">
        {playbackTime(scrub ?? position)}{duration !== null && <span className="font-normal text-fg-muted"> / {playbackTime(duration)}</span>}
      </span>
      {duration !== null ? (
        <input
          type="range" min={0} max={Math.floor(duration)} step={1} value={Math.min(scrub ?? position, duration)} aria-label={t("host.seek")}
          aria-valuetext={playbackTime(scrub ?? position)}
          onChange={(e) => setScrub(Number(e.target.value))}
          onPointerUp={commitScrub} onKeyUp={commitScrub} onBlur={commitScrub}
          className="h-6 min-w-0 flex-1 cursor-pointer accent-brand"
        />
      ) : <span className="min-w-0 flex-1 truncate text-xs text-fg-muted">{t("host.lengthUnknown")}</span>}
    </div>
  );
}

function LectureBar({ lecture, slides, hands, onEnd }: { lecture: Lecture; slides: number; hands: number; onEnd: () => void }) {
  const { t } = useTranslation("campus");
  const { slide, setSlide } = lecture;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {slides > 0 && <>
        <Tooltip content={t("host.prev")}><Button size="iconSm" variant="ghost" aria-label={t("host.prev")} disabled={slide === 0} onClick={() => setSlide(slide - 1)}><ChevronLeft aria-hidden /></Button></Tooltip>
        <b className="text-sm tabular-nums">{t("lecture.slide", { n: slide + 1, total: slides })}</b>
        <Tooltip content={t("host.next")}><Button size="iconSm" variant="ghost" aria-label={t("host.next")} disabled={slide === slides - 1} onClick={() => setSlide(slide + 1)}><ChevronRight aria-hidden /></Button></Tooltip>
      </>}
      <span className="ml-1 inline-flex items-center gap-1 text-sm text-fg-muted"><Hand aria-hidden className="size-4 text-warn" />{t("host.hands", { count: hands })}</span>
      <Button size="sm" variant="dangerSoft" className="ml-auto" onClick={onEnd}>{t("host.endLecture")}</Button>
    </div>
  );
}

/** Everyone in the zone, near or not, from the room's roster; without one (no room) there is nobody to show. */
function PeopleTab({ people }: { people?: ComponentProps<typeof RoomRoster> }) {
  const { t } = useTranslation("campus");
  if (!people) return <p className="m-0 text-sm text-fg-muted">{t("host.nobody")}</p>;
  return <RoomRoster {...people} />;
}
