import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link } from "react-router";
import {
  ArrowLeft, ArrowRight, ArrowUp, AtSign, BookOpen, CalendarClock, ChevronDown, ChevronsRight, CirclePlay, Clock, Copy, Lock, SquareTerminal, ThumbsUp,
  KeyRound, MapPin, MessagesSquare, Plus, RefreshCw, RotateCcw, Route, ShieldCheck, Shrink, Sparkles, Square, SquarePen, TriangleAlert, X,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { toApiError } from "@/shared/api/errors";
import { serverDate } from "@/shared/lib/server-date";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { AssistantContextRef, AssistantPlacement, TutorMode } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { Chip } from "@/shared/ui/Chip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Tooltip } from "@/shared/ui/Tooltip";
import { useMyOwlOutfit } from "@/features/owl";
import { OwlAvatar, type OwlCue, type OwlState } from "@/shared/ui/learn/OwlAvatar";
import { useOwlCues, type OwlCueKind } from "@/shared/ui/learn/owl-bus";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import type { ProposedAction } from "@/shared/types";
import { AssistantAnswer } from "../components/AssistantAnswer";
import { MaterialsMenu } from "../instructor/MaterialsMenu";
import { useMaterialUpload } from "../instructor/useMaterialUpload";
import { shortDate } from "../lib";
import { useAcceptAiPolicy, useAssistantCapabilities, useAssistantModels, useAssistantPolicy, useAssistantSessions, useAssistantUsage } from "../queries";
import { BLOCKING_CODES, type TurnView, type useAssistantTurn } from "../useAssistantTurn";
import { variantFor, type QuickAsk } from "./asks";
import { ExcerptBlock } from "./Excerpt";
import { MODEL_KEYS_PATH, ModelPicker } from "./ModelPicker";

type AgentTurn = ReturnType<typeof useAssistantTurn>;

function MaterialCoverage({ turnId, sources }: { turnId?: string; sources: NonNullable<TurnView["materialSources"]> }) {
  const { t } = useTranslation("assistant");
  const [opened, setOpened] = useState(false);
  const passages = useQuery({
    queryKey: ["assistant", "turn-materials", turnId],
    queryFn: ({ signal }) => AssistantApi.getTurnMaterials(turnId!, { signal }),
    // a running turn has not saved its excerpts yet, so an empty answer is asked again on the next open
    enabled: opened && !!turnId,
    staleTime: (query) => (query.state.data?.passages.length ? Infinity : 0),
  });
  const byFile = new Map<string, { title: string; total: number | null; parts: Map<number, string | null> }>();
  for (const source of sources) {
    const file = byFile.get(source.id) ?? { title: source.file, total: source.total, parts: new Map<number, string | null>() };
    file.parts.set(source.segment, source.locator);
    byFile.set(source.id, file);
  }
  return (
    <div className="grid gap-1 text-xs text-fg-muted">
      {Array.from(byFile, ([id, file]) => (
        <details key={id} className="rounded-lg bg-soft p-2" onToggle={(event) => { if (event.currentTarget.open) setOpened(true); }}>
          <summary className="cursor-pointer break-words">
            {file.title} · {file.total
              ? t("agent.segments", { used: file.parts.size, total: file.total })
              : t("agent.sources")}
          </summary>
          {file.total && file.parts.size < file.total ? <p>{t("agent.partialSource")}</p> : null}
          {passages.isFetching && !passages.data ? <p role="status">{t("agent.sourceLoading")}</p> : null}
          {passages.isError || (passages.data && !passages.data.passages.length) ? <p>{t("agent.sourceUnavailable")}</p> : null}
          <ul className="m-0 mt-1 grid max-h-72 list-none grid-cols-[minmax(0,1fr)] gap-1 overflow-y-auto p-0 scrollbar-thin">
            {Array.from(file.parts).sort(([a], [b]) => a - b).map(([segment, locator]) => {
              const text = passages.data?.passages.find((passage) => passage.id === id && passage.segment === segment)?.text;
              return (
                <li key={segment}>
                  {text ? (
                    <details>
                      <summary className="flex cursor-pointer gap-2">
                        <b className="shrink-0 tabular-nums text-fg">{locator ?? segment}</b>
                        <span className="min-w-0 truncate">{text}</span>
                      </summary>
                      <p className="m-0 mt-1 whitespace-pre-wrap break-words rounded-sm bg-surface p-2 text-fg">{text}</p>
                    </details>
                  ) : <b className="tabular-nums">{locator ?? segment}</b>}
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </div>
  );
}

const ATTACH_ICON = { lesson: CirclePlay, course: BookOpen, learning_path: Route, study_plan: CalendarClock, lab_excerpt: SquareTerminal } as const;
// the page plus two attachments: a self-hosted model's window is small, so each question stays focused
const MAX_ATTACHMENTS = 2;
// the strip offers "Tóm gọn" from here; the server compacts by itself at 85%
const DEFAULT_WARN_AT = 0.75;
// the panel's menus match its small type
const MENU = "min-w-56 p-1";
const MENU_ITEM = "px-2 py-1.5 text-xs font-semibold [&_svg]:size-3.5 [&_svg]:text-fg-subtle";

function IconAction({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  return (
    <Tooltip content={label}>
      <Button type="button" variant="ghost" size="iconSm" aria-label={label} onClick={onClick}>{children}</Button>
    </Tooltip>
  );
}

/**
 * A closing menu hands focus back to its trigger without scrolling: Radix's own return calls `focus()` plainly, which
 * scrolls the page (and a preview board's scaled frame) to the trigger. The panel never moves the page. After a picked
 * item the target is the composer, where the next step is typed; the trigger's tooltip would otherwise open over it.
 */
function returnFocus(event: Event, target: HTMLElement | null) {
  event.preventDefault();
  target?.focus({ preventScroll: true });
}

/** How full the model's context window is, as Claude Code shows it; its menu compacts or starts afresh. */
function ContextMeter({ tokens, limit, composer, onCompact, onNew }: { tokens: number; limit: number; composer: RefObject<HTMLTextAreaElement | null>; onCompact: () => void; onNew: () => void }) {
  const { t } = useTranslation("assistant");
  const trigger = useRef<HTMLButtonElement>(null);
  const picked = useRef(false);
  const pct = Math.min(100, Math.round((tokens / Math.max(1, limit)) * 100));
  const r = 7;
  const c = 2 * Math.PI * r;
  const tone = pct >= 90 ? "text-bad" : pct >= 70 ? "text-warn" : "text-ai";
  // rounded down, so a 32,768-token window reads 32k
  const k = (n: number) => (n >= 1000 ? `${Math.floor(n / 1000)}k` : String(n));
  return (
    <DropdownMenu>
      <Tooltip content={t("agent.contextTip", { used: k(tokens), limit: k(limit) })}>
        <DropdownMenuTrigger asChild>
          <Button ref={trigger} type="button" variant="ghost" size="sm" aria-label={t("agent.contextMeter", { pct })} className="h-7 shrink-0 gap-1 px-1.5 text-xs font-semibold tabular-nums text-fg-subtle">
            <svg viewBox="0 0 18 18" aria-hidden className={cn("size-4 -rotate-90", tone)}>
              <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.5" />
              <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} />
            </svg>
            {pct}%
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="end" className={MENU} onCloseAutoFocus={(e) => { returnFocus(e, picked.current ? composer.current : trigger.current); picked.current = false; }}>
        <DropdownMenuItem className={MENU_ITEM} onSelect={() => { picked.current = true; onCompact(); }}><Shrink aria-hidden />{t("agent.compact")}</DropdownMenuItem>
        <DropdownMenuItem className={MENU_ITEM} onSelect={() => { picked.current = true; onNew(); }}><SquarePen aria-hidden />{t("agent.startNew")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** What is left of the month's CozX credits, under the composer so it is not read as the context meter; the numbers and the refresh date are in its tip. */
function CreditMeter({ left, limit, resetsAt }: { left: number; limit: number; resetsAt?: string | null }) {
  const { t } = useTranslation("assistant");
  const pct = Math.max(0, Math.min(100, Math.round((left / Math.max(1, limit)) * 100)));
  const r = 7;
  const c = 2 * Math.PI * r;
  const tone = pct <= 10 ? "text-bad" : pct <= 30 ? "text-warn" : "text-ai";
  return (
    <Tooltip content={t("agent.creditTip", { left, limit, date: shortDate(resetsAt) })}>
      <Button type="button" variant="ghost" size="sm" aria-label={t("agent.creditMeter", { pct })} className="h-7 shrink-0 gap-1 px-1.5 text-xs font-semibold tabular-nums text-fg-subtle">
        <svg viewBox="0 0 18 18" aria-hidden className={cn("size-4 -rotate-90", tone)}>
          <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.5" />
          <circle cx="9" cy="9" r={r} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} />
        </svg>
        {t("agent.creditShort", { pct })}
      </Button>
    </Tooltip>
  );
}

/** A context item in the composer: small and quiet, so the text field keeps the room. */
function ContextPill({ icon: Icon, label, removeLabel, onRemove }: { icon: LucideIcon; label: string; removeLabel: string; onRemove: () => void }) {
  return (
    <span title={label} className="inline-flex h-6 min-w-14 max-w-36 shrink items-center gap-1 rounded-full bg-soft pl-2 text-xs font-semibold text-fg-muted">
      <Icon aria-hidden className="size-3 shrink-0 text-ai" />
      <span className="truncate">{label}</span>
      <Button type="button" variant="ghost" aria-label={removeLabel} onClick={onRemove} className="-my-0.5 size-6 min-h-0 shrink-0 rounded-full p-0 [&_svg]:size-3"><X /></Button>
    </span>
  );
}

// the request itself was turned down, so sending it again unchanged fails the same way
const REJECTED = new Set(["VALIDATION_FAILED", "MODE_NOT_ALLOWED"]);

/** A refusal or failure inside the thread: what happened, and the one thing to do about it. */
function Notice({ tone, icon: Icon, title, text, action }: { tone: "warn" | "bad"; icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cn("flex gap-3 rounded-xl p-3.5 ring-1", tone === "bad" ? "bg-bad-subtle ring-bad/25" : "bg-warn-subtle ring-warn/30")}>
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone === "bad" ? "text-bad-strong" : "text-warn-strong")} />
      <div className="flex min-w-0 flex-col gap-1.5">
        <b className="text-sm font-extrabold">{title}</b>
        {text ? <p className="m-0 text-xs leading-relaxed text-fg-muted">{text}</p> : null}
        {action}
      </div>
    </div>
  );
}

/**
 * What the course editor's column swaps into the chat (`features/instructor/companion`): its own status line, tab strip,
 * empty state and cards. Policy, quota, history, failures and the composer stay this panel's.
 */
export interface AgentChatCompanion {
  status?: { text: string; tone: "work" | "wait" | "idle" };
  /** the thread's empty state, in place of the greeting and its quick asks */
  empty?: ReactNode;
  /** the cards a turn drew, after its words */
  turnCards?: (turn: TurnView, index: number) => ReactNode;
  /** a page draws some proposals itself; `undefined` leaves the default card */
  renderAction?: (action: ProposedAction) => ReactNode | undefined;
  /** after the last turn: cards that belong to no turn */
  tail?: ReactNode;
  /** A fresh panel request should leave history and reveal its permission card. */
  tailRequestId?: number;
  /** over the composer: what CozX changed in this course */
  aboveComposer?: ReactNode;
  /** the composer's hint while a turn runs */
  workingPlaceholder?: string;
}

const PREFILL_FRESH_MS = 3000;

interface AgentChatProps {
  turn: AgentTurn;
  placement: AssistantPlacement;
  /** The page chip's label: the page the next question carries. */
  pageName: string;
  quickAsks: QuickAsk[];
  /** What "@" may attach on this page. */
  attachable?: AssistantContextRef[];
  dismiss: "collapse" | "close";
  onClose: () => void;
  onSeek?: (seconds: number) => void;
  onOpenQnA?: () => void;
  /** A question sent from the page; a new id sends it. */
  ask?: { id: number; text: string } | null;
  /** A lab excerpt from the page; a new id puts it in the composer (replacing the last one) without sending. */
  attach?: { id: number; ref: AssistantContextRef } | null;
  /** Another conversation picked from history; the workspace opens its draft instead of loading it here. */
  onPickSession?: (id: string) => void;
  onNewSession?: () => void;
  /** An instructor's course: the materials and practice tabs under the header. */
  courseId?: string;
  scopeId?: string;
  autoFocus?: boolean;
  /** Text put in the composer without sending (the workspace's "Hỏi trợ lý về …"); a new id puts it again. */
  prefill?: { id: number; text: string } | null;
  companion?: AgentChatCompanion;
}

/**
 * The one assistant's panel (ui-spec "Agent chat panel"): answers without bubbles, the work folded to one line,
 * approvals decided in the thread, history, and a composer that carries the page plus at most two attached items
 * and shows how full the model's context is.
 */
export function AgentChat({
  turn, placement, pageName, quickAsks, attachable = [], dismiss, onClose, onSeek, onOpenQnA, ask, attach, onPickSession, onNewSession, courseId, scopeId, autoFocus,
  prefill, companion,
}: AgentChatProps) {
  const { t } = useTranslation("assistant");
  const addToast = useToastStore((s) => s.addToast);
  const variant = variantFor(placement);
  // an instructor in a course can also give CozX files of their own through "@"
  const instructorFiles = placement === "instructor_course" && Boolean(courseId);
  const materialUpload = useMaterialUpload(instructorFiles ? courseId : undefined);
  const capabilities = useAssistantCapabilities(placement);
  const policy = useAssistantPolicy();
  const acceptPolicy = useAcceptAiPolicy();
  const usage = useAssistantUsage(true, placement);
  const [history, setHistory] = useState(false);
  const [lastRequest, setLastRequest] = useState(companion?.tailRequestId);
  if (lastRequest !== companion?.tailRequestId) {
    setLastRequest(companion?.tailRequestId);
    if (companion?.tailRequestId) setHistory(false);
  }
  const sessions = useAssistantSessions(history, placement, courseId, scopeId);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<TutorMode | null>(null);
  const [pageOn, setPageOn] = useState(true);
  const [attached, setAttached] = useState<AssistantContextRef[]>([]);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // the model the learner picked and has not sent yet; a turn's `session` event takes over from it
  const [picked, setPicked] = useState<string | null>(null);
  // the persona of a past conversation opened from another panel (learner and instructor have their own agents)
  const [foreign, setForeign] = useState<string | null>(null);
  // the reasoning level picked for the next message, on the model picked; a new model starts from its own level
  const [effort, setEffort] = useState<string | null>(null);
  const [modelSeen, setModelSeen] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const attachPicked = useRef(false);
  const attachTrigger = useRef<HTMLButtonElement>(null);
  const lastAsk = useRef<number | null>(null);

  const outfit = useMyOwlOutfit();
  // which owl a cue went to (the greeting's or the header's), so it never replays on the other one
  const greetsNow = useRef(false);
  const [cued, setCued] = useState<{ cue: OwlCue; greeting: boolean } | null>(null);
  useOwlCues(useCallback((kind: OwlCueKind) => setCued((c) => ({ cue: { kind, id: (c?.cue.id ?? 0) + 1 }, greeting: greetsNow.current })), []));

  const last = turn.turns[turn.turns.length - 1];
  // the owl reads while a tool step runs and writes once the answer streams in
  const owlState: OwlState = !turn.running ? "idle" : last?.steps.some((s) => s.status === "run") ? "reading" : last?.text ? "writing" : "thinking";
  const policyAccepted = policy.data?.accepted ?? capabilities.data?.policyAccepted;
  const needsPolicy = policyAccepted === false || turn.blocked?.code === "AI_POLICY_NOT_ACCEPTED";
  const offered = new Set(capabilities.data?.capabilities.map((c) => c.id) ?? []);
  const asks = quickAsks.filter((q) => offered.has(q.capability));
  const models = useAssistantModels(policyAccepted === true).data;
  const showPicker = Boolean(models && (models.items.length > 1 || models.keysAvailable));
  // what the last turn ran on, else the server's default; a pick not sent yet comes first
  const serverModel = last?.model?.ref ?? models?.selected ?? "auto";
  const modelRef = picked ?? serverModel;
  const ownKey = models?.items.find((m) => m.ref === modelRef)?.source === "own_key";
  const blockedRaw = turn.blocked && turn.blocked.code !== "AI_POLICY_NOT_ACCEPTED" ? turn.blocked.code : null;
  // a turn on the learner's own key spends no credits, so an empty pool does not stop it
  const blockedCode = ownKey && blockedRaw === "QUOTA_EXCEEDED" ? null : blockedRaw;
  const quota = !ownKey && (blockedRaw === "QUOTA_EXCEEDED" || Boolean(usage.data && usage.data.limit !== null && usage.data.used >= usage.data.limit));
  const composerOff = Boolean(blockedCode) || quota || needsPolicy || Boolean(foreign);
  const failed = last?.phase === "failed" && last.problem && !BLOCKING_CODES.has(last.problem.code) ? last : null;
  // the empty state's big owl plays cues; the header owl does when it is the only one
  const greets = !history && !needsPolicy && turn.turns.length === 0 && !companion?.tail && !blockedCode && !quota;
  useEffect(() => { greetsNow.current = greets; }, [greets]);
  const used = attached.length;
  const excerpt = attached.find((a) => a.kind === "lab_excerpt");
  const full = used >= MAX_ATTACHMENTS;
  const usageNow = turn.contextUsage;
  const pct = usageNow ? Math.round((usageNow.tokens / Math.max(1, usageNow.limit)) * 100) : 0;
  const placeholder = quota ? t("placeholder.quota") : composerOff ? t("placeholder.off") : excerpt ? t("excerpt.placeholder") : turn.running && companion?.workingPlaceholder ? companion.workingPlaceholder : t("agent.placeholder");

  const compaction = turn.compaction;
  // the divider follows the last folded turn; on top when those turns are older than the ones loaded
  const folded = compaction ? turn.turns.findIndex((item) => item.turnId === compaction.summaryTurnId) : -1;
  const divider = compaction ? (
    <div className="flex flex-col items-center gap-1.5">
      <Button type="button" variant="ghost" size="sm" onClick={() => setSummaryOpen(!summaryOpen)} aria-expanded={summaryOpen} className="h-7 gap-1.5 rounded-full bg-soft px-3 text-xs font-semibold text-fg-subtle">
        <Shrink aria-hidden />{t("agent.compacted", { count: compaction.compactedMessages })}
        <ChevronDown aria-hidden className={cn("transition-transform duration-fast motion-reduce:transition-none", summaryOpen && "rotate-180")} />
      </Button>
      {summaryOpen ? <p className="m-0 whitespace-pre-wrap rounded-lg bg-soft px-3 py-2 text-xs leading-relaxed text-fg-muted">{compaction.summary}</p> : null}
    </div>
  ) : null;

  // a chat opens on its latest message and follows the answer, until the reader scrolls up; a new question follows again
  const drawn = useRef({ turns: 0, height: 0 });
  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    // measured against the height before this chunk: a scroll event would come too late
    const atEnd = drawn.current.height - node.scrollTop - node.clientHeight < 48;
    if (atEnd || drawn.current.turns !== turn.turns.length) node.scrollTop = node.scrollHeight;
    drawn.current = { turns: turn.turns.length, height: node.scrollHeight };
  }, [turn.turns, history, turn.compaction, quota, blockedCode]);
  useEffect(() => { if (autoFocus) inputRef.current?.focus({ preventScroll: true }); }, [autoFocus]);
  useEffect(() => { if (prefill) inputRef.current?.focus({ preventScroll: true }); }, [prefill]);
  useEffect(() => { if (attach) inputRef.current?.focus({ preventScroll: true }); }, [attach]);

  // state that follows a prop is adjusted while rendering, not in an effect
  // a prefill just sent is what opened this chat, so it is typed; an older one was typed already
  const [seen, setSeen] = useState(() => ({ prefill: prefill && Date.now() - prefill.id > PREFILL_FRESH_MS ? prefill.id : undefined, page: pageName, attach: attach?.id ?? 0 }));
  const [liked, setLiked] = useState<Set<string>>(() => new Set());
  // an excerpt from the page replaces the last one: each question is about one place
  if (attach && attach.id !== seen.attach) {
    setSeen({ ...seen, attach: attach.id });
    setAttached([...attached.filter((a) => a.kind !== "lab_excerpt"), attach.ref].slice(-MAX_ATTACHMENTS));
  }
  if (prefill && prefill.id !== seen.prefill) {
    setSeen({ ...seen, prefill: prefill.id });
    setInput(prefill.text);
  }
  // the server said which model the turn ran on (it may have fallen back): the pick is settled
  const modelKey = last?.model ? last.key : "";
  if (modelKey !== modelSeen) {
    setModelSeen(modelKey);
    if (modelKey) setPicked(null);
  }
  // the page changed: its own chip comes back, attachments of the last page do not carry over
  if (pageName !== seen.page) {
    setSeen({ ...seen, page: pageName });
    setPageOn(true);
    setAttached([]);
  }

  const canRetry = Boolean(failed?.request && failed.turnId && failed.problem?.retryAllowed
    && failed.request.placement === placement);
  const recovery = failed && !input.trim() ? (
    <Button type="button" size="sm" variant="secondary" className="self-start" disabled={turn.running}
      onClick={() => {
        if (canRetry) turn.retry(failed);
        else {
          setInput(failed.message);
          inputRef.current?.focus();
        }
      }}>
      <RotateCcw />{t(canRetry ? "agent.retryCost" : "agent.editAsNew")}
    </Button>
  ) : undefined;

  function send(text: string, withMode: TutorMode | null = mode) {
    if (composerOff || turn.running || !text.trim()) return;
    setInput("");
    // the model goes along only when it changed since the last turn; the server keeps its own default otherwise
    void turn.send(text, withMode, attached, pageOn, undefined, picked && picked !== serverModel ? picked : undefined, effort ?? undefined);
    // an excerpt goes with one question; the next starts clean
    if (attached.some((a) => a.kind === "lab_excerpt")) setAttached(attached.filter((a) => a.kind !== "lab_excerpt"));
  }

  // a mode ask switches the mode on for this and later messages; a plain ask switches it off
  function sendAsk(q: QuickAsk) {
    if (composerOff || turn.running) return;
    setMode(q.mode ?? null);
    send(t(`asks.${q.key}.text`), q.mode ?? null);
  }

  useEffect(() => {
    if (ask && ask.id !== lastAsk.current && policyAccepted) {
      lastAsk.current = ask.id;
      send(ask.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask, policyAccepted]);

  async function compact() {
    try {
      await turn.compact();
    } catch (error) {
      addToast(toApiError(error)?.code === "NOTHING_TO_COMPACT" ? t("agent.nothingToCompact") : t("agent.compactFailed"), "info");
    }
  }

  function startNew() {
    setHistory(false);
    setForeign(null);
    if (onNewSession) onNewSession();
    else turn.newSession();
  }

  async function removeConversation(id: string) {
    if (!window.confirm(t("agent.deleteConfirm"))) return;
    try {
      await AssistantApi.deleteSession(id);
      const active = turn.sessionId === id;
      if (active) startNew();
      const result = await sessions.refetch();
      const next = result.data?.items.find((item) => item.id !== id);
      if (active && next && !result.isError) await pick(next.id);
    } catch (error) {
      addToast(t(toApiError(error)?.code === "SESSION_HAS_ACTIONS" ? "agent.deletePending" : "agent.deleteFailed"), "error");
    }
  }

  async function pick(id: string) {
    setHistory(false);
    const mine = variant === "instructor" ? "instructor" : "learner";
    const persona = sessions.data?.items.find((s) => s.id === id)?.persona.toLowerCase();
    setForeign(persona && persona !== mine ? persona : null);
    if (onPickSession) onPickSession(id);
    else await turn.openSession(id);
  }

  const title = variant === "instructor" ? t("drawer.titleInstructor") : t("agent.title");

  return (
    <section aria-label={title} className="flex h-full min-h-0 flex-col bg-surface font-learn text-fg">
      <header className="flex h-14 shrink-0 items-center gap-2.5 px-3">
        {history ? (
          <IconAction label={t("agent.back")} onClick={() => setHistory(false)}><ArrowLeft /></IconAction>
        ) : (
          <OwlAvatar size={30} state={owlState} outfit={outfit} cue={cued && !cued.greeting ? cued.cue : null} />
        )}
        <span className="min-w-0 flex-1">
          <b className="block truncate text-sm font-extrabold leading-tight">{history ? t("agent.historyTitle") : title}</b>
          {history ? null : turn.reconnecting ? (
            <small role="status" className="block truncate text-xs text-warn-strong">{t("agent.reconnecting")}</small>
          ) : companion?.status ? (
            <small className={cn("block truncate text-xs", companion.status.tone === "work" ? "text-brand" : companion.status.tone === "wait" ? "font-semibold text-warn-strong" : "text-fg-subtle")}>{companion.status.text}</small>
          ) : <small className={cn("block truncate text-xs", turn.running ? "text-ok-strong" : "text-fg-subtle")}>{turn.running ? t(`status.${variant}`) : t("agent.ready")}</small>}
        </span>
        {history && variant !== "instructor" ? (
          <Link to="/user-profile?tab=assistant-memory" onClick={onClose} className="text-xs font-semibold text-brand">
            {t("agent.manageMemory")}
          </Link>
        ) : null}
        <IconAction label={t("agent.newChat")} onClick={startNew}><SquarePen /></IconAction>
        <IconAction label={t("panel.history")} onClick={() => setHistory(!history)}><Clock /></IconAction>
        <IconAction label={dismiss === "collapse" ? t("agent.collapse") : t("panel.close")} onClick={onClose}>{dismiss === "collapse" ? <ChevronsRight /> : <X />}</IconAction>
      </header>

      <>
          <div ref={scroller} aria-live="polite" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4 pt-2">
            {history ? (
              <div className="flex flex-col gap-0.5">
                <Button type="button" variant="secondary" size="sm" className="mb-2 self-start ring-1 ring-line" onClick={startNew}><Plus />{t("agent.newChat")}</Button>
                {sessions.isPending ? (
                  [0, 1, 2].map((i) => <Skeleton key={i} className="h-11 rounded-md" />)
                ) : sessions.isError ? (
                  <Notice tone="bad" icon={TriangleAlert} title={t("history.error")} action={
                    <Button type="button" size="sm" variant="secondary" className="self-start" onClick={() => void sessions.refetch()}><RotateCcw />{t("retry")}</Button>
                  } />
                ) : sessions.data.items.length === 0 ? (
                  <p className="m-0 py-6 text-center text-sm text-fg-subtle">{t("history.empty")}</p>
                ) : (
                  sessions.data.items.map((s) => (
                    <div key={s.id} className="flex min-w-0 items-center gap-1">
                    <Button type="button" variant="ghost" aria-current={s.id === turn.sessionId || undefined} onClick={() => void pick(s.id)}
                      className={cn("h-auto min-w-0 flex-1 justify-start gap-3 px-3 py-2.5 text-left font-medium text-fg", s.id === turn.sessionId && "bg-soft")}>
                      <span className="min-w-0 flex-1 truncate text-sm">{s.title || t("history.untitled")}</span>
                      {s.persona.toLowerCase() !== (variant === "instructor" ? "instructor" : "learner") ? <span className="shrink-0 rounded-full bg-soft px-2 py-0.5 text-xs text-fg-muted">{t(`history.persona.${s.persona.toLowerCase()}`, { defaultValue: s.persona })}</span> : null}
                      <span className="shrink-0 text-xs text-fg-subtle">{shortDate(serverDate(s.updatedAt).toISOString())}</span>
                    </Button>
                    <Button type="button" variant="ghost" size="sm" disabled={turn.running} onClick={() => void removeConversation(s.id)}>{t("agent.deleteChat")}</Button>
                    </div>
                  ))
                )}
              </div>
            ) : needsPolicy ? (
              <div className="my-auto flex flex-col items-center gap-2 py-6 text-center">
                <span className="grid size-12 place-items-center rounded-2xl bg-ai-subtle text-ai"><ShieldCheck aria-hidden className="size-6" /></span>
                <b className="mt-1 text-base font-extrabold">{t(`policy.title.${variant}`)}</b>
                <p className="m-0 max-w-80 text-sm leading-relaxed text-fg-muted">{t(`policy.text.${variant}`)}</p>
                <Button type="button" className="mt-2" loading={acceptPolicy.isPending} disabled={!policy.data}
                  onClick={() => policy.data && acceptPolicy.mutate(policy.data.currentVersion, {
                    onSuccess: turn.clearBlocked,
                    onError: () => addToast(t("policy.failed"), "error"),
                  })}>
                  {t("policy.accept")}
                </Button>
                <Link to="/policies" className="inline-flex min-h-6 items-center text-xs font-semibold text-brand hover:underline">{t("policy.read")}</Link>
              </div>
            ) : turn.turns.length === 0 && !companion?.tail && !blockedCode && !quota && companion?.empty ? (
              companion.empty
            ) : turn.turns.length === 0 && !companion?.tail && !blockedCode && !quota ? (
              <div className="my-auto flex flex-col items-center gap-2 py-6 text-center">
                <OwlAvatar size={56} outfit={outfit} cue={cued?.greeting ? cued.cue : null} />
                <b className="mt-1 text-lg font-extrabold">{excerpt ? t("excerpt.greeting") : t("agent.greeting")}</b>
                {excerpt ? null : <p className="m-0 max-w-72 text-sm text-fg-muted">{t("agent.greetingText")}</p>}
                <div className={cn("mt-3 flex w-full flex-col gap-2", excerpt && "hidden")}>
                  {capabilities.isPending
                    ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-11 rounded-md" />)
                    : asks.map((q) => (
                      <Button key={q.key} type="button" variant="secondary" onClick={() => sendAsk(q)} className="h-auto justify-between px-3.5 py-2.5 text-left text-sm font-semibold ring-1 ring-line">
                        {t(`asks.${q.key}.chip`)}<ArrowRight aria-hidden className="text-fg-subtle" />
                      </Button>
                    ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {folded < 0 ? divider : null}
                {turn.turns.map((item, index) => (
                  <Fragment key={item.key}>
                    <div className="flex flex-col gap-2.5">
                      {item.excerpts?.map((x) => <ExcerptBlock key={x.id} excerpt={x} className="ml-auto w-[85%]" />)}
                      <p className="m-0 max-w-[85%] self-end whitespace-pre-wrap rounded-2xl rounded-br-sm bg-soft px-3.5 py-2 text-sm">{item.message}</p>
                      {item.sourceWindow?.truncated && <p className="text-xs text-fg-muted">{t("agent.partialTranscript", { first: item.sourceWindow.first, last: item.sourceWindow.last })}</p>}
                      {item.materialSources?.length ? <MaterialCoverage turnId={item.turnId} sources={item.materialSources} /> : null}
                      {item.model?.fellBack ? <p className="m-0 text-xs text-fg-subtle">{t("models.fellBack")}</p> : null}
                      {item.phase !== "failed" || item.text || item.steps.length || item.actions.length || item.links.length || item.lesson ? (
                        <>
                          <AssistantAnswer turn={item} variant={variant} sessionId={turn.sessionId} onSeek={onSeek} renderAction={companion?.renderAction} />
                          {item.phase === "done" && (item.text || item.cards.length === 0) ? (
                            <div className="-ml-1.5 -mt-1 flex gap-0.5">
                              <IconAction label={t("agent.copy")} onClick={() => void navigator.clipboard?.writeText(item.text).then(() => addToast(t("agent.copied"), "success"))}><Copy /></IconAction>
                              {!input.trim() && <IconAction label={t("agent.editAsNew")} onClick={() => { setInput(item.message); inputRef.current?.focus(); }}><RotateCcw /></IconAction>}
                              {placement === "lab_player" ? (
                                <IconAction label={liked.has(item.key) ? t("agent.liked") : t("agent.like")} onClick={() => { if (!liked.has(item.key)) { setLiked(new Set(liked).add(item.key)); addToast(t("agent.likedToast"), "success"); } }}>
                                  <ThumbsUp className={cn(liked.has(item.key) && "fill-current text-ai")} />
                                </IconAction>
                              ) : null}
                            </div>
                          ) : null}
                        </>
                      ) : null}
                      {companion?.turnCards?.(item, index)}
                    </div>
                    {index === folded ? divider : null}
                  </Fragment>
                ))}
                {companion?.tail}
                {failed?.problem?.code === "MODEL_KEY_INVALID" ? (
                  <Notice tone="bad" icon={KeyRound} title={t("models.invalid.title")} text={failed.problem.detail || undefined} action={
                    <Button size="sm" variant="secondary" className="self-start" asChild><Link to={MODEL_KEYS_PATH}>{t("models.invalid.fix")}</Link></Button>
                  } />
                ) : failed?.problem?.code === "MODEL_KEY_LIMIT" ? (
                  <Notice tone="bad" icon={KeyRound} title={t("models.limit.title")} text={[failed.problem.detail, t("models.limit.next")].filter(Boolean).join(" ")} action={recovery} />
                ) : failed?.problem?.code === "CREDITS_RESERVED" ? (
                  <Notice tone="warn" icon={Lock} title={t("agent.creditsReserved")} action={recovery} />
                ) : failed?.problem?.code === "DRAFT_CREDITS_EXHAUSTED" ? (
                  <Notice tone="warn" icon={Lock} title={failed.problem.resetsAt ? t("agent.draftCreditLimit", { date: shortDate(failed.problem.resetsAt) }) : t("agent.draftCreditEmpty")} />
                ) : failed ? (
                  <Notice tone="bad" icon={TriangleAlert} title={t(`errors.failed.${variant}`)} text={t(REJECTED.has(failed.problem?.code ?? "") ? "errors.failed.rejected" : `errors.failed.text.${variant}`)} action={recovery} />
                ) : null}
                {quota ? (
                  <Notice tone="warn" icon={Lock} title={t("errors.quota.title")}
                    text={`${t("errors.quota.text", { limit: usage.data?.limit ?? 0, date: shortDate(turn.blocked?.resetsAt ?? usage.data?.resetsAt) })}${onOpenQnA ? ` ${t("errors.quota.qna")}` : ""}`}
                    action={onOpenQnA ? <Button type="button" size="sm" variant="secondary" className="self-start" onClick={onOpenQnA}><MessagesSquare />{t("errors.quota.openQnA")}</Button> : undefined} />
                ) : blockedCode === "FEATURE_NOT_ENTITLED" ? (
                  <Notice tone="warn" icon={Lock} title={t("errors.entitled.title")} action={
                    <Button size="sm" variant="secondary" className="self-start" asChild><Link to="/plans">{t("errors.entitled.plans")}</Link></Button>
                  } />
                ) : blockedCode ? (
                  <Notice tone="warn" icon={RefreshCw} title={t("errors.stale.title")} text={t("errors.stale.text")} action={
                    <Button type="button" size="sm" variant="secondary" className="self-start" onClick={() => { turn.clearBlocked(); void usage.refetch(); }}><RotateCcw />{t("retry")}</Button>
                  } />
                ) : null}
              </div>
            )}
          </div>

          {history ? null : (
            <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="shrink-0 px-3 pb-3">
              {foreign ? (
                <p role="status" className="m-0 mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-soft px-3 py-2 text-xs text-fg-muted">
                  {t("history.foreign", { persona: t(`history.persona.${foreign}`, { defaultValue: foreign }) })}
                  <button type="button" onClick={startNew} className="font-semibold text-brand hover:underline">{t("agent.newChat")}</button>
                </p>
              ) : null}
              {companion?.aboveComposer}
              {usageNow && usageNow.tokens >= Math.max(1, usageNow.limit) * (usageNow.warnAt ?? DEFAULT_WARN_AT) && !composerOff ? (
                <div className="mb-2 flex h-8 items-center gap-2 rounded-lg bg-warn-subtle pl-3 pr-1 text-xs font-semibold text-warn-strong">
                  <span className="min-w-0 flex-1 truncate">{t("agent.nearFull", { pct })}</span>
                  <Button type="button" size="sm" variant="ghost" onClick={() => void compact()} className="h-6 gap-1 px-2 text-xs text-warn-strong"><Shrink />{t("agent.compact")}</Button>
                </div>
              ) : null}
              {!turn.running && !composerOff && (turn.turns.length > 0 || excerpt) && asks.length ? (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {asks.map((q) => (
                    <Chip key={q.key} type="button" size="sm" pressed={q.mode ? mode === q.mode : undefined} onClick={() => sendAsk(q)}>
                      <Sparkles aria-hidden className="size-3.5 text-ai" />{t(`asks.${q.key}.chip`)}
                    </Chip>
                  ))}
                </div>
              ) : null}
              <div className="rounded-2xl bg-canvas px-2 pb-1.5 pt-1 ring-1 ring-line transition-shadow duration-fast focus-within:ring-2 focus-within:ring-brand/40">
                {excerpt ? <ExcerptBlock excerpt={excerpt} onRemove={() => setAttached(attached.filter((x) => x !== excerpt))} className="mx-0.5 mb-1 mt-1.5 animate-fade-in" /> : null}
                <textarea
                  ref={inputRef}
                  value={input}
                  rows={2}
                  disabled={composerOff}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); } }}
                  aria-label={placeholder}
                  placeholder={placeholder}
                  className="block max-h-32 min-h-11 w-full resize-none border-0 bg-transparent px-1.5 py-1.5 text-sm shadow-none outline-none ring-0 placeholder:text-fg-subtle focus:ring-0 disabled:cursor-not-allowed"
                />
                <div className="flex min-w-0 items-center gap-1">
                  {materialUpload.picker}
                  {instructorFiles && materialUpload.busy ? (
                    <span role="status" className="text-xs text-fg-muted">{t("instructor.materials.uploading")}</span>
                  ) : null}
                  <DropdownMenu>
                    <Tooltip content={full ? t("agent.contextLimit") : t("agent.contextHelp")}>
                      <DropdownMenuTrigger asChild disabled={full || composerOff}>
                        <Button ref={attachTrigger} type="button" variant="ghost" size="iconSm" aria-label={t("agent.attach")} className="size-7 shrink-0"><AtSign /></Button>
                      </DropdownMenuTrigger>
                    </Tooltip>
                    <DropdownMenuContent align="start" side="top" className={MENU} onCloseAutoFocus={(e) => { returnFocus(e, attachPicked.current ? inputRef.current : attachTrigger.current); attachPicked.current = false; }}>
                      <p className="m-0 px-2 pb-1 pt-1.5 text-xs text-fg-subtle">{t("agent.attachLeft", { count: MAX_ATTACHMENTS - used })}</p>
                      {attachable.length === 0 ? <p className="m-0 px-2 pb-1 text-sm text-fg-muted">{t("agent.attachEmpty")}</p> : null}
                      {instructorFiles && attachable.length ? <p className="m-0 px-2 pb-1 text-xs font-semibold text-fg-subtle">{t("agent.attachLessons")}</p> : null}
                      <div className="max-h-52 overflow-y-auto scrollbar-thin">
                        {attachable.filter((a) => !attached.some((x) => x.kind === a.kind && x.id === a.id)).map((a) => {
                          const Icon = ATTACH_ICON[a.kind];
                          return <DropdownMenuItem key={`${a.kind}:${a.id}`} className={MENU_ITEM} onSelect={() => { attachPicked.current = true; setAttached([...attached, a]); }}><Icon aria-hidden /><span className="truncate">{a.label}</span></DropdownMenuItem>;
                        })}
                      </div>
                      {instructorFiles && courseId ? <MaterialsMenu courseId={courseId} busy={materialUpload.busy} pick={materialUpload.pick} /> : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
                    {pageOn ? <ContextPill icon={MapPin} label={pageName} removeLabel={t("agent.contextRemove")} onRemove={() => setPageOn(false)} /> : null}
                    {attached.filter((a) => a.kind !== "lab_excerpt").map((a) => (
                      <ContextPill key={`${a.kind}:${a.id}`} icon={ATTACH_ICON[a.kind]} label={a.label} removeLabel={t("agent.contextRemove")} onRemove={() => setAttached(attached.filter((x) => x !== a))} />
                    ))}
                    {mode && placement === "lesson_player" ? (
                      <Chip type="button" size="sm" onRemove={() => setMode(null)} aria-label={t("mode.clear")} className="h-6 text-xs">{t(`mode.${mode}`)}</Chip>
                    ) : null}
                  </div>
                  {showPicker && models ? <ModelPicker models={models} value={modelRef} onChange={(ref) => { setPicked(ref); setEffort(null); }} composer={inputRef} effort={effort} onEffort={setEffort} /> : null}
                  {usageNow ? <ContextMeter tokens={usageNow.tokens} limit={usageNow.limit} composer={inputRef} onCompact={() => void compact()} onNew={startNew} /> : null}
                  {turn.running ? (
                    <Tooltip content={t("stop")}>
                      <Button type="button" size="iconSm" variant="secondary" aria-label={t("stop")} className="size-7 shrink-0 rounded-full ring-1 ring-line" onClick={turn.stop}><Square className="fill-current" /></Button>
                    </Tooltip>
                  ) : (
                    <Button type="submit" size="iconSm" aria-label={t("send")} className="size-7 shrink-0 rounded-full" disabled={composerOff || !input.trim()}><ArrowUp /></Button>
                  )}
                </div>
              </div>
              <p className="m-0 mt-1 flex flex-wrap items-center justify-center gap-x-1 text-xs text-fg-subtle">
                {!ownKey && usage.data?.limit != null ? <CreditMeter left={Math.max(0, usage.data.limit - usage.data.used)} limit={usage.data.limit} resetsAt={usage.data.resetsAt} /> : null}
                <span>{ownKey ? `${t("models.ownFooter")} · ` : usage.data?.limit === null ? `${t("agent.creditsUnlimited")} · ` : ""}{t("agent.disclaimer")}</span>
              </p>
            </form>
          )}
      </>
    </section>
  );
}
