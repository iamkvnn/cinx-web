import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, ChevronRight, CircleAlert, Loader, X } from "lucide-react";
import { StatusDot } from "@/features/player/components/lab/a/marks";
import { cn } from "@/shared/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { Tip } from "../../../ui/Tip";
import { CHIP, ICON } from "../s3/chip-style";
import type { CheckKind, Issue, Target, TaskState } from "./model";

/** A task's or the setup's verdict as one dot: lime check, red mark, a spinner while the check is on it, dashed when there is none. */
export function TaskDot({ state, label }: { state: TaskState; label: string }) {
  const dot = state === "run" ? <Loader aria-hidden className="size-3.5 animate-spin text-brand motion-reduce:animate-none" /> : <StatusDot status={state === "ok" ? "PASSED" : state === "bad" ? "WRONG_ANSWER" : "pending"} size="sm" />;
  return <span role="img" aria-label={label} className="inline-flex size-4 shrink-0 items-center justify-center">{dot}</span>;
}

/**
 * One cell of the matrix: the glyph is what happened (✕ or ✓), its colour whether that is what the check requires.
 * Before must fail, solve must succeed, after must pass.
 */
export function Glyph({ actual, required, label, className }: { actual: boolean | null; required: boolean; label: string; className?: string }) {
  if (actual === null) return <span role="img" aria-label={label} className={cn("inline-flex size-5 items-center justify-center text-fg-subtle", className)}>–</span>;
  const good = actual === required;
  const Icon = actual ? Check : X;
  return (
    <span role="img" aria-label={label} className={cn("inline-grid size-5 shrink-0 place-items-center rounded-full ring-1 ring-inset [&_svg]:size-3", good ? "bg-ok-subtle text-ok-strong ring-ok/40" : "bg-bad-subtle text-bad-strong ring-bad/50", className)}>
      <Icon aria-hidden strokeWidth={3} />
    </span>
  );
}

function IssueRow({ issue, onJump }: { issue: Issue; onJump?: (t: Target) => void }) {
  const body = (
    <>
      {issue.tone === "bad" ? <StatusDot status="WRONG_ANSWER" size="sm" /> : <CircleAlert aria-hidden className="size-4 shrink-0 text-warn" />}
      <span className="min-w-0 flex-1 text-sm leading-snug text-fg">
        {issue.text}
        {issue.detail ? <span className="mt-0.5 line-clamp-4 font-code text-xs wrap-break-word text-fg-muted">{issue.detail}</span> : null}
      </span>
    </>
  );
  if (!issue.target || !onJump) return <li className="flex items-start gap-2.5 px-2.5 py-2 [&>span:first-child]:mt-0.5">{body}</li>;
  const target = issue.target;
  return (
    <li>
      <button type="button" onClick={() => onJump(target)} className="group flex w-full items-start gap-2.5 rounded-sm px-2.5 py-2 text-left transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&>span:first-child]:mt-0.5">
        {body}
        <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-subtle transition-transform duration-fast group-hover:translate-x-0.5" />
      </button>
    </li>
  );
}

/** The issues as a list; each line jumps to the script or the field at fault. */
export function IssueList({ issues, onJump, className }: { issues: Issue[]; onJump?: (t: Target) => void; className?: string }) {
  return <ul className={cn("m-0 grid list-none gap-0.5 p-0", className)}>{issues.map((i) => <IssueRow key={i.key} issue={i} onJump={onJump} />)}</ul>;
}

interface ChipProps {
  check: { kind: CheckKind; text: string };
  issues: Issue[];
  next: number;
  onJump?: (t: Target) => void;
  onRetry?: () => void;
  /** a summary of the last check, opened from the chip in any state (the summary lives here) */
  summary?: ReactNode;
}

/** The check as one live chip: Chưa kiểm → Đang kiểm · Giải → Đã kiểm, or the count of what is wrong. With something to show it opens a popover. */
export function EnvCheckChip({ check, issues, next, onJump, onRetry, summary }: ChipProps) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const [jumped, setJumped] = useState(false);
  const bad = check.kind === "issues" && issues.some((i) => i.tone === "bad");
  const inner = (
    <span key={check.kind + check.text} className="s3-swap inline-flex items-center gap-1.5">
      {check.kind === "issues" && !bad ? <CircleAlert aria-hidden className="size-4 text-warn" /> : ICON[check.kind]}
      {check.text}
    </span>
  );
  const hasPop = check.kind === "issues" || Boolean(summary);
  if (!hasPop) {
    return (
      <span role="status" className={cn(CHIP, check.kind === "error" && "text-bad-strong")}>
        {inner}
        {check.kind === "error" && onRetry ? <button type="button" onClick={onRetry} className="ml-1 rounded-sm text-sm font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{t("editor.lab.common.retry")}</button> : null}
      </span>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tip label={t(check.kind === "issues" ? "editor.lab.chip.review" : "editor.labEnv.chip.summary")}>
        <PopoverTrigger asChild>
          <button type="button" className={cn(CHIP, "transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", bad ? "text-bad-strong ring-bad/40" : check.kind === "issues" && "text-warn-strong")}>
            <span role="status" className="inline-flex items-center gap-1.5">{inner}</span>
            <ChevronDown aria-hidden className={cn("size-3.5 text-fg-subtle transition-transform duration-fast", open && "rotate-180")} />
          </button>
        </PopoverTrigger>
      </Tip>
      <PopoverContent className="z-float w-[26rem] max-w-[calc(100vw-2rem)] p-1.5" onCloseAutoFocus={(e) => { if (jumped) e.preventDefault(); setJumped(false); }}>
        {check.kind === "issues" ? (
          <>
            <p className="m-0 px-2.5 pb-1 pt-1.5 text-xs font-semibold text-fg-subtle">{t("editor.lab.chip.before", { version: next })}</p>
            <IssueList issues={issues} onJump={onJump ? (target) => { setJumped(true); setOpen(false); onJump(target); } : undefined} />
          </>
        ) : null}
        {summary}
      </PopoverContent>
    </Popover>
  );
}
