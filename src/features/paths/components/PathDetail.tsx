import { cloneElement, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Ellipsis, Flag, Layers, Pencil, Play, RotateCcw, Share2, ShoppingCart, Sparkles, Target, Trash, Trophy, Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAgentMark } from "@/features/assistant";
import { priceOf, useBuyCourses, useCartLines } from "@/features/cart/lib/cart-data";
import { useMyCourses, useWeekPlan } from "@/features/my-learning/lib/my-learning-data";
import { fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { formatVnd } from "@/shared/i18n";
import { coursePricing } from "@/shared/lib/course-pricing";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { Tooltip } from "@/shared/ui/Tooltip";
import type { LearningPathResponse } from "@/shared/types";
import {
  minutesOf,
  nextLesson,
  parseServerDate,
  sceneModeOf,
  shortDate,
  phasesOf,
  stagesOf,
  weekOf,
  type StageLesson,
} from "../lib/paths-data";
import { splitTitle } from "../lib/split-title";
import { PathScene } from "../scene/PathScene";
import { PathLessons, type PathLessonsHandle } from "./PathLessons";

interface PathDetailProps {
  path: LearningPathResponse;
  justCreated: boolean;
  avatarUrl?: string | null;
  onPlay: (lesson: StageLesson) => void;
  onEdit: () => void;
  /** An edit the learner left unfinished: days before it expires, and how to take it up or drop it. */
  leftover?: { days: number; onResume: () => void; onDiscard: () => void } | null;
  onRebuild: () => void;
  onDrop: () => void;
  onShare: () => void;
}

/** One path: the road scene with its header, facts and next card, then every lesson and the side boxes. */
export function PathDetail({ path, justCreated, avatarUrl, onPlay, onEdit, leftover, onRebuild, onDrop, onShare }: PathDetailProps) {
  const { t, i18n } = useTranslation("paths");
  const timeline = useRef<PathLessonsHandle>(null);
  const [menu, setMenu] = useState(false);
  const menuBox = useRef<HTMLSpanElement>(null);

  // the "more" menu closes on a click outside it and on Esc
  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => !menuBox.current?.contains(event.target as Node) && setMenu(false);
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);
  const plan = useWeekPlan().data;
  const cart = useCartLines();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const addToast = useToastStore((state) => state.addToast);
  const buyCourses = useBuyCourses();
  const [paying, setPaying] = useState(false);
  const myCourses = useMyCourses();
  const agentMark = useAgentMark("learning_path", path.id);

  const mode = sceneModeOf(path, justCreated);
  const stages = useMemo(() => stagesOf(path.items, t("timeline.untitled")), [path.items, t]);
  // the scene's stops are the path's named phases, which may mix courses; a path without phases uses its course runs
  const phases = useMemo(() => phasesOf(path.items), [path.items]);
  const total = stages.reduce((n, s) => n + s.lessons.length, 0);
  const done = stages.reduce((n, s) => n + s.lessons.filter((l) => l.done).length, 0);
  const percent = total ? Math.round((done / total) * 100) : 0;
  const next = nextLesson(stages);
  const nextPhase = phases && next ? phases.findIndex((p) => p.lessons.some((l) => l.lessonId === next.lesson.lessonId)) : -1;
  const week = weekOf(path, plan);
  const pathPlan = plan?.source === "PATH" && (!plan.pathTitle || plan.pathTitle === path.title) ? plan : null;
  const finishDate = pathPlan?.finishDate ? shortDate(new Date(`${pathPlan.finishDate}T00:00:00`), i18n.language) : null;
  const completedAt = shortDate(parseServerDate(path.completedAt), i18n.language);
  const droppedAt = shortDate(parseServerDate(path.droppedAt), i18n.language);
  const open = mode === "active" || mode === "created" || mode === "pending";

  // unpaid stages and their prices: the path's courses are already in the cart
  const locked = stages.map((s, i) => (!s.entitled ? i : -1)).filter((i) => i >= 0);
  const lineOf = (courseId: string) => cart.data?.find((line) => line.courseId === courseId);
  const priceText = (i: number) => {
    const line = lineOf(stages[i].courseId);
    return line ? formatVnd(priceOf(line).price) : null;
  };
  // an unpaid course is priced from the cart line, else from the course itself: one the learner took out of the cart still counts
  const unpaidIds = useMemo(() => [...new Set(stages.filter((s) => !s.entitled).map((s) => s.courseId))], [stages]);
  const unpaidRecords = useQuery({
    queryKey: ["course", "records", [...unpaidIds].sort((x, y) => x.localeCompare(y)).join(",")],
    queryFn: () => fetchCoursesById(unpaidIds),
    enabled: mode === "pending" && unpaidIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });
  const unpaidPrice = (id: string) => {
    const line = lineOf(id);
    return line ? priceOf(line).price : coursePricing(unpaidRecords.data?.get(id)).effective;
  };
  const unpaidAmount = unpaidIds.reduce((sum, id) => sum + unpaidPrice(id), 0);
  // "Thanh toán": the courses still missing go into the cart and are ticked there, then the cart opens
  const pay = async () => {
    if (paying) return;
    setPaying(true);
    try {
      const { failed } = await buyCourses(unpaidIds, new Set((cart.data ?? []).map((line) => line.courseId)));
      if (failed.length) addToast(t("pay.someUnavailable", { count: failed.length }), "warning");
      void navigate("/cart");
    } catch {
      addToast(t("pay.failed"), "error");
    } finally {
      setPaying(false);
    }
  };
  const stageList = (list: number[]) => list.map((i) => i + 1).join(i18n.language === "en" ? " and " : " và ");
  const learnable = stages.map((s, i) => (s.entitled ? i : -1)).filter((i) => i >= 0);
  // with named phases the stage numbers no longer match the list, so the purchase speaks in courses
  const lockedCourses = new Set(locked.map((i) => stages[i].courseId)).size;
  const ownedTitles = [...new Map(learnable.map((i) => [stages[i].courseId, stages[i].courseTitle])).values()];
  const courseTotal = new Set(stages.map((s) => s.courseId)).size;

  // learning fills the cart through an event after the path is created, so the prices arrive a moment later
  const missingFromCart = mode === "pending" && cart.isSuccess && locked.some((i) => !lineOf(stages[i].courseId));
  useEffect(() => {
    if (!missingFromCart) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      void queryClient.invalidateQueries({ queryKey: ["cart"] });
      if (tries >= 5) window.clearInterval(timer);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [missingFromCart, queryClient]);

  const titleParts = splitTitle(path.title ?? "");
  const eyebrow =
    mode === "pending" ? t("eyebrow.pending", { count: new Set(locked.map((i) => stages[i].courseId)).size })
    : mode === "created" ? t("eyebrow.created", { weeks: week?.weeks ?? 1 })
    : mode === "completed" ? (completedAt ? t("eyebrow.completed", { date: completedAt }) : t("eyebrow.completedNoDate"))
    : mode === "dropped" ? (droppedAt ? t("eyebrow.dropped", { date: droppedAt }) : t("eyebrow.droppedNoDate"))
    : week ? t("eyebrow.active", week) : t("eyebrow.activeNoWeek");
  const EyebrowIcon = mode === "pending" ? Lock : mode === "created" ? Sparkles : mode === "completed" ? Trophy : Flag;

  const hoursLeft = Math.max(1, Math.round(minutesOf(stages, true) / 60));
  const facts: [string, string][] =
    mode === "pending"
      ? phases
        ? [[formatVnd(unpaidAmount), t("facts.unlockCourses", { count: lockedCourses })], [t("facts.learnableCourses", { count: ownedTitles.length, total: courseTotal }), t("facts.learnableHint")], [finishDate ?? "—", t("facts.finishIfToday")]]
        : [[formatVnd(unpaidAmount), t("facts.unlock", { list: stageList(locked) })], [t("facts.learnable", { count: learnable.length, total: stages.length }), t("facts.learnableHint")], [finishDate ?? "—", t("facts.finishIfToday")]]
      : mode === "completed"
        ? [["100%", t("facts.percent", { done: total, total })], [`${Math.max(1, Math.round(minutesOf(stages) / 60))}`, t("facts.studied")], [completedAt ?? "—", t("facts.finish")]]
        : [[`${percent}%`, t("facts.percent", { done, total })], [t("facts.hoursLeft", { hours: hoursLeft }), mode === "created" ? t("facts.whole") : t("facts.left")], [finishDate ?? "—", t("facts.finish")]];

  const thisWeek = pathPlan?.week.days ?? [];
  const weekLessonsLeft = thisWeek.reduce((n, d) => n + d.sessions.filter((s) => s.status === "PLANNED").length, 0);
  const lastStage = stages[stages.length - 1];
  const certificate = myCourses.data?.find((c) => c.courseId === lastStage?.courseId)?.certificate ?? null;

  const card = (() => {
    if (mode === "pending") {
      return (
        <NextCard
          k={phases ? t("next.unlockCourses", { count: lockedCourses }) : t("next.unlock", { list: stageList(locked) })}
          hint={t("next.unlockHint", { count: lockedCourses })}
          covers={locked.slice(0, 2).map((i) => stages[i].cover)}
          title={locked.map((i) => stages[i].courseTitle).join(" · ")}
          meta={!learnable.length ? "" : phases ? t("next.unlockTextCourses", { list: ownedTitles.join(", ") }) : t("next.unlockText", { list: stageList(learnable) })}
          action={<button type="button" onClick={() => void pay()} disabled={paying} className="pscene-pop"><ShoppingCart />{t("next.pay", { count: lockedCourses })}</button>}
          secondary={next ? (
            <button type="button" onClick={() => onPlay(next.lesson)} className="pscene-link max-w-full">
              <Play /><span className="truncate">{phases ? t("next.studyFirstLesson", { lesson: next.lesson.title }) : t("next.studyFirst", { n: next.stage + 1 })}</span>
            </button>
          ) : null}
        />
      );
    }
    if (mode === "completed" || mode === "dropped") {
      return (
        <NextCard
          k={mode === "completed" ? t("next.arrived") : eyebrow}
          hint={mode === "completed" && certificate?.approvedAt ? t("side.certificateMeta", { date: shortDate(parseServerDate(certificate.approvedAt), i18n.language) }) : ""}
          covers={[lastStage?.cover ?? null]}
          title={path.title ?? ""}
          meta={t("facts.percent", { done, total })}
          action={
            mode === "completed" ? (
              <Link to="/my-learning?tab=certificates" className="pscene-pop"><Trophy />{t("next.certificate")}</Link>
            ) : (
              <button type="button" onClick={onRebuild} className="pscene-pop"><RotateCcw />{t("next.rebuildDropped")}</button>
            )
          }
          secondary={mode === "completed" ? <button type="button" onClick={onRebuild} className="pscene-link"><RotateCcw />{t("next.rebuild")}</button> : null}
        />
      );
    }
    if (!next) return null;
    return (
      <NextCard
        k={mode === "created" ? t("next.first") : t("next.next")}
        hint={mode === "created" ? t("next.firstHint", { count: weekLessonsLeft }) : t("next.nextHint", { count: weekLessonsLeft })}
        covers={[stages[next.stage].cover]}
        title={next.lesson.title}
        meta={phases && nextPhase >= 0 ? t("next.lessonMetaPhase", { phase: phases[nextPhase].name, course: next.course, minutes: next.lesson.minutes }) : t("next.lessonMeta", { n: next.stage + 1, course: next.course, minutes: next.lesson.minutes })}
        action={<button type="button" onClick={() => onPlay(next.lesson)} className="pscene-pop"><Play />{mode === "created" ? t("next.start") : t("next.continue")}</button>}
      />
    );
  })();

  const finishLabel = mode === "completed" ? (completedAt ? t("scene.finish", { date: completedAt }) : t("scene.finishNoDate")) : finishDate ? t("scene.finish", { date: finishDate }) : t("scene.finishNoDate");

  return (
    <>
      <PathScene
        key={path.id}
        label={path.title ?? ""}
        mode={mode}
        stages={phases
          ? phases.map((p) => ({ name: p.name, cover: p.cover, total: p.lessons.length, done: p.lessons.filter((l) => l.done).length, locked: false, price: null }))
          : stages.map((s, i) => ({ name: s.courseTitle, cover: s.cover, total: s.lessons.length, done: s.lessons.filter((l) => l.done).length, locked: !s.entitled, price: priceText(i) }))}
        doneLessons={phases && next
          ? phases.flatMap((p) => p.lessons).findIndex((l) => l.lessonId === next.lesson.lessonId)
          : next ? stages.slice(0, next.stage).reduce((n, s) => n + s.lessons.length, 0) + stages[next.stage].lessons.findIndex((l) => l.lessonId === next.lesson.lessonId) : done}
        finishLabel={finishLabel}
        avatarUrl={avatarUrl}
        onStageClick={(i) => timeline.current?.focusStage(i)}
      >
        <SceneHeader
          eyebrow={eyebrow}
          icon={<EyebrowIcon />}
          amber={mode === "pending"}
          title={titleParts}
          goal={path.description || (phases && next ? t("scene.goalAt", { n: nextPhase + 1, total: phases.length, course: phases[nextPhase]?.name ?? "" }) : "")}
          actions={
            open ? (
              <>
                <Tooltip content={t("header.edit")}>
                  <button type="button" onClick={onEdit} aria-label={t("header.edit")} className="pscene-glass max-sm:w-10.5 max-sm:justify-center max-sm:px-0"><Pencil /><span className="max-sm:sr-only">{t("header.editShort")}</span></button>
                </Tooltip>
                <span ref={menuBox} className="relative">
                  <button type="button" onClick={() => setMenu((v) => !v)} aria-label={t("header.more")} aria-expanded={menu} className="pscene-glass pscene-glass--sq"><Ellipsis /></button>
                  {menu ? (
                    <span role="menu" className="absolute right-0 top-12 z-10 flex w-60 flex-col rounded-2xl bg-surface p-1.5 text-fg shadow-[0_0_0_1px_var(--color-line),0_18px_40px_rgba(8,7,24,.3)]">
                      <button role="menuitem" type="button" onClick={() => { setMenu(false); onShare(); }} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-bold hover:bg-soft [&_svg]:size-[15px] [&_svg]:text-fg-muted"><Share2 />{t("header.share")}</button>
                      <button role="menuitem" type="button" onClick={() => { setMenu(false); onDrop(); }} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-bold text-bad hover:bg-soft [&_svg]:size-[15px]"><Trash />{t("header.drop")}</button>
                    </span>
                  ) : null}
                </span>
              </>
            ) : (
              <button type="button" onClick={onShare} className="pscene-glass"><Share2 />{t("header.shareShort")}</button>
            )
          }
        />
        <SceneFacts facts={facts} />
        <div className="max-sm:hidden">{card}</div>
      </PathScene>
      {leftover && open ? (
        <div role="status" className="mx-4 mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-warn-subtle px-4 py-2.5 text-sm font-bold text-warn-strong">
          <Pencil className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">{t("leftover.label", { count: leftover.days })}</span>
          <button type="button" onClick={leftover.onResume} className="h-8 rounded-lg bg-surface px-3 text-xs font-extrabold text-fg shadow-sm hover:bg-soft">{t("leftover.resume")}</button>
          <button type="button" onClick={leftover.onDiscard} className="h-8 rounded-lg px-3 text-xs font-extrabold hover:bg-black/5">{t("leftover.discard")}</button>
        </div>
      ) : null}
      {/* on a phone the next card sits below the scene, so the road stays visible */}
      {card ? <div className="px-4 pt-4 sm:hidden">{cloneElement(card, { inline: true })}</div> : null}
      <div className="grid grid-cols-3 gap-2 px-4 pt-4 lg:hidden">
        {facts.map(([value, label], i) => (
          <div key={i} className="rounded-lg bg-surface px-3 py-2.5 shadow-sm">
            <b className="block text-lg font-extrabold leading-none tracking-tight">{value}</b>
            <small className="mt-1 block truncate text-xs font-semibold text-fg-subtle">{label}</small>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-5 px-8 pb-12 pt-6 max-sm:px-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <PathLessons
          ref={timeline}
          stages={stages}
          phases={phases}
          title={t("timeline.title")}
          count={t("timeline.count", { lessons: total, stages: phases?.length ?? stages.length })}
          onPlay={open ? onPlay : undefined}
          mark={agentMark}
        />
        <div className="flex flex-col gap-4">
          {mode === "pending" ? (
            <SideBox icon={<ShoppingCart />} title={phases ? t("side.unlockCourses", { count: lockedCourses }) : t("side.unlock", { count: locked.length })} className="shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1.5px_#fcd34d]">
              <div className="flex flex-col gap-2.5">
                {[...new Set(locked.map((i) => stages[i].courseId))].map((id) => {
                  const stage = stages.find((s) => s.courseId === id)!;
                  const known = lineOf(id) || unpaidRecords.data?.get(id);
                  return <Kv key={id} label={stage.courseTitle} value={known ? formatVnd(unpaidPrice(id)) : "—"} strong />;
                })}
              </div>
              <button type="button" onClick={() => void pay()} disabled={paying} className="tactile mt-3.5 flex h-12 w-full items-center justify-center rounded-[14px] bg-brand disabled:opacity-60 text-[15px] font-extrabold text-on-brand">
                {t("side.pay")} {formatVnd(unpaidAmount)}
              </button>
              <p className="mt-3 text-[12.5px] font-semibold leading-relaxed text-fg-muted">{t("side.payText")}</p>
            </SideBox>
          ) : null}
          {mode === "completed" ? (
            <SideBox icon={<Trophy />} title={t("side.certificate")}>
              {certificate?.status === "APPROVED" ? (
                <>
                  <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3">
                    {lastStage?.cover ? <img src={lastStage.cover} alt="" className="aspect-[4/3] w-[72px] rounded-[10px] object-cover shadow-[0_0_0_3px_#fde68a]" /> : <span />}
                    <span><b className="block text-sm font-extrabold">{lastStage?.courseTitle}</b><small className="text-xs font-semibold text-fg-subtle">{t("side.certificateMeta", { date: shortDate(parseServerDate(certificate.approvedAt), i18n.language) ?? "" })}</small></span>
                  </div>
                  <Link to="/my-learning?tab=certificates" className="tactile mt-3.5 flex h-12 w-full items-center justify-center rounded-[14px] bg-brand text-[15px] font-extrabold text-on-brand">{t("next.certificate")}</Link>
                </>
              ) : (
                <p className="text-[12.5px] font-semibold text-fg-muted">{t("side.certificatePending")}</p>
              )}
            </SideBox>
          ) : null}
          <SideBox icon={<Layers />} title={t("side.facts")}>
            <div className="flex flex-col gap-2.5">
              <Kv icon={<Layers />} label={t("side.lessons")} value={t("side.lessonsValue", { lessons: total, stages: phases?.length ?? stages.length })} />
              <Kv icon={<Clock />} label={mode === "completed" ? t("side.studied") : open ? t("side.left") : t("side.total")} value={t("facts.hoursLeft", { hours: mode === "completed" ? Math.max(1, Math.round(minutesOf(stages) / 60)) : hoursLeft })} />
              <Kv icon={<Target />} label={t("side.finish")} value={(mode === "completed" ? completedAt : finishDate) ?? "—"} />
              <Kv
                icon={<ShoppingCart />}
                label={t("side.courses")}
                value={locked.length ? t("side.ownedSome", { owned: new Set(stages.filter((s) => s.entitled).map((s) => s.courseId)).size, total: new Set(stages.map((s) => s.courseId)).size }) : t("side.owned", { owned: new Set(stages.map((s) => s.courseId)).size, total: new Set(stages.map((s) => s.courseId)).size })}
              />
            </div>
          </SideBox>
          {open ? (
            <SideBox>
              <button type="button" onClick={onDrop} className="-mx-2 flex min-h-10 items-center gap-2 rounded-sm px-2 text-[13px] font-bold text-bad hover:bg-bad-subtle [&_svg]:size-[15px]"><Trash />{t("side.drop")}</button>
            </SideBox>
          ) : null}
        </div>
      </div>
    </>
  );
}

// ----------------------------------------------------------------- pieces shared with the draft and empty views

export function SceneHeader({ eyebrow, icon, amber, title, goal, actions }: { eyebrow: string; icon: ReactNode; amber?: boolean; title: [string, string]; goal: string; actions?: ReactNode }) {
  return (
    <div className="absolute inset-x-8 top-[26px] flex items-start gap-5 max-sm:inset-x-4">
      <div className="min-w-0">
        <span className={cn("inline-flex items-center gap-2 text-xs font-extrabold tracking-[.08em] [&_svg]:size-3.5", amber ? "text-[#fde68a]" : "text-[#d9f99d]")}>{icon}{eyebrow}</span>
        <h1 className="mt-2.5 text-[34px] font-extrabold leading-[1.12] tracking-[-.03em] max-sm:text-2xl">
          {title[0]} {title[1] ? <em className="not-italic text-pop">{title[1]}</em> : null}
        </h1>
        {goal ? <p className="mt-1.5 line-clamp-2 max-w-[640px] text-sm font-semibold leading-normal text-white/70">{goal}</p> : null}
      </div>
      <span className="flex-1" />
      {actions ? <span className="flex gap-2">{actions}</span> : null}
    </div>
  );
}

export function SceneFacts({ facts }: { facts: [string, string][] }) {
  return (
    <div className="absolute left-8 top-[206px] flex gap-2 max-lg:hidden">
      {facts.map(([value, label], i) => (
        <div key={i} className="pscene-fact min-w-[104px] rounded-2xl bg-[rgba(11,10,36,.55)] px-3.5 py-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)] backdrop-blur-md" style={{ animationDelay: `${i * 0.08}s` }}>
          <b className="block text-[22px] font-extrabold leading-none tracking-[-.02em]">{value}</b>
          <small className="mt-1.5 block text-[11.5px] font-bold leading-none text-white/60">{label}</small>
        </div>
      ))}
    </div>
  );
}

export function NextCard({ k, hint, covers, title, meta, action, secondary, inline = false }: { k: string; hint: string; covers: (string | null)[]; title: string; meta: string; action: ReactNode; secondary?: ReactNode; inline?: boolean }) {
  return (
    <div className={inline ? "flex flex-col gap-3 rounded-xl bg-surface p-3.5 text-fg shadow-sm" : "pscene-card absolute bottom-[26px] left-8 flex w-[340px] flex-col gap-3 rounded-[20px] bg-white/95 p-3.5 text-fg shadow-[0_24px_50px_rgba(0,0,0,.45)] max-sm:inset-x-4 max-sm:w-auto"}>
      <span className="flex items-center justify-between text-[11px] font-extrabold tracking-[.08em] text-brand">
        {k}
        <span className="font-bold tracking-normal text-fg-subtle">{hint}</span>
      </span>
      <span className="grid grid-cols-[80px_minmax(0,1fr)] items-center gap-3">
        <span className="relative h-[50px] w-20">
          {covers.slice(0, 2).map((src, i) =>
            src ? (
              <img
                key={i}
                src={src}
                alt=""
                className={cn("absolute aspect-[16/10] rounded-[10px] object-cover", covers.length > 1 ? (i ? "bottom-0 right-0 w-[62px] rotate-[5deg] shadow-[0_0_0_2px_#fff]" : "left-0 top-0 w-[62px] -rotate-6") : "inset-0 size-full")}
              />
            ) : <span key={i} className="absolute inset-0 rounded-[10px] bg-soft" />,
          )}
        </span>
        <span className="min-w-0">
          <b className="block truncate text-[15px] font-extrabold leading-snug">{title}</b>
          <span className="line-clamp-2 text-xs font-semibold text-fg-subtle">{meta}</span>
        </span>
      </span>
      {action}
      {secondary}
    </div>
  );
}

function SideBox({ icon, title, link, className, children }: { icon?: ReactNode; title?: string; link?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-[22px] bg-surface p-[18px] shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]", className)}>
      {title ? (
        <h2 className="mb-3 flex items-center gap-2 text-[14.5px] font-extrabold leading-normal [&_svg]:size-4 [&_svg]:text-brand">
          {icon}
          {title}
          <span className="flex-1" />
          {link}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

function Kv({ icon, label, value, strong }: { icon?: ReactNode; label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5 text-[13px] font-semibold text-fg-muted [&_svg]:size-[15px] [&_svg]:text-brand", strong && "font-bold text-fg")}>
      {icon}
      <span className="min-w-0 truncate">{label}</span>
      <b className="ml-auto whitespace-nowrap font-extrabold text-fg">{value}</b>
    </div>
  );
}


