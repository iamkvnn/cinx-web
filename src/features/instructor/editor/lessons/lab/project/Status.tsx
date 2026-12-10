import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronRight, CircleAlert } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { StatusDot } from "@/features/player/components/lab/a/marks";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { Tip } from "../../../ui/Tip";
import { CHIP, ICON } from "../s3/chip-style";
import type { CheckKind, Issue, Target } from "./model";

function IssueRow({ issue, onJump }: { issue: Issue; onJump?: (t: Target) => void }) {
  const body = (
    <>
      {issue.tone === "bad" ? <StatusDot status="WRONG_ANSWER" size="sm" /> : <CircleAlert aria-hidden className="size-4 shrink-0 text-warn" />}
      <span className="min-w-0 flex-1 text-sm leading-snug text-fg">{issue.text}</span>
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

/** The issues as a list; each line jumps to the file or the test at fault. */
export function IssueList({ issues, onJump, className }: { issues: Issue[]; onJump?: (t: Target) => void; className?: string }) {
  return <ul className={cn("m-0 grid list-none gap-0.5 p-0", className)}>{issues.map((i) => <IssueRow key={i.key} issue={i} onJump={onJump} />)}</ul>;
}

/** The check as one live chip: Đang lưu… → Đang kiểm… → Đã kiểm, or the count of what is wrong, opening the list. */
export function CheckChip({ check, issues, next, onJump, onRetry }: { check: { kind: CheckKind; text: string }; issues: Issue[]; next: number; onJump?: (t: Target) => void; onRetry?: () => void }) {
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const [jumped, setJumped] = useState(false);
  const inner = <span key={check.kind + check.text} className="s3-swap inline-flex items-center gap-1.5">{ICON[check.kind]}{check.text}</span>;
  if (check.kind === "issues") {
    const bad = issues.some((i) => i.tone === "bad");
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <Tip label={t("editor.lab.chip.review")}>
          <PopoverTrigger asChild>
            <button type="button" className={cn(CHIP, "transition-colors duration-fast hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40", bad ? "text-bad-strong ring-bad/40" : "text-warn-strong")}>
              <span role="status" className="inline-flex items-center gap-1.5">{bad ? inner : <span key={check.text} className="s3-swap inline-flex items-center gap-1.5"><CircleAlert aria-hidden className="size-4 text-warn" />{check.text}</span>}</span>
              <ChevronDown aria-hidden className={cn("size-3.5 transition-transform duration-fast", open && "rotate-180")} />
            </button>
          </PopoverTrigger>
        </Tip>
        <PopoverContent className="z-float w-96 max-w-[calc(100vw-2rem)] p-1.5" onCloseAutoFocus={(e) => { if (jumped) e.preventDefault(); setJumped(false); }}>
          <p className="m-0 px-2.5 pb-1 pt-1.5 text-xs font-semibold text-fg-subtle">{t("editor.lab.chip.before", { version: next })}</p>
          <IssueList issues={issues} onJump={onJump ? (target) => { setJumped(true); setOpen(false); onJump(target); } : undefined} />
        </PopoverContent>
      </Popover>
    );
  }
  return (
    <span role="status" className={cn(CHIP, check.kind === "error" && "text-bad-strong")}>
      {inner}
      {check.kind === "error" && onRetry ? <button type="button" onClick={onRetry} className="ml-1 rounded-sm text-sm font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">{t("editor.lab.common.retry")}</button> : null}
    </span>
  );
}
