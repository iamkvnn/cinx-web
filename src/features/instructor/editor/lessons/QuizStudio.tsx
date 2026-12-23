import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ChevronUp, CircleAlert, Copy, LoaderCircle, Plus, Search, Settings2, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";
import { Kbd } from "../ui/Kbd";
import { IconButton, Tip } from "../ui/Tip";
import { QuestionEditor } from "./QuestionEditor";
import { kindOf, SCORINGS, type QuestionDraft, type QuestionType } from "./quiz-model";

export type QuizPane = "question" | "settings";
export type DraftStatus = "saving" | "failed" | "dirty" | "saved";

interface QuizStudioProps {
  lessonTitle: string;
  questions: QuestionDraft[];
  editing: QuestionDraft | null;
  pane: QuizPane;
  /** the settings form; kept mounted so its autosave outlives a switch of pane */
  settings: ReactNode;
  status: DraftStatus;
  showProblems: boolean;
  locked: boolean;
  onChange: (draft: QuestionDraft) => void;
  onSelect: (question: QuestionDraft) => void;
  onAdd: (type: QuestionType) => void;
  onSettings: () => void;
  onSave: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  /** Set when every attempt needs all the questions left: the saved one cannot be deleted then. */
  keptMinimum?: number;
  onRetry: () => void;
  onClose: () => void;
}

const typing = (target: EventTarget) => Boolean((target as HTMLElement).closest("input, textarea, select, [contenteditable=true]"));
const mod = (e: KeyboardEvent) => e.metaKey || e.ctrlKey;

/**
 * The quiz workspace: every question in a list on the left, the one being edited in the middle, the
 * quiz's settings one click away, and keys for the moves an author repeats (step, add, duplicate, save).
 */
export function QuizStudio(props: QuizStudioProps) {
  const { lessonTitle, questions, editing, pane, settings, status, showProblems, locked, onChange, onSelect, onAdd, onSettings, onSave, onDuplicate, onRemove, keptMinimum, onRetry, onClose } = props;
  const { t } = useTranslation("studio");
  const [filter, setFilter] = useState("");
  const filterRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  const isNew = editing !== null && !editing.id;
  const needle = filter.trim().toLocaleLowerCase();
  const shown = questions.map((q, i) => ({ q, n: i + 1 })).filter(({ q }) => !needle || q.text.toLocaleLowerCase().includes(needle));
  const current = editing && pane === "question" ? (isNew ? -1 : questions.findIndex((q) => q.id === editing.id)) : -2;
  const n = isNew ? questions.length + 1 : current + 1;
  const meta = editing ? kindOf(editing.type) : null;

  const step = (dir: 1 | -1) => {
    const order = shown.map(({ q }) => q);
    if (!order.length) return;
    const at = editing ? order.findIndex((q) => q.id && q.id === editing.id) : -1;
    const next = at < 0 ? (dir > 0 ? 0 : order.length - 1) : at + dir;
    if (order[next]) onSelect(order[next]);
  };

  // the current row stays in view as ↑ and ↓ (or J and K) step through a long list, and keeps the focus when the list had it
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>("button[aria-current=true]");
    if (!list || !row) return;
    const top = row.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTo({ top: top - 8 });
    if (list.contains(document.activeElement)) row.focus({ preventScroll: true });
  }, [current]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const inField = typing(e.target);
    if (mod(e) && e.code === "KeyS") onSave();
    else if (mod(e) && e.code === "Enter") {
      onSave();
      step(1);
    } else if (mod(e) && e.code === "KeyD" && editing?.id && !locked) onDuplicate();
    else if (e.altKey && (e.code === "ArrowDown" || e.code === "ArrowUp")) step(e.code === "ArrowDown" ? 1 : -1);
    else if (inField || e.altKey || mod(e)) return;
    else if (e.code === "KeyJ" || e.code === "ArrowDown") step(1);
    else if (e.code === "KeyK" || e.code === "ArrowUp") step(-1);
    else if (e.code === "KeyN" && !locked) onAdd(editing?.type ?? "SINGLE_CHOICE");
    else if (e.code === "Comma") onSettings();
    else if (e.code === "Slash") filterRef.current?.focus();
    else if ((e.code === "Delete" || e.code === "Backspace") && editing?.id && !locked && !keptMinimum) onRemove();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  const statusLine =
    status === "saving" ? <><LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />{t("editor.save.saving")}</>
    : status === "failed" ? <span className="inline-flex items-center gap-1.5 text-bad-strong"><CircleAlert aria-hidden className="size-3.5" />{t("editor.quiz.q.failed")}</span>
    : status === "dirty" ? t("editor.quiz.v2.unsaved")
    : t("editor.quiz.v2.saved");

  return (
    <StudioDialog
      title={t("editor.quiz.v2.studioTitle")}
      subtitle={lessonTitle}
      closeLabel={t("common.close")}
      onClose={onClose}
      initialFocus="[data-quiz-list] [aria-current=true], [data-quiz-list] button"
      className="flex h-[calc(100dvh-2rem)] w-full max-w-6xl flex-col overflow-hidden"
      footer={
        <>
          <span className="mr-auto hidden items-center gap-1.5 self-center text-xs text-fg-subtle lg:inline-flex">
            <Kbd>↑</Kbd><Kbd>↓</Kbd>{t("editor.quiz.v2.keys.step")}
            <span aria-hidden className="mx-2 h-3 w-px bg-line-strong" /><Kbd>N</Kbd>{t("editor.quiz.v2.keys.add")}
            <span aria-hidden className="mx-2 h-3 w-px bg-line-strong" /><Kbd>⌘D</Kbd>{t("editor.quiz.v2.keys.duplicate")}
            <span aria-hidden className="mx-2 h-3 w-px bg-line-strong" /><Kbd>⌘↵</Kbd>{t("editor.quiz.v2.keys.saveNext")}
          </span>
          <button type="button" onClick={onClose} className={btn("ghost")}>{t("common.close")}</button>
          {locked || pane !== "question" || !editing ? null : (
            <button type="button" onClick={onSave} disabled={status === "saved" || status === "saving"} className={btn("primary")}>
              {t("editor.quiz.v2.save")}<Kbd className="border-0 bg-transparent text-white/80 shadow-none ring-1 ring-inset ring-white/40 max-sm:hidden">⌘S</Kbd>
            </button>
          )}
        </>
      }
    >
      <div role="presentation" className="grid min-h-0 flex-1 grid-cols-[19rem_minmax(0,1fr)] max-md:block max-md:overflow-y-auto" onKeyDown={onKeyDown}>
        <aside aria-label={t("editor.quiz.questions")} className="flex min-h-0 flex-col border-r border-line bg-canvas max-md:border-b max-md:border-r-0">
          <div className="p-3 pb-2">
            <Tip label={t("editor.quiz.v2.filter")} keys="/">
              <label className="flex h-9 items-center gap-2 rounded-ctl bg-surface px-2.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand/50">
                <Search aria-hidden className="size-4 shrink-0 text-fg-subtle" />
                <input ref={filterRef} value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => { if (e.code === "Escape" && filter) { e.stopPropagation(); setFilter(""); } }} placeholder={t("editor.quiz.v2.filter")} aria-label={t("editor.quiz.v2.filter")} className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm placeholder:text-fg-subtle focus:ring-0" />
              </label>
            </Tip>
          </div>
          <ol ref={listRef} data-quiz-list className="m-0 min-h-0 flex-1 list-none overflow-y-auto px-2 pb-2 scrollbar-thin max-md:max-h-64 max-sm:max-h-40">
            {shown.map(({ q, n: number }) => {
              const type = kindOf(q.type);
              const TypeIcon = type.icon;
              const on = current >= 0 && questions[current]?.key === q.key;
              return (
                <li key={q.key}>
                  <button
                    type="button"
                    aria-current={on || undefined}
                    onClick={() => onSelect(q)}
                    className={cn(
                      "relative flex w-full items-start gap-2.5 rounded-sm px-2.5 py-2 text-left transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                      on ? "bg-surface shadow-xs ring-1 ring-line before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-brand" : "hover:bg-surface/70",
                    )}
                  >
                    <span className="w-5 shrink-0 pt-px text-right text-xs font-semibold tabular-nums text-fg-subtle">{number}</span>
                    <TypeIcon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-subtle" />
                    <span className="min-w-0 flex-1">
                      <span className={cn("line-clamp-2 block text-sm leading-snug", on ? "font-medium text-fg" : "text-fg-muted")}>{q.text || t("editor.quiz.v2.untitled")}</span>
                      <span className="mt-0.5 block truncate text-xs text-fg-subtle">{t(`editor.quiz.q.types.${type.key}`)}{q.type === "ESSAY" ? ` · ${t("editor.quiz.manual")}` : q.options.length ? ` · ${t("editor.quiz.q.optionCount", { count: q.options.length })}` : ""}</span>
                    </span>
                  </button>
                </li>
              );
            })}
            {isNew && pane === "question" ? (
              <li>
                <span aria-current className="relative flex w-full items-start gap-2.5 rounded-sm bg-surface px-2.5 py-2 shadow-xs ring-1 ring-line before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-brand">
                  <span className="w-5 shrink-0 pt-px text-right text-xs font-semibold tabular-nums text-fg-subtle">{n}</span>
                  <Plus aria-hidden className="mt-0.5 size-3.5 shrink-0 text-brand" />
                  <span className="min-w-0 flex-1 text-sm font-medium">{editing?.text || t("editor.quiz.v2.newQuestion")}<span className="block text-xs font-normal text-fg-subtle">{t("editor.quiz.v2.notSaved")}</span></span>
                </span>
              </li>
            ) : null}
            {shown.length === 0 && needle ? <li className="px-3 py-6 text-center text-sm text-fg-subtle">{t("editor.quiz.v2.noMatch")}</li> : null}
          </ol>
          <div className="grid gap-1 border-t border-line p-2">
            {locked ? null : (
              <Tip label={t("editor.quiz.v2.addTip")} side="right">
                <button type="button" onClick={() => onAdd(editing?.type ?? "SINGLE_CHOICE")} className="flex h-9 w-full items-center gap-2 rounded-sm px-2.5 text-sm font-semibold text-brand transition-colors duration-fast hover:bg-brand-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 [&_svg]:size-4">
                  <Plus aria-hidden />{t("editor.quiz.add")}<Kbd className="ml-auto max-sm:hidden">N</Kbd>
                </button>
              </Tip>
            )}
            <button type="button" onClick={onSettings} aria-current={pane === "settings" || undefined} className="flex h-9 w-full items-center gap-2 rounded-sm px-2.5 text-sm font-medium text-fg-muted transition-colors duration-fast hover:bg-surface hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 aria-[current=true]:bg-surface aria-[current=true]:text-fg aria-[current=true]:shadow-xs aria-[current=true]:ring-1 aria-[current=true]:ring-line [&_svg]:size-4">
              <Settings2 aria-hidden />{t("editor.quiz.v2.settingsTitle")}<Kbd className="ml-auto max-sm:hidden">,</Kbd>
            </button>
          </div>
        </aside>

        <div className="min-h-0 overflow-y-auto bg-surface scrollbar-thin">
          <div className="mx-auto max-w-3xl px-8 py-6 max-sm:px-4">
            {pane === "question" && editing && meta ? (
              <>
                <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 className="m-0 text-lg font-semibold">{t("editor.quiz.q.title", { n })}<span className="ml-1 text-sm font-normal text-fg-subtle">/ {isNew ? n : questions.length}</span></h3>
                  {editing.id ? <span className="inline-flex h-6 items-center gap-1.5 rounded-sm px-2 text-xs font-medium text-fg-muted ring-1 ring-line [&_svg]:size-3.5"><meta.icon aria-hidden />{t(`editor.quiz.q.types.${meta.key}`)}</span> : null}
                  {editing.id && meta.scored ? <span className="text-xs text-fg-subtle">{t(`editor.quiz.q.scoringModes.${SCORINGS.find((x) => x.value === editing.scoring)?.key ?? "allOrNothing"}`)}</span> : null}
                  <span role="status" className="ml-auto inline-flex items-center gap-1.5 text-xs text-fg-subtle">{statusLine}</span>
                  <span className="flex items-center gap-0.5">
                    <IconButton label={t("editor.quiz.v2.prev")} keys="↑" icon={ChevronUp} onClick={() => step(-1)} disabled={current <= 0} />
                    <IconButton label={t("editor.quiz.v2.next")} keys="↓" icon={ChevronDown} onClick={() => step(1)} disabled={current < 0 || current >= questions.length - 1} />
                    {locked ? null : !editing.id ? (
                      <IconButton label={t("editor.quiz.q.discard")} icon={Trash2} tone="bad" onClick={onRemove} />
                    ) : (
                      <>
                        <span aria-hidden className="mx-1 h-5 w-px bg-line" />
                        <IconButton label={t("editor.quiz.q.duplicate", { n })} keys="⌘D" icon={Copy} onClick={onDuplicate} />
                        <IconButton label={t("editor.quiz.q.remove", { n })} keys="Del" icon={Trash2} tone="bad" onClick={onRemove} disabled={Boolean(keptMinimum)} />
                      </>
                    )}
                  </span>
                </div>
                {editing.id && !locked && keptMinimum ? <p className="-mt-4 mb-4 text-right text-xs text-fg-muted">{t("editor.quiz.q.keptMinimum", { count: keptMinimum })}</p> : null}
                <fieldset disabled={locked} className="m-0 min-w-0 border-0 p-0">
                  <QuestionEditor key={editing.key} n={n} draft={editing} onChange={onChange} showProblems={showProblems} saving={status === "saving"} failed={status === "failed"} onRetry={onRetry} />
                </fieldset>
              </>
            ) : pane === "question" ? (
              <div className="grid justify-items-center gap-2 py-16 text-center">
                <b className="text-base font-semibold">{questions.length ? t("editor.quiz.v2.pick") : t("editor.quiz.empty")}</b>
                <span className="text-sm text-fg-muted">{t("editor.quiz.v2.pickHint")}</span>
                {locked ? null : <button type="button" onClick={() => onAdd("SINGLE_CHOICE")} className={btn("primary", "md", "mt-2")}><Plus aria-hidden />{t("editor.quiz.add")}</button>}
              </div>
            ) : null}
            <div hidden={pane !== "settings"}>
              <h3 className="m-0 text-lg font-semibold">{t("editor.quiz.v2.settingsTitle")}</h3>
              <p className="m-0 mb-6 mt-1 text-sm text-fg-muted">{t("editor.quiz.v2.settingsLead")}</p>
              {settings}
            </div>
          </div>
        </div>
      </div>
    </StudioDialog>
  );
}
