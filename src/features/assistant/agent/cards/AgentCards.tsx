import type { ReactNode } from "react";
import { Check, Circle, Eye, LoaderCircle, MessageCircleQuestion, Palette, Redo2, RefreshCw, ShieldCheck, Sparkles, Square, TriangleAlert, Undo2, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

/**
 * The shared agent cards: how CozX asks, proposes, reports progress, shows an edit and asks permission in any
 * conversation (Claude Code's plan, todo, diff and permission prompts, in the product's words).
 */

type Tone = "ai" | "brand" | "ok" | "warn" | "bad";

const TILE: Record<Tone, string> = {
  ai: "bg-ai-subtle text-ai",
  brand: "bg-brand-subtle text-brand",
  ok: "bg-ok-subtle text-ok-strong",
  warn: "bg-warn-subtle text-warn-strong",
  bad: "bg-bad-subtle text-bad-strong",
};

const ACTION = {
  primary: "bg-brand text-on-brand shadow-xs hover:bg-brand-hover",
  ghost: "bg-surface text-fg ring-1 ring-inset ring-line-strong hover:bg-soft",
  plain: "text-fg-muted hover:bg-soft hover:text-fg",
} as const;

/** A card's button: the card kit's own sizes, so every card's actions line up. */
export function CardAction({ variant = "ghost", icon: Icon, children, onClick, className, disabled }: { variant?: keyof typeof ACTION; icon?: LucideIcon; children: ReactNode; onClick?: () => void; className?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "disabled:cursor-not-allowed disabled:opacity-55 inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-ctl px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 [&_svg]:size-3.5",
        ACTION[variant],
        className,
      )}
    >
      {Icon ? <Icon aria-hidden /> : null}
      {children}
    </button>
  );
}

/** The frame every card shares: an icon tile, a title line with its meta, the body, and a footer of actions. */
export function AgentCard({ tone = "ai", icon: Icon, title, meta, children, footer, emphasis, className }: { tone?: Tone; icon: LucideIcon; title: ReactNode; meta?: ReactNode; children?: ReactNode; footer?: ReactNode; emphasis?: boolean; className?: string }) {
  return (
    <section className={cn("overflow-hidden rounded-xl bg-surface shadow-xs ring-1 ring-line animate-fade-up motion-reduce:animate-none", emphasis && "ring-2 ring-brand/35 shadow-md", className)}>
      <header className="flex items-start gap-2.5 px-3.5 pb-2 pt-3">
        <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-3.5", TILE[tone])}><Icon /></span>
        <div className="min-w-0 flex-1 pt-0.5">
          <b className="block text-sm font-extrabold leading-snug text-fg">{title}</b>
          {meta ? <span className="mt-0.5 block text-xs text-fg-subtle tabular-nums">{meta}</span> : null}
        </div>
      </header>
      {children ? <div className="px-3.5 pb-3">{children}</div> : null}
      {footer ? <footer className="flex flex-wrap items-center gap-2 bg-canvas/70 px-3.5 py-2.5">{footer}</footer> : null}
    </section>
  );
}

/** CozX's own words between cards: plain text, no bubble, the way an answer reads. */
export function AgentSays({ children }: { children: ReactNode }) {
  return <p className="m-0 text-sm leading-relaxed text-fg">{children}</p>;
}

/** What the user typed, as the chat already draws it. */
export function UserSays({ children }: { children: ReactNode }) {
  return <p className="m-0 max-w-[85%] self-end whitespace-pre-wrap rounded-2xl rounded-br-sm bg-soft px-3.5 py-2 text-sm">{children}</p>;
}

export interface QuestionOption {
  label: string;
  hint?: string;
}

/** A question CozX needs answered before it works: options to press, one answered line once picked. */
export function QuestionCard({ step, question, options, picked, onPick }: { step?: string; question: string; options: QuestionOption[]; picked?: number; onPick?: (index: number) => void }) {
  const { t } = useTranslation("assistant");
  if (picked !== undefined && options[picked]) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl bg-canvas px-3.5 py-2.5 text-sm">
        <MessageCircleQuestion aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <div className="min-w-0 flex-1">
          <span className="block text-fg-muted">{question}</span>
          <b className="mt-1 block font-bold text-fg">{options[picked].label}</b>
        </div>
      </div>
    );
  }
  return (
    <AgentCard tone="ai" icon={MessageCircleQuestion} title={question} meta={step}>
      <div role="radiogroup" aria-label={question} className="flex flex-col gap-1.5">
        {options.map((option, index) => (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={false}
            onClick={() => onPick?.(index)}
            className="group flex items-start gap-3 rounded-lg bg-canvas px-3 py-2.5 text-left ring-1 ring-transparent transition-[background-color,box-shadow] duration-fast hover:bg-brand-subtle/60 hover:ring-brand/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-surface text-xs font-bold text-fg-muted ring-1 ring-line tabular-nums group-hover:text-brand">{index + 1}</span>
            <span className="min-w-0 flex-1">
              <b className="block text-sm font-bold leading-snug text-fg">{option.label}</b>
              {option.hint ? <span className="mt-0.5 block text-xs leading-snug text-fg-muted">{option.hint}</span> : null}
            </span>
          </button>
        ))}
      </div>
      <p className="m-0 mt-2 text-xs text-fg-subtle">{t("cards.question.orType")}</p>
    </AgentCard>
  );
}

export interface PlanItem {
  icon: LucideIcon;
  title: string;
  meta?: string;
  /** new in the plan, or what the user asked to change */
  fresh?: boolean;
}

export interface PlanGroup {
  title?: string;
  items: PlanItem[];
}

/** A plan to approve before CozX spends credits on it: an outline of scenes, or of chapters and lessons. */
export function PlanCard({ title, meta, groups, approvedAt, declined, busy, onApprove, onRevise }: { title: string; meta?: string; groups: PlanGroup[]; approvedAt?: string; declined?: boolean; busy?: boolean; onApprove?: () => void; onRevise?: () => void }) {
  const { t } = useTranslation("assistant");
  const starts = groups.map((_, g) => groups.slice(0, g).reduce((sum, group) => sum + group.items.length, 0));
  return (
    <AgentCard
      tone={approvedAt ? "ok" : "ai"}
      icon={approvedAt ? Check : Sparkles}
      title={title}
      meta={meta}
      emphasis={!approvedAt}
      footer={
        approvedAt ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ok-strong"><Check aria-hidden className="size-3.5" />{t("cards.plan.approved", { time: approvedAt })}</span>
        ) : declined ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fg-subtle">{t("cards.plan.declined")}</span>
        ) : (
          <>
            <CardAction variant="primary" icon={Check} onClick={onApprove} disabled={busy}>{t("cards.plan.approve")}</CardAction>
            <CardAction variant="plain" onClick={onRevise}>{t("cards.plan.revise")}</CardAction>
            <span className="ml-auto text-xs text-fg-subtle">{t("cards.plan.nothingYet")}</span>
          </>
        )
      }
    >
      <div className="flex flex-col gap-2.5">
        {groups.map((group, g) => (
          <div key={g} className="flex flex-col">
            {group.title ? <b className="mb-1 text-xs font-extrabold text-fg">{group.title}</b> : null}
            <ol className="m-0 flex list-none flex-col divide-y divide-line/70 p-0">
              {group.items.map((item, i) => {
                const n = starts[g] + i + 1;
                const Icon = item.icon;
                return (
                  <li key={`${g}-${item.title}`} className="flex min-h-9 items-center gap-2.5 py-1.5 text-sm">
                    <span className="w-4 shrink-0 text-right text-xs font-bold text-fg-subtle tabular-nums">{n}</span>
                    <Icon aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
                    <span className="min-w-0 flex-1 truncate text-fg">{item.title}</span>
                    {item.fresh ? <span className="shrink-0 rounded-sm bg-ai-subtle px-1.5 py-0.5 text-xs font-bold leading-none text-ai">{t("cards.plan.new")}</span> : null}
                    {item.meta ? <span className="shrink-0 text-xs text-fg-subtle tabular-nums">{item.meta}</span> : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </AgentCard>
  );
}

export type TodoState = "done" | "doing" | "todo" | "failed";

export interface TodoItem {
  label: string;
  state: TodoState;
  note?: string;
}

/** What CozX is doing right now, ticked off as it goes; stoppable. */
export function TodoCard({ title, items, percent, onStop }: { title: string; items: TodoItem[]; percent?: number; onStop?: () => void }) {
  const { t } = useTranslation("assistant");
  const done = items.filter((i) => i.state === "done").length;
  const value = percent ?? Math.round((done / Math.max(items.length, 1)) * 100);
  const running = items.some((i) => i.state === "doing");
  return (
    <AgentCard
      tone="brand"
      icon={running ? LoaderCircle : Check}
      title={title}
      meta={percent !== undefined ? `${value}%` : t("cards.todo.count", { done, total: items.length })}
      className={running ? "[&_header_svg]:animate-spin [&_header_svg]:motion-reduce:animate-none" : undefined}
    >
      <div className="mb-2.5 h-1 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={title}>
        <span className="block h-full rounded-full bg-brand transition-[width] duration-slow ease-standard" style={{ width: `${value}%` }} />
      </div>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {items.map((item) => (
          <li key={item.label} className={cn("flex min-h-6 items-center gap-2 text-sm", item.state === "todo" ? "text-fg-subtle" : "text-fg")}>
            {item.state === "done" ? <Check aria-hidden className="size-3.5 shrink-0 text-ok-strong" />
              : item.state === "doing" ? <LoaderCircle aria-hidden className="size-3.5 shrink-0 animate-spin text-brand motion-reduce:animate-none" />
              : item.state === "failed" ? <TriangleAlert aria-hidden className="size-3.5 shrink-0 text-bad" />
              : <Circle aria-hidden className="size-3.5 shrink-0 text-line-strong" />}
            <span className={cn("min-w-0 flex-1 truncate", item.state === "doing" && "font-semibold")}>{item.label}</span>
            {item.note ? <span title={item.note} className="max-w-[45%] shrink-0 truncate text-xs text-fg-subtle tabular-nums">{item.note}</span> : null}
          </li>
        ))}
      </ul>
      {onStop && running ? (
        <div className="mt-2.5 flex">
          <CardAction variant="ghost" icon={Square} onClick={onStop}>{t("cards.todo.stop")}</CardAction>
        </div>
      ) : null}
    </AgentCard>
  );
}

/** An edit CozX already made: what it touched, before and after, and the way back. */
export function ChangeCard({ title, target, before, after, undone, onOpen, onUndo }: { title: string; target: string; before?: string; after: string; undone?: boolean; onOpen?: () => void; onUndo?: () => void }) {
  const { t } = useTranslation("assistant");
  return (
    <AgentCard
      tone={undone ? "warn" : "ok"}
      icon={undone ? Undo2 : Check}
      title={undone ? t("cards.change.undone") : title}
      meta={target}
      footer={
        <>
          <CardAction variant="ghost" icon={Eye} onClick={onOpen}>{t("cards.change.open")}</CardAction>
          <CardAction variant="plain" icon={undone ? Redo2 : Undo2} onClick={onUndo}>{undone ? t("cards.change.redo") : t("cards.change.undo")}</CardAction>
        </>
      }
    >
      <div className={cn("flex flex-col gap-1 text-sm leading-relaxed", undone && "opacity-60")}>
        {/* the clamp sits on the text, not the padded box, so a cut line never shows in the padding */}
        {before ? <p className="m-0 rounded-md bg-bad-subtle/60 px-2.5 py-1.5 text-fg-muted"><span className="line-clamp-2 line-through decoration-bad/40">{before}</span></p> : null}
        <p className="m-0 rounded-md bg-ok-subtle/70 px-2.5 py-1.5 text-fg"><span className="line-clamp-3">{after}</span></p>
      </div>
    </AgentCard>
  );
}

export interface Fact {
  label: string;
  value: ReactNode;
}

/** A step that costs money, reaches learners or cannot be undone: CozX waits here until the user says yes. */
export function PermissionCard({ title, facts, note, allowLabel, allowedAt, allowDisabled, onAllow, onLater }: { title: string; facts: Fact[]; note?: ReactNode; allowLabel: string; allowedAt?: string; allowDisabled?: boolean; onAllow?: () => void; onLater?: () => void }) {
  const { t } = useTranslation("assistant");
  return (
    <AgentCard
      tone={allowedAt ? "ok" : "warn"}
      icon={ShieldCheck}
      title={title}
      meta={allowedAt ? t("cards.permit.allowed", { time: allowedAt }) : t("cards.permit.waiting")}
      emphasis={!allowedAt}
      footer={
        allowedAt ? undefined : (
          <>
            <CardAction variant="primary" onClick={onAllow} disabled={allowDisabled}>{allowLabel}</CardAction>
            <CardAction variant="plain" onClick={onLater}>{t("cards.permit.later")}</CardAction>
          </>
        )
      }
    >
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
        {facts.map((fact) => (
          <div key={fact.label} className="contents">
            <dt className="text-fg-muted">{fact.label}</dt>
            <dd className="m-0 text-right font-semibold text-fg tabular-nums">{fact.value}</dd>
          </div>
        ))}
      </dl>
      {note ? <p className="m-0 mt-2.5 text-xs leading-relaxed text-fg-muted">{note}</p> : null}
    </AgentCard>
  );
}

/** What came out at the end: a preview slot, what it is, and where it went. */
export function ResultCard({ title, meta, preview, actions }: { title: string; meta?: string; preview?: ReactNode; actions?: ReactNode }) {
  return (
    <AgentCard tone="ok" icon={Check} title={title} meta={meta} footer={actions}>
      {preview ? <div className="overflow-hidden rounded-lg ring-1 ring-line">{preview}</div> : null}
    </AgentCard>
  );
}

export interface StyleOption {
  label: string;
  mood?: string;
  /** the option's frames, drawn by the caller with the scene library */
  preview: ReactNode;
}

/**
 * Three looks for the course's lessons to pick from (spec ai-lesson-styles, UC-AIS-03): side by side where the card is wide
 * enough, stacked below that. Once answered it folds to one line. `locked` says why the buttons are off (an editor).
 */
export function StyleOptionsCard({ title, options, answer, locked, disabled, pending, failure, onPick, onSkip }: { title: string; options: StyleOption[]; answer?: string; locked?: string; disabled?: boolean; pending?: number | "skip" | null; failure?: string; onPick?: (index: number) => void; onSkip?: () => void }) {
  const { t } = useTranslation("assistant");
  if (answer !== undefined) {
    return (
      <div className="flex items-start gap-2.5 rounded-xl bg-canvas px-3.5 py-2.5 text-sm">
        <Palette aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span className="min-w-0 flex-1 text-fg-muted">{title}</span>
        <b className="min-w-0 max-w-[50%] shrink-0 truncate font-bold text-fg">{answer}</b>
      </div>
    );
  }
  const off = Boolean(locked) || Boolean(disabled) || (pending !== null && pending !== undefined);
  return (
    <AgentCard
      tone="ai"
      icon={Palette}
      title={title}
      emphasis
      footer={
        <>
          <CardAction variant="plain" onClick={onSkip} disabled={off} icon={pending === "skip" ? LoaderCircle : undefined} className="[&_svg]:animate-spin motion-reduce:[&_svg]:animate-none">{t("lessonStyle.options.skip")}</CardAction>
          {locked ? <span className="min-w-0 flex-1 text-xs leading-snug text-fg-muted">{locked}</span> : null}
          {failure ? <span role="alert" className="min-w-0 flex-1 text-xs font-bold leading-snug text-bad-strong">{failure}</span> : null}
        </>
      }
    >
      {/* side by side from 340px of card width: the column's default 420px, not the phone sheet */}
      <div className="@container">
        <div className="grid gap-2 @min-[21.25rem]:grid-cols-3">
          {options.map((option, index) => (
            <div key={option.label} className="flex min-w-0 flex-col gap-2 rounded-lg bg-canvas p-2">
              <div className="min-w-0">
                <b className="block text-xs font-extrabold leading-snug text-fg">{option.label}</b>
                {option.mood ? <span className="mt-0.5 block text-xs leading-snug text-fg-muted">{option.mood}</span> : null}
              </div>
              <div className="mt-auto flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-1.5 @min-[21.25rem]:grid-cols-1">{option.preview}</div>
                <CardAction variant="ghost" onClick={() => onPick?.(index)} disabled={off} icon={pending === index ? LoaderCircle : undefined} className="w-full [&_svg]:animate-spin motion-reduce:[&_svg]:animate-none">
                  {t("lessonStyle.options.pick")}<span className="sr-only"> {option.label}</span>
                </CardAction>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AgentCard>
  );
}

/**
 * CozX changed the course's look: the frames before and after, and the way back. An art-direction change also carries its
 * concept sentence and a "Thử ý khác" button that asks for another idea.
 */
export function StyleChangedCard({ before, after, undone, busy, locked, failure, title, undoneTitle, concept, onUndo, onRetry }: { before: ReactNode; after: ReactNode; undone?: boolean; busy?: boolean; locked?: string; failure?: string; title?: string; undoneTitle?: string; concept?: string; onUndo?: () => void; onRetry?: () => void }) {
  const { t } = useTranslation("assistant");
  return (
    <AgentCard
      tone={undone ? "warn" : "ok"}
      icon={undone ? Undo2 : Palette}
      title={undone ? (undoneTitle ?? t("lessonStyle.changed.undone")) : (title ?? t("lessonStyle.changed.title"))}
      footer={
        <>
          <CardAction variant="plain" icon={busy ? LoaderCircle : undone ? Redo2 : Undo2} disabled={busy || Boolean(locked)} onClick={onUndo} className={busy ? "[&_svg]:animate-spin motion-reduce:[&_svg]:animate-none" : undefined}>{undone ? t("cards.change.redo") : t("cards.change.undo")}</CardAction>
          {onRetry ? <CardAction variant="ghost" icon={RefreshCw} disabled={busy || Boolean(locked)} onClick={onRetry}>{t("lessonStyle.changed.retry")}</CardAction> : null}
          {locked ? <span className="min-w-0 flex-1 text-xs leading-snug text-fg-muted">{locked}</span> : null}
          {failure ? <span role="alert" className="min-w-0 flex-1 text-xs font-bold leading-snug text-bad-strong">{failure}</span> : null}
        </>
      }
    >
      {concept ? <p className="m-0 mb-2 text-sm leading-snug text-fg">{concept}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        {([[t("lessonStyle.changed.before"), before, undone], [t("lessonStyle.changed.after"), after, !undone]] as const).map(([name, frame, current]) => (
          <div key={name} className={cn("flex min-w-0 flex-col gap-1.5", !current && "opacity-60")}>
            <span className="text-xs font-bold text-fg-subtle">{name}</span>
            {frame}
          </div>
        ))}
      </div>
    </AgentCard>
  );
}
