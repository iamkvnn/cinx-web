import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronDown, ChevronsLeft, Clapperboard, FileText, ListChecks, Pencil, Sparkles, Undo2, Video } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentChat, MaterialsPanel, OutlinePlanCard, PracticePanel, useAssistantTurn, usePendingAction, type TurnCard, type TurnView } from "@/features/assistant";
import { useMyOwlOutfit } from "@/features/owl";
import { isPreviewFrame, previewProposal } from "@/shared/config/preview";
import { serverTime } from "@/shared/lib/server-date";
import { cn } from "@/shared/lib/utils";
import { OwlAvatar as BareOwl, type OwlState } from "@/shared/ui/learn/OwlAvatar";
import { useEditor } from "../editor/editor-context";
import { IconButton } from "../editor/ui/Tip";
import { missingIds } from "../editor/editor-model";
import type { AssistantCardReply } from "@/shared/types";
import { useAiBuilds, useLessonDraft } from "../lesson-ai/queries";
import { ArtifactLayer } from "./ArtifactPanel";
import { BuildFlow, TurnCards } from "./Cards";
import { useRestoreDraft } from "./restore";
import { useCompanion } from "./store";
import { useAskFromRoute } from "./style/use-ask-from-route";
import { hhmm } from "./time";

/** The user's owl, dressed as in the chat (`AgentChat`). */
function OwlAvatar({ size, state }: { size: number; state?: OwlState }) {
  const outfit = useMyOwlOutfit();
  return <BareOwl size={size} state={state} outfit={outfit} />;
}

const MIN_W = 360;
const MAX_W = 680;
const SESSION_KEY = "cinx.companion.session";

/** What a preview frame's flags say the conversation looks like: its fixture session (`dev/fixtures/assistant-companion.ts`). */
function previewSession(): string | null {
  if (!import.meta.env.DEV || !isPreviewFrame()) return null;
  const state = ["style-options", "style-changed", "done", "building", "permit", "draft", "writing", "course", "plan", "q2", "ask"].find((s) => previewProposal(`co-${s}`));
  return state ? `s-co-${state}` : null;
}

function storedSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function forgetSession(key: string) {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // nothing was kept
  }
}

const cards = (turns: TurnView[]) => turns.flatMap((turn) => turn.cards.map((card) => ({ turn, card })));
const last = <T,>(list: T[]) => list[list.length - 1];

/** What the thread says CozX is doing or waits for: the status line, the rail's ring and dot, and the writing progress. */
function useSignals(turns: TurnView[], running: boolean, courseId: string, lessonId: string | undefined) {
  const { t } = useTranslation("studio");
  const permit = useCompanion((s) => s.permit);
  const builds = useAiBuilds(courseId, lessonId ?? "", Boolean(lessonId));
  const lastTurn = last(turns);
  const lastAction = lastTurn?.actions.find((a) => a.type === "course.add_outline");
  const pending = usePendingAction(lastAction?.id ?? "", Boolean(lastAction)).data?.status === "PENDING";

  // CozX writes a first draft: its todo card with a running item, in a turn that also holds the draft being written
  const all = cards(turns);
  const todo = last(all.filter((c) => c.card.kind === "todo"));
  const drafting = Boolean(todo && todo.turn.cards.some((c) => c.kind === "artifact" && c.data.status === "DRAFTING"));
  const items = todo?.card.kind === "todo" ? todo.card.data.items : [];
  // the draft itself says how far the job is (scenes written of scenes planned); a todo card is the fallback
  const draft = useLessonDraft(courseId, lessonId ?? "", Boolean(lessonId)).data;
  const writing = draft?.status === "DRAFTING" && draft.progress
    ? draft.progress
    : drafting && items.some((i) => i.state === "doing") ? { done: items.filter((i) => i.state === "done").length, total: items.length } : null;

  const build = builds.data?.builds.find((b) => b.status === "QUEUED" || b.status === "RUNNING");
  const asked = lastTurn && lastTurn.phase === "done" ? lastTurn.cards.at(-1) : undefined;
  const answered = turns.length > 0 && turns.at(-1) === lastTurn && lastTurn.phase === "done";
  const waitsQuestion = answered && lastTurn.cards.some((c) => c.kind === "question" || c.kind === "outline" || c.kind === "style_options") && !(asked?.kind === "todo" || asked?.kind === "artifact");
  const permission = lastTurn?.cards.find((c): c is Extract<TurnCard, { kind: "permission" }> => c.kind === "permission");
  const since = lastTurn?.createdAt ? serverTime(lastTurn.createdAt) - 2000 : 0;
  const waitsPermit = answered && Boolean(permission) && !builds.data?.builds.some((b) => b.draftId === permission?.data.draftId && serverTime(b.createdAt) >= since);
  const wait = waitsQuestion || waitsPermit || (answered && pending) || permit !== null;

  const status = writing
    ? { text: t("companion.status.writing", { n: Math.max(1, writing.done), total: writing.total }), tone: "work" as const }
    : build ? { text: t("companion.status.building", { percent: build.percent }), tone: "work" as const }
    : running ? { text: t("companion.status.working"), tone: "work" as const }
    : wait ? { text: t("companion.status.waiting"), tone: "wait" as const }
    : { text: t("companion.status.ready"), tone: "idle" as const };
  const value = writing ? writing.done / Math.max(1, writing.total) : build ? build.percent / 100 : null;
  return { status, writing, value, wait, working: status.tone === "work" };
}

/** What CozX changed in this course, newest first: the list Claude Code keeps of edited files. */
function ChangesTray({ turns, lessonId, courseId }: { turns: TurnView[]; lessonId: string | undefined; courseId: string }) {
  const { t, i18n } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const restore = useRestoreDraft();
  const builds = useAiBuilds(courseId, lessonId ?? "", Boolean(lessonId));
  const attached = builds.data?.builds.find((b) => b.status === "ATTACHED");
  const rows = [
    attached ? { key: `b-${attached.id}`, icon: Clapperboard, text: t("companion.changes.attached"), when: hhmm(attached.finishedAt ?? attached.createdAt, i18n.language), undo: undefined } : null,
    ...cards(turns).map(({ turn, card }) => {
      if (card.kind === "draft_change") return { key: `c-${card.data.draftId}-${card.data.version}`, icon: Pencil, text: card.data.summary, when: hhmm(turn.createdAt, i18n.language), undo: () => void restore(card.data.draftId, card.data.version - 1) };
      if (card.kind === "artifact" && card.data.status === "OPEN") return { key: `a-${card.data.draftId}`, icon: Sparkles, text: t("companion.changes.drafted", { count: card.data.sceneCount }), when: hhmm(turn.createdAt, i18n.language), undo: undefined };
      return null;
    }).reverse(),
  ].filter((r): r is NonNullable<typeof r> => r !== null);
  if (rows.length === 0) return null;
  return (
    <div className="mb-2 overflow-hidden rounded-xl bg-canvas ring-1 ring-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 w-full items-center gap-2 px-3 text-left text-xs font-bold text-fg hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40">
        <span aria-hidden className="grid size-5 place-items-center rounded-md bg-ok-subtle text-ok-strong [&_svg]:size-3"><Pencil /></span>
        <span className="min-w-0 flex-1">{t("companion.changes.title", { count: rows.length })}</span>
        <span className="font-semibold text-fg-subtle">{t("companion.changes.lesson")}</span>
        <ChevronDown aria-hidden className={cn("size-3.5 text-fg-subtle transition-transform duration-fast", open && "rotate-180")} />
      </button>
      {open ? (
        <ul className="m-0 flex list-none flex-col p-0 pb-1">
          {rows.map((row) => (
            <li key={row.key} className="flex min-h-9 items-center gap-2.5 px-3 text-xs">
              <row.icon aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
              <span className="min-w-0 flex-1 truncate text-fg">{row.text}</span>
              <span className="shrink-0 tabular-nums text-fg-subtle">{row.when}</span>
              {row.undo ? <IconButton label={t("companion.changes.undo")} icon={Undo2} onClick={row.undo} className="size-7 [&_svg]:size-3.5" /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** The folded column: CozX's face, a ring while it works, a dot when it waits on you, and the readiness ring. */
function Rail({ ready, signals, onOpen }: { ready: { done: number; total: number }; signals: ReturnType<typeof useSignals>; onOpen: (tab: "chat" | "check") => void }) {
  const { t } = useTranslation("studio");
  const { working, value, wait } = signals;
  const ring = ready.total ? ready.done / ready.total : 0;
  return (
    <div className="flex h-full flex-col items-center gap-3 py-3">
      <IconButton label={t("companion.expand")} keys="]" icon={ChevronsLeft} onClick={() => onOpen("chat")} side="left" />
      <button type="button" onClick={() => onOpen("chat")} aria-label={t("companion.title")} className="relative grid size-11 place-items-center rounded-full bg-surface shadow-sm ring-1 ring-line transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
        {working && value !== null ? (
          <svg aria-hidden viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
            <circle cx="22" cy="22" r="20" fill="none" strokeWidth="3" className="stroke-soft" />
            <circle cx="22" cy="22" r="20" fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-brand transition-[stroke-dashoffset] duration-slow" strokeDasharray={125.7} strokeDashoffset={125.7 * (1 - value)} />
          </svg>
        ) : null}
        <OwlAvatar size={30} />
        {wait ? <span aria-hidden className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-pop ring-2 ring-surface animate-badge-pop" /> : null}
      </button>
      {working && value !== null ? <span className="text-xs font-bold tabular-nums text-brand">{Math.round(value * 100)}%</span> : wait ? <span className="max-w-12 text-center text-xs font-bold leading-tight text-warn-strong">{t("companion.railWait")}</span> : null}
      <span aria-hidden className="h-px w-8 bg-line" />
      <button type="button" onClick={() => onOpen("check")} aria-label={t("companion.tabs.check")} className="relative grid size-11 place-items-center rounded-full text-xs font-extrabold tabular-nums text-fg hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
        <svg aria-hidden viewBox="0 0 44 44" className="absolute inset-1 -rotate-90">
          <circle cx="22" cy="22" r="18" fill="none" strokeWidth="3.5" className="stroke-soft" />
          <circle cx="22" cy="22" r="18" fill="none" strokeWidth="3.5" strokeLinecap="round" className="stroke-brand" strokeDasharray={113.1} strokeDashoffset={113.1 * (1 - ring)} />
        </svg>
        {ready.done}/{ready.total}
      </button>
    </div>
  );
}

function Tabs({ ready, wait }: { ready: { done: number; total: number }; wait: boolean }) {
  const { t } = useTranslation("studio");
  const tab = useCompanion((s) => s.tab);
  const set = useCompanion((s) => s.set);
  const tabs: { key: "chat" | "files" | "check"; label: ReactNode }[] = [
    { key: "chat", label: <>{t("companion.tabs.chat")}{wait && tab !== "chat" ? <span aria-hidden className="size-1.5 rounded-full bg-pop" /> : null}</> },
    { key: "files", label: t("companion.tabs.files") },
    { key: "check", label: <>{t("companion.tabs.check")}<span className="tabular-nums text-fg-subtle">{ready.done}/{ready.total}</span></> },
  ];
  return (
    <div role="tablist" aria-label={t("companion.title")} className="mx-3 mb-2 flex shrink-0 gap-1 rounded-lg bg-canvas p-1">
      {tabs.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={tab === item.key}
          onClick={() => set({ tab: item.key, width: Math.min(useCompanion.getState().width, 460) })}
          className={cn("inline-flex h-7 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", tab === item.key ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg")}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** The thread's empty state: what CozX does, and three things to start with, drawn from this course. */
function Start({ onAsk }: { onAsk: (text: string, lessonId?: string) => void }) {
  const { t } = useTranslation("studio");
  const { lessons, readiness, openLesson } = useEditor();
  const missing = missingIds(readiness);
  const video = lessons.find((l) => l.type === "VIDEO" && missing.has(l.id));
  const reading = lessons.find((l) => l.type === "ARTICLE" && missing.has(l.id));
  const asks: { icon: typeof Video; title: string; text: string; go: () => void }[] = [
    ...(video ? [{ icon: Video, title: t("companion.start.video"), text: t("companion.start.videoText", { title: video.title, chapter: video.sectionTitle }), go: () => { openLesson(video.id); onAsk(t("companion.ask.video", { title: video.title }), video.id); } }] : []),
    { icon: ListChecks, title: t("companion.start.chapter"), text: t("companion.start.chapterText"), go: () => onAsk(t("companion.ask.chapter")) },
    ...(reading ? [{ icon: FileText, title: t("companion.start.reading"), text: t("companion.start.readingText", { title: reading.title }), go: () => { openLesson(reading.id); onAsk(t("companion.ask.reading", { title: reading.title }), reading.id); } }] : []),
  ];
  return (
    <div className="my-auto flex flex-col items-center gap-2 py-4 text-center">
      <OwlAvatar size={56} />
      <b className="mt-1 text-lg font-extrabold">{t("companion.start.title")}</b>
      <p className="m-0 max-w-80 text-sm leading-relaxed text-fg-muted">{t("companion.start.text")}</p>
      <div className="mt-3 flex w-full flex-col gap-2 text-left">
        {asks.map((ask) => (
          <button key={ask.title} type="button" onClick={ask.go} className="group flex items-start gap-3 text-left rounded-xl bg-surface px-3.5 py-3 shadow-xs ring-1 ring-line transition-[box-shadow,background-color] duration-fast hover:bg-canvas hover:ring-brand/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-ai-subtle text-ai [&_svg]:size-4"><ask.icon /></span>
            <span className="min-w-0 flex-1">
              <b className="block text-sm font-bold text-fg">{ask.title}</b>
              <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-fg-muted">{ask.text}</span>
            </span>
            <ArrowRight aria-hidden className="mt-1 size-4 shrink-0 text-fg-subtle transition-transform duration-fast group-hover:translate-x-0.5 group-hover:text-brand" />
          </button>
        ))}
      </div>
    </div>
  );
}

interface PanelProps {
  courseId: string;
  lessonId: string | undefined;
  pageName: string;
  check: ReactNode;
  ready: { done: number; total: number };
  turn: ReturnType<typeof useAssistantTurn>;
  signals: ReturnType<typeof useSignals>;
  ctxRef: { current: { courseId: string; lessonId: string | undefined } };
  onClose: () => void;
  phone?: boolean;
}

/** CozX's panel: the one assistant's chat (history, policy, quota, composer) with the course editor's cards and tabs. */
function Panel({ courseId, lessonId, pageName, check, ready, turn, signals, ctxRef, onClose, phone }: PanelProps) {
  const { t } = useTranslation("studio");
  const tab = useCompanion((s) => s.tab);
  const prefill = useCompanion((s) => s.prefill);
  const permit = useCompanion((s) => s.permit);
  const [ask, setAsk] = useState<{ id: number; text: string } | null>(null);
  const send = (text: string, card?: AssistantCardReply) => void turn.send(text, undefined, undefined, true, card);
  return (
    <AgentChat
      turn={turn}
      placement="instructor_course"
      pageName={pageName}
      quickAsks={[]}
      dismiss={phone ? "close" : "collapse"}
      onClose={onClose}
      ask={ask}
      prefill={prefill}
      autoFocus
      companion={{
        status: signals.status,
        tabs: <Tabs ready={ready} wait={signals.wait} />,
        pane: tab === "check" ? (
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">{check}</div>
        ) : tab === "files" ? (
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 scrollbar-thin"><MaterialsPanel courseId={courseId} /><PracticePanel courseId={courseId} /></div>
        ) : undefined,
        empty: (
          <Start onAsk={(text, lesson) => {
            // the question is about the lesson just opened, which the page context reads only after the editor re-renders
            ctxRef.current = { courseId, lessonId: lesson ?? lessonId };
            setAsk({ id: Date.now(), text });
          }} />
        ),
        workingPlaceholder: t("companion.composerWorking"),
        turnCards: (item, index) => (
          <TurnCards courseId={courseId} turn={item} later={turn.turns.slice(index + 1)} all={turn.turns} running={turn.running} onAnswer={send} onStop={turn.stop} />
        ),
        renderAction: (action) =>
          action.type === "course.add_outline" ? <OutlinePlanCard key={action.id} action={action} onRevise={(title) => useCompanion.getState().ask(t("companion.reviseQuote", { title }))} /> : undefined,
        tail: permit ? <BuildFlow key={permit.id} courseId={courseId} permission={permit} since={new Date(permit.id).toISOString()} local /> : null,
        aboveComposer: <ChangesTray turns={turn.turns} lessonId={lessonId} courseId={courseId} />,
      }}
    />
  );
}

/** The phone's sheet: modal over the page, which turns inert behind it; Escape or the scrim closes it. */
function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation("studio");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // everything else on the body (the app and its portaled bars) goes inert while the sheet is up
    const others = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.contains(box.current));
    others.forEach((el) => (el.inert = true));
    box.current?.querySelector<HTMLElement>("button, textarea")?.focus();
    const esc = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      others.forEach((el) => (el.inert = false));
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={t("companion.title")} className="fixed inset-0 z-overlay">
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-scrim/40" />
      <div ref={box} className="absolute inset-x-0 bottom-0 flex h-[86dvh] flex-col overflow-hidden rounded-t-2xl bg-surface shadow-xl animate-sheet-up">
        <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line-strong" />
        {children}
      </div>
    </div>
  );
}

interface CompanionColumnProps {
  courseId: string;
  /** the open lesson, which the conversation is about */
  lessonId: string | undefined;
  lessonTitle: string | undefined;
  courseTitle: string;
  /** the readiness checklist, the column's second tab */
  check: ReactNode;
  /** the readiness rail's count, drawn on the folded column and the tab */
  ready: { done: number; total: number };
  narrow: boolean;
  overlay?: boolean;
  /** x where the draft column starts, right of the lesson tree */
  artLeft?: number;
}

/**
 * CozX as a column of the course editor, beside the lesson, holding the readiness checklist as another tab, on the real
 * assistant turn: placement `instructor_course`, the open lesson as the page. Folds to a rail; a bottom sheet on a phone.
 */
export function CompanionColumn({ courseId, lessonId, lessonTitle, courseTitle, check, ready, narrow, overlay, artLeft = 0 }: CompanionColumnProps) {
  const { t } = useTranslation("studio");
  const open = useCompanion((s) => s.open);
  const width = useCompanion((s) => s.width);
  const set = useCompanion((s) => s.set);
  const drag = useRef<{ x: number; w: number } | null>(null);
  const ctxRef = useRef({ courseId, lessonId });
  useEffect(() => {
    ctxRef.current = { courseId, lessonId };
  }, [courseId, lessonId]);
  const turn = useAssistantTurn({
    placement: "instructor_course",
    context: () => ({ courseId: ctxRef.current.courseId, ...(ctxRef.current.lessonId ? { lessonId: ctxRef.current.lessonId } : {}) }),
    origin: "dock",
    // a folded column is not looking: a turn that ends then is announced by a toast
    isVisible: () => useCompanion.getState().open,
  });
  const signals = useSignals(turn.turns, turn.running, courseId, lessonId);
  const { openSession, sessionId } = turn;
  useAskFromRoute();

  // the conversation in progress outlives a reload of the tab; a preview frame starts from its flags instead
  const preview = import.meta.env.DEV && isPreviewFrame();
  const sessionKey = `${SESSION_KEY}.${courseId}`;
  useEffect(() => {
    const id = preview ? previewSession() : storedSession(sessionKey);
    if (id) openSession(id).catch(() => { if (!preview) forgetSession(sessionKey); });
  }, [preview, sessionKey, openSession]);
  const saved = useRef<string | null>(null);
  useEffect(() => {
    if (preview || sessionId === saved.current) return;
    saved.current = sessionId;
    try {
      if (sessionId) window.sessionStorage.setItem(sessionKey, sessionId);
      else window.sessionStorage.removeItem(sessionKey);
    } catch {
      // storage blocked: a reload starts a new conversation
    }
  }, [preview, sessionId, sessionKey]);

  // one writing progress for the panel, the banner and the cards: the draft's own count
  const done = signals.writing?.done;
  const total = signals.writing?.total;
  useEffect(() => {
    useCompanion.setState({ writing: done === undefined || total === undefined ? null : { done, total } });
  }, [done, total]);

  // "]" folds and unfolds the column, as it folded the readiness rail
  useEffect(() => {
    const fold = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || el?.closest("input, textarea, [contenteditable=true], [role=dialog]")) return;
      if (event.code === "BracketRight") useCompanion.getState().set({ open: !useCompanion.getState().open });
    };
    window.addEventListener("keydown", fold);
    return () => window.removeEventListener("keydown", fold);
  }, []);
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, w: width };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    set({ width: Math.max(MIN_W, Math.min(MAX_W, drag.current.w + drag.current.x - e.clientX)) });
  };
  const pageName = lessonTitle ?? courseTitle;
  const panel = (phone: boolean) => (
    <Panel courseId={courseId} lessonId={lessonId} pageName={pageName} check={check} ready={ready} turn={turn} signals={signals} ctxRef={ctxRef} onClose={() => set({ open: false })} phone={phone} />
  );
  const hidesDock = (
    <>
      <ArtifactLayer courseId={courseId} lessonId={lessonId} title={lessonTitle ?? courseTitle} phone={narrow} columnRight={!open ? 84 : overlay ? Math.min(width, 440) + 24 : width + 12} left={artLeft} />
    </>
  );

  if (narrow) {
    return (
      <>
        {hidesDock}
        {open ? (
          createPortal(<Sheet onClose={() => set({ open: false })}>{panel(true)}</Sheet>, document.body)
        ) : (
          <button type="button" data-audit-overlay onClick={() => set({ open: true })} className={cn("fixed bottom-(--fab-bottom) right-4 z-sticky inline-flex h-12 items-center gap-2.5 rounded-full bg-ink pl-1.5 text-sm font-bold text-white shadow-lg", signals.working || signals.wait ? "pr-4" : "pr-1.5")}>
            <span className="relative grid size-9 place-items-center rounded-full bg-surface"><OwlAvatar size={26} />{signals.wait ? <span aria-hidden className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-pop ring-2 ring-ink" /> : null}</span>
            {/* idle, the pill is the owl alone (the old button's size), so it does not sit on the page's last control */}
            {signals.working || signals.wait ? signals.status.text : <span className="sr-only">CozX</span>}
          </button>
        )}
      </>
    );
  }

  if (overlay) {
    // under 1280px the column floats over the lesson instead of squeezing it; the rail keeps its place
    return (
      <div className="relative h-full min-h-0">
        {hidesDock}
        <Rail ready={ready} signals={signals} onOpen={(tab) => set({ open: true, tab })} />
        {open ? (
          <div data-audit-overlay className="fixed bottom-3 right-3 top-17 z-overlay overflow-hidden rounded-xl shadow-lg ring-1 ring-line animate-drawer-in" style={{ width: Math.min(width, 440) }}>
            {panel(false)}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 py-3 pr-3">
      {hidesDock}
      {open ? (
        <>
          <div role="separator" aria-orientation="vertical" aria-label={t("companion.resize")} aria-valuenow={width} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onDoubleClick={() => set({ width: 420 })} className="group absolute inset-y-3 -left-1.5 z-sticky w-3 cursor-col-resize">
            <span aria-hidden className="absolute inset-y-1/3 left-1/2 w-1 -translate-x-1/2 rounded-full bg-line-strong opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
          <div className="min-h-0 w-full overflow-hidden rounded-xl shadow-md ring-1 ring-line">{panel(false)}</div>
        </>
      ) : (
        <div className="w-full"><Rail ready={ready} signals={signals} onOpen={(tab) => set({ open: true, tab })} /></div>
      )}
    </div>
  );
}
