import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, BookOpen, ChevronDown, Lock, LogOut, MessageCircle, Mic, MicOff, Pin, PinOff, PlayCircle, Plus, Send, UserX, UsersRound, X } from "lucide-react";
import type { TFunction } from "i18next";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent, Sheet, SheetContent } from "@/shared/ui/Dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { Field, Input } from "@/shared/ui/Field";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/Tabs";
import { Tooltip } from "@/shared/ui/Tooltip";
import { cn } from "@/shared/lib/utils";
import { EMBED_ATTR } from "@/shared/config/embed";
import { isPreviewFrame } from "@/shared/config/preview";
import { CountdownRing, FaceStack } from "../components/bits";
import type { PinnableLesson, SessionInvite, SessionMember, SessionPin, SessionRow, SessionView } from "./types";
import type { LucideIcon } from "lucide-react";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";

// a pinned lesson's type arrives as a plain string; an unknown one falls back at the call site
const KIND_ICON: Record<string, LucideIcon> = LESSON_KIND_ICON;

const TITLE_MAX = 60, CHAT_MAX = 300, PINS_MAX = 5, INVITE_SECONDS = 30;

export type SessionTab = "chat" | "lessons";

/** What the sessions UI needs from the room, and what it asks of it. */
export interface SessionsProps {
  rows: SessionRow[];
  session: SessionView | null;
  invite: SessionInvite | null;
  lessons: PinnableLesson[];
  /** The list or the session panel is showing; the HUD's button toggles it. */
  open: boolean;
  onOpen: (open: boolean) => void;
  /** The room's host may close any public session and take pins down. */
  host: boolean;
  micOn: boolean;
  onMic: () => void;
  onCreate: (title: string) => void;
  onJoin: (id: string) => void;
  onLeave: () => void;
  onSay: (text: string) => void;
  onPin: (lesson: PinnableLesson) => void;
  onUnpin: (lessonId: string) => void;
  onAnswer: (accept: boolean) => void;
  /** The owner or the room's host takes a member out of a public session. */
  onRemove: (memberId: string) => void;
  /** The viewer stands in the arena or the lecture hall: the panel folds on the way in. */
  busy: boolean;
  /** A lesson's frame covers the world, or no longer does. */
  onLessonShown?: (shown: boolean) => void;
  /** Preview: what is open at first. */
  initial?: { form?: boolean; tab?: SessionTab; lesson?: string };
}

const lessonUrl = (p: { courseId: string; lessonId: string }) => `/learning/${p.courseId}?lessonId=${p.lessonId}`;
const titleOf = (s: SessionView, t: TFunction<"campus">) =>
  s.private ? t("session.privateWith", { name: s.members.find((m) => m.id !== s.me)?.name ?? "" }) : s.title;

/**
 * Sessions in a room: the list of open ones, the form that opens one, the panel of the session the viewer is in
 * (members, voice, chat, pinned lessons), a pinned lesson in a frame, and a private invite.
 */
export function SessionsHud(p: SessionsProps) {
  const { t } = useTranslation("campus");
  const { session, onOpen } = p;
  const [form, setForm] = useState(!!p.initial?.form);
  const [tab, setTab] = useState<SessionTab>(p.initial?.tab ?? "chat");
  const [lessonId, setLessonId] = useState<string | null>(p.initial?.lesson ?? null);
  const lesson = session?.pins.find((x) => x.lessonId === lessonId) ?? null;
  const [wide] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  // walking into the arena or the hall folds the panel once; opening it again from there is the viewer's choice
  const busy = wide && p.busy;
  useEffect(() => {
    if (busy) onOpen(false);
  }, [busy, onOpen]);
  const open = p.open;
  const shown = !!(lesson && session);
  const { onLessonShown } = p;
  useEffect(() => {
    onLessonShown?.(shown);
    return () => onLessonShown?.(false);
  }, [shown, onLessonShown]);

  const body = session ? (
    <SessionPanel {...p} session={session} tab={tab} onTab={setTab} onStudy={setLessonId} studying={lessonId} />
  ) : (
    <SessionList rows={p.rows} onJoin={p.onJoin} onNew={() => setForm(true)} />
  );
  const heading = (
    <header className="flex items-center gap-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-brand">{session?.private ? <Lock aria-hidden className="size-4" /> : <UsersRound aria-hidden className="size-4" />}</span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-base leading-tight">{session ? titleOf(session, t) : t("session.listTitleZone")}</b>
        <span className="block truncate text-xs font-semibold text-fg-muted">
          {session ? t("session.members", { count: session.members.length }) : p.rows.length ? t("session.count", { count: p.rows.length }) : t("session.none")}
        </span>
      </span>
      {session && (
        <Tooltip content={t("session.leave")}>
          <Button variant="ghost" size="iconSm" aria-label={t("session.leave")} onClick={p.onLeave} className="hover:bg-bad-subtle hover:text-bad-strong"><LogOut aria-hidden /></Button>
        </Tooltip>
      )}
      <Tooltip content={t("session.collapse")}>
        <Button variant="ghost" size="iconSm" aria-label={t("session.collapse")} onClick={() => onOpen(false)}><ChevronDown aria-hidden /></Button>
      </Tooltip>
    </header>
  );

  return (
    <>
      {/* under the docked panel, so the panel stays lit and usable beside the lesson */}
      {lesson && session && <LessonFrame pin={lesson} beside={wide && open} onClose={() => setLessonId(null)} />}

      {/* phones: a sheet; wider: a panel docked on the right in place of the round map */}
      {!wide && (
        <Sheet open={open} onOpenChange={onOpen}>
          <SheetContent title={session ? titleOf(session, t) : t("session.listTitle")} className="h-[85dvh]"><div className="flex h-full flex-col gap-3">{body}</div></SheetContent>
        </Sheet>
      )}

      {wide && open && (
        <section className="campus-chunk absolute bottom-6 right-6 top-20 flex w-88 flex-col gap-3 p-3">{heading}{body}</section>
      )}

      {/* in a session, the bar stays when the panel is folded: who speaks, the mic, the way back in */}
      {session && !open && (
        <SessionBar session={session} micOn={p.micOn} onMic={p.onMic} onLeave={p.onLeave} open={open} onPanel={(next) => { setTab(next); onOpen(!(open && tab === next)); }} />
      )}

      {p.invite && <InviteCard invite={p.invite} onAnswer={p.onAnswer} docked={wide && open} />}
      <OpenForm open={form} onClose={() => setForm(false)} onCreate={(title) => { setForm(false); p.onCreate(title); }} />
    </>
  );
}

/** The HUD's way to the sessions: how many are open, or that the viewer is in one. */
export function SessionsButton({ count, active, open, onOpen }: { count: number; active: boolean; open: boolean; onOpen: (open: boolean) => void }) {
  const { t } = useTranslation("campus");
  return (
    <Tooltip content={t("session.listTitle")}>
      <Button variant="ghost" size="icon" aria-label={t("session.listTitle")} aria-pressed={open} onClick={() => onOpen(!open)} className={cn("relative size-9 rounded-full", (open || active) && "bg-brand-subtle text-brand")}>
        <UsersRound aria-hidden />
        {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-xs font-bold leading-none text-on-brand">{count}</span>}
      </Button>
    </Tooltip>
  );
}

function Face({ m, className }: { m: Pick<SessionMember, "name" | "color"> & Partial<SessionMember>; className?: string }) {
  return (
    <span title={m.name} className={cn("relative grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold text-ink", className)} style={{ background: `color-mix(in srgb, ${m.color} 38%, white)` }}>
      {m.name.split(/\s+/).pop()?.[0]}
      {m.speaking && <span aria-hidden className="campus-voice-ring pointer-events-none absolute inset-0 rounded-full" />}
      {m.mic === false && <span aria-hidden className="absolute -bottom-0.5 -right-0.5 grid size-3.5 place-items-center rounded-full bg-surface text-fg-muted shadow-xs"><MicOff className="size-2.5" /></span>}
    </span>
  );
}

function SessionList({ rows, onJoin, onNew }: { rows: SessionRow[]; onJoin: (id: string) => void; onNew: () => void }) {
  const { t } = useTranslation("campus");
  return (
    <>
      {rows.length ? (
        <ul className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1 overflow-y-auto p-0">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 rounded-lg p-2 hover:bg-soft">
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm">{r.title}</b>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-muted">
                  {r.studying ? <BookOpen aria-hidden className="size-3.5 shrink-0 text-brand" /> : <MessageCircle aria-hidden className="size-3.5 shrink-0" />}
                  <span className="truncate">{r.studying ?? t("session.justTalking")}</span>
                </span>
                <span className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-fg-muted">
                  <FaceStack people={r.faces} extra={Math.max(0, r.members - r.faces.length)} />
                  <span className="truncate">{r.ownerName}</span>
                </span>
              </span>
              <Button variant="soft" size="sm" className="shrink-0" onClick={() => onJoin(r.id)}>{t("session.join")}</Button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid flex-1 place-items-center content-center gap-1 rounded-lg bg-soft px-4 py-6 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-brand-subtle text-brand"><UsersRound aria-hidden className="size-6" /></span>
          <b className="text-sm">{t("session.none")}</b>
          <p className="m-0 text-xs text-fg-muted">{t("session.noneText")}</p>
        </div>
      )}
      <Button variant="tactile" onClick={onNew} className="shrink-0"><Plus aria-hidden />{t("session.open")}</Button>
    </>
  );
}

function SessionPanel({ session, host, lessons, tab, onTab, onSay, onPin, onUnpin, onRemove, onStudy, studying }: SessionsProps & { session: SessionView; tab: SessionTab; onTab: (t: SessionTab) => void; onStudy: (lessonId: string) => void; studying: string | null }) {
  const { t } = useTranslation("campus");
  const [text, setText] = useState("");
  const log = useRef<HTMLOListElement>(null);
  const lines = session.chat.length;
  // the newest line is the one being read
  useEffect(() => {
    if (tab === "chat") log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [lines, tab]);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSay(text);
    setText("");
  };
  const nameOf = (id: string) => (id === session.me ? t("session.you") : session.members.find((m) => m.id === id)?.name ?? "");
  const left = lessons.filter((l) => !session.pins.some((x) => x.lessonId === l.lessonId));

  return (
    <>
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {session.members.map((m) => (
          <li key={m.id}>
            {(session.owner === session.me || host) && !session.private && m.id !== session.me ? (
              <DropdownMenu modal={false}>
                <Tooltip content={m.name}><DropdownMenuTrigger asChild><Button variant="ghost" aria-label={m.name} className="size-8 rounded-full p-0"><Face m={m} /></Button></DropdownMenuTrigger></Tooltip>
                <DropdownMenuContent align="start" className="w-56">
                  <b className="block truncate px-2 pb-1 pt-1.5 text-sm">{m.name}</b>
                  <DropdownMenuItem onSelect={() => onRemove(m.id)} className="text-bad-strong focus:bg-bad-subtle focus:text-bad-strong"><UserX aria-hidden />{t("session.remove")}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Tooltip content={m.id === session.owner ? `${m.name} · ${t("session.owner")}` : m.name}><span><Face m={m} className={cn(m.id === session.owner && "outline outline-2 outline-offset-1 outline-pop")} /></span></Tooltip>
            )}
          </li>
        ))}
      </ul>
      <Tabs value={tab} onValueChange={(v) => onTab(v as SessionTab)} className="flex min-h-0 flex-1 flex-col">
        <TabsList look="pill" className="shrink-0">
          <TabsTrigger value="chat" className="flex-1 justify-center"><MessageCircle aria-hidden />{t("session.tabChat")}</TabsTrigger>
          <TabsTrigger value="lessons" className="flex-1 justify-center"><Pin aria-hidden />{t("session.tabLessons")}{session.pins.length > 0 && <Badge tone="brand" size="sm">{session.pins.length}</Badge>}</TabsTrigger>
        </TabsList>

        <TabsContent value="chat" className="flex min-h-0 flex-1 flex-col gap-3 data-[state=inactive]:hidden">
          {session.chat.length ? (
            <ol ref={log} className="m-0 flex min-h-0 flex-1 list-none flex-col gap-3 overflow-y-auto p-0 pr-1">
              {session.chat.map((l) => {
                const m = session.members.find((x) => x.id === l.from);
                return (
                  <li key={l.id} className="flex gap-2 text-sm">
                    <Face m={{ name: l.name, color: m?.color ?? "#9aa0b4" }} className="size-6" />
                    <p className="m-0 min-w-0 break-words"><b className="mr-1.5">{l.from === session.me ? t("session.you") : l.name}</b><span className="text-fg-muted">{l.text}</span></p>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="m-0 grid flex-1 place-items-center px-4 text-center text-sm text-fg-muted">{t("session.chatEmpty")}</p>
          )}
          <form onSubmit={send} className="campus-bubble flex shrink-0 items-center gap-2 py-1 pl-4 pr-1">
            <input value={text} maxLength={CHAT_MAX} onChange={(e) => setText(e.target.value)} placeholder={t("session.chatPlaceholder")} aria-label={t("session.chatPlaceholder")} className="min-w-0 flex-1 border-0 bg-transparent py-1.5 text-base outline-none placeholder:text-fg-muted focus:ring-0" />
            <Button type="submit" variant="tactile" size="iconSm" aria-label={t("session.send")} className="rounded-full"><Send aria-hidden /></Button>
          </form>
        </TabsContent>

        <TabsContent value="lessons" className="flex min-h-0 flex-1 flex-col gap-3 data-[state=inactive]:hidden">
          {session.pins.length ? (
            <ul className="m-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto p-0">
              {session.pins.map((x) => {
                const Icon = KIND_ICON[x.type] ?? BookOpen;
                const mine = x.by === session.me || session.owner === session.me || host;
                return (
                  <li key={x.lessonId} className={cn("flex items-center gap-3 rounded-lg p-2", studying === x.lessonId ? "bg-brand-subtle" : "bg-soft")}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-md bg-surface text-brand shadow-xs"><Icon aria-hidden className="size-5" /></span>
                    <span className="min-w-0 flex-1">
                      <b className="line-clamp-2 text-sm leading-snug">{x.title}</b>
                      <span className="block truncate text-xs text-fg-muted">{t(`session.types.${x.type}`, { defaultValue: x.type })} · {t("session.pinnedBy", { name: nameOf(x.by) })}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-0.5">
                      <Tooltip content={t("session.study")}><Button variant="primary" size="iconSm" aria-label={t("session.study")} onClick={() => onStudy(x.lessonId)}><PlayCircle aria-hidden /></Button></Tooltip>
                      {mine && <Tooltip content={t("session.unpin")}><Button variant="ghost" size="iconSm" aria-label={t("session.unpin")} onClick={() => onUnpin(x.lessonId)}><PinOff aria-hidden /></Button></Tooltip>}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="grid flex-1 content-center justify-items-center gap-1 rounded-lg bg-soft px-4 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-brand-subtle text-brand"><Pin aria-hidden className="size-6" /></span>
              <b className="text-sm">{t("session.pinsEmpty")}</b>
              <p className="m-0 text-xs text-fg-muted">{t("session.pinsEmptyText")}</p>
            </div>
          )}
          {session.pins.length < PINS_MAX && (
            <Popover>
              <PopoverTrigger asChild><Button variant="secondary" className="shrink-0"><Pin aria-hidden />{t("session.pin")}</Button></PopoverTrigger>
              <PopoverContent align="start" side="top" className="grid max-h-80 w-80 gap-1 overflow-y-auto p-2">
                <b className="px-2 pb-1 pt-1 text-xs uppercase tracking-wide text-fg-muted">{t("session.pinPick")}</b>
                {left.map((l, i) => {
                  const Icon = KIND_ICON[l.type] ?? BookOpen;
                  return (
                    <div key={l.lessonId} className="grid gap-1">
                      {l.section !== left[i - 1]?.section && <span className="px-2 pt-1 text-xs font-semibold text-fg-muted">{l.section}</span>}
                      <Button variant="ghost" className="h-auto justify-start gap-2 px-2 py-1.5 text-left text-sm text-fg" onClick={() => onPin(l)}><Icon aria-hidden className="shrink-0 text-brand" /><span className="truncate">{l.title}</span></Button>
                    </div>
                  );
                })}
              </PopoverContent>
            </Popover>
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

/** The folded session: faces with whoever speaks ringed, the microphone, the two tabs and the way out. */
function SessionBar({ session, micOn, onMic, onLeave, open, onPanel }: { session: SessionView; micOn: boolean; onMic: () => void; onLeave: () => void; open: boolean; onPanel: (tab: SessionTab) => void }) {
  const { t } = useTranslation("campus");
  const dark = "text-white/80 hover:bg-white/15 hover:text-white";
  return (
    <div className="campus-chunk-ink campus-round absolute left-4 top-20 flex max-w-[calc(100%-2rem)] items-center gap-1 py-1.5 pl-2 pr-1.5 lg:bottom-24 lg:left-6 lg:top-auto">
      <span className="flex items-center pl-1">
        {session.members.slice(0, 4).map((m) => <Face key={m.id} m={{ ...m, mic: undefined }} className="-ml-1.5 size-7 ring-2 ring-ink first:ml-0" />)}
        {session.members.length > 4 && <span className="-ml-1.5 grid h-7 min-w-7 place-items-center rounded-full bg-white/20 px-1.5 text-xs font-bold ring-2 ring-ink">+{session.members.length - 4}</span>}
      </span>
      <b className="mx-2 max-w-44 truncate text-sm max-sm:hidden">{titleOf(session, t)}</b>
      <Tooltip content={t(micOn ? "session.micOff" : "session.micOn")}>
        <Button variant="ghost" size="iconSm" aria-pressed={micOn} aria-label={t(micOn ? "session.micOff" : "session.micOn")} onClick={onMic} className={cn("rounded-full", micOn ? "bg-ok-strong text-white hover:bg-ok-strong/90" : dark)}>{micOn ? <Mic aria-hidden /> : <MicOff aria-hidden />}</Button>
      </Tooltip>
      <Tooltip content={t("session.tabChat")}>
        <Button variant="ghost" size="iconSm" aria-label={t("session.tabChat")} aria-pressed={open} onClick={() => onPanel("chat")} className={cn("rounded-full", dark)}><MessageCircle aria-hidden /></Button>
      </Tooltip>
      <Tooltip content={t("session.tabLessons")}>
        <Button variant="ghost" size="sm" aria-label={t("session.tabLessons")} onClick={() => onPanel("lessons")} className={cn("gap-1 rounded-full px-2", dark)}><Pin aria-hidden />{session.pins.length > 0 && <span className="text-xs font-bold tabular-nums">{session.pins.length}</span>}</Button>
      </Tooltip>
      <Tooltip content={t("session.leave")}>
        <Button variant="ghost" size="iconSm" aria-label={t("session.leave")} onClick={onLeave} className="rounded-full text-white/80 hover:bg-bad-strong hover:text-white"><LogOut aria-hidden /></Button>
      </Tooltip>
    </div>
  );
}

/** A pinned lesson, studied on the viewer's own account inside the campus tab; the same page opens in a tab of its own. */
function LessonFrame({ pin, beside, onClose }: { pin: SessionPin; beside: boolean; onClose: () => void }) {
  const { t } = useTranslation("campus");
  const Icon = KIND_ICON[pin.type] ?? BookOpen;
  const url = lessonUrl(pin);
  // the preview's player answers from fixtures only in a frame named as a preview frame
  const name = import.meta.env.DEV && isPreviewFrame() ? "cinx-preview:learner:default" : undefined;
  return (
    <>
      <div aria-hidden className="absolute inset-0 bg-ink/45" onClick={onClose} />
      <section aria-label={t("session.lessonFrame", { title: pin.title })} className={cn("campus-chunk absolute flex flex-col overflow-hidden", beside ? "bottom-6 left-6 right-98 top-20" : "inset-3 md:inset-x-6 md:bottom-6 md:top-20")}>
        <header className="flex shrink-0 items-center gap-3 py-2 pl-3 pr-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-subtle text-brand"><Icon aria-hidden className="size-4" /></span>
          <b className="min-w-0 flex-1 truncate text-base">{pin.title}</b>
          <Button asChild variant="secondary" size="sm"><a href={url} target="_blank" rel="noreferrer"><ArrowUpRight aria-hidden />{t("session.newTab")}</a></Button>
          <Tooltip content={t("session.closeLesson")}><Button variant="ghost" size="iconSm" aria-label={t("session.closeLesson")} onClick={onClose}><X aria-hidden /></Button></Tooltip>
        </header>
        <iframe title={t("session.lessonFrame", { title: pin.title })} name={name} src={url} {...{ [EMBED_ATTR]: "lesson" }} className="min-h-0 w-full flex-1 border-0 bg-canvas" allow="fullscreen; autoplay; clipboard-write" />
      </section>
    </>
  );
}

function InviteCard({ invite, onAnswer, docked }: { invite: SessionInvite; onAnswer: (accept: boolean) => void; docked: boolean }) {
  const { t } = useTranslation("campus");
  return (
    <div className={cn("pointer-events-none absolute inset-x-4 bottom-24 flex justify-center max-sm:bottom-40 max-md:pointer-coarse:bottom-68", docked && "lg:pr-94")}>
    <div role="alertdialog" aria-label={`${invite.name} ${t("session.invited")}`} className="campus-chunk campus-pop pointer-events-auto flex max-w-full items-center gap-3 p-2">
      <Face m={invite} className="size-10 text-sm" />
      <p className="m-0 min-w-0 text-sm leading-snug"><b className="block truncate">{invite.name}</b><span className="text-fg-muted">{t("session.invited")}</span></p>
      <CountdownRing left={invite.left} total={INVITE_SECONDS} size={36} urgent={invite.left <= 5} />
      <Button variant="ghost" size="sm" onClick={() => onAnswer(false)}>{t("session.decline")}</Button>
      <Button variant="tactile" size="sm" onClick={() => onAnswer(true)}>{t("session.accept")}</Button>
    </div>
    </div>
  );
}

function OpenForm({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (title: string) => void }) {
  const { t } = useTranslation("campus");
  const [title, setTitle] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim()) onCreate(title.trim());
  };
  const footer: ReactNode = (
    <>
      <Button variant="ghost" onClick={onClose}>{t("session.cancel")}</Button>
      <Button variant="tactile" type="submit" form="session-open" disabled={!title.trim()}><Plus aria-hidden />{t("session.create")}</Button>
    </>
  );
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={t("session.openTitle")} description={t("session.openText")} footer={footer}>
        <form id="session-open" onSubmit={submit}>
          <Field label={t("session.titleLabel")} counter={`${title.length}/${TITLE_MAX}`}>
            <Input autoFocus value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder={t("session.titlePlaceholder")} />
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}
