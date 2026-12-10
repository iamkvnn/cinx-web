import { useState, type KeyboardEvent } from "react";
import { useTranslation, Trans } from "react-i18next";
import { ArrowRight, ChevronDown, ChevronRight, CircleAlert, Hourglass, History, Loader, Lock, Rocket, Users } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { StatusDot } from "@/features/player/components/lab/a/marks";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/Popover";
import { btn } from "../../../../ui/classes";
import { Kbd } from "../../../ui/Kbd";
import { IconButton, Tip } from "../../../ui/Tip";
import type { LabStudioSession } from "../use-lab-studio";
import { CHIP, ICON } from "./chip-style";
import { ago, type CheckKind, type Issue, type Target } from "./model";

/** What the live line, the release button and the versions list read: a code lab and a project lab both have it. */
export type ReleaseSession = Pick<LabStudioSession, "live" | "changedSinceRelease" | "releasing" | "release" | "releases"> & {
  /** Environment labs count a release that waits for review or was rejected, so the next version is not `live + 1`. */
  nextVersion?: number;
};

/** One line of what blocks the release; it jumps to the test case or the language at fault. */
function IssueRow({ issue, onJump }: { issue: Issue; onJump?: (t: Target) => void }) {
  const body = (
    <>
      {issue.tone === "bad" ? <StatusDot status={issue.status ?? "WRONG_ANSWER"} size="sm" /> : <CircleAlert aria-hidden className="size-4 shrink-0 text-warn" />}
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

/** The issues as a list, for the phone's state view and the chip's popover. */
export function IssueList({ issues, onJump, className }: { issues: Issue[]; onJump?: (t: Target) => void; className?: string }) {
  return <ul className={cn("m-0 grid list-none gap-0.5 p-0", className)}>{issues.map((i) => <IssueRow key={i.key} issue={i} onJump={onJump} />)}</ul>;
}

/**
 * The check as one live chip: Đang lưu… → Đang kiểm… → Đã kiểm, or the count of what is wrong. With something wrong
 * it opens the list, each line jumping to where the fix is.
 */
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
          <IssueList issues={issues} onJump={onJump ? (t) => { setJumped(true); setOpen(false); onJump(t); } : undefined} />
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

/** "v1 đang dùng · 38 học viên" and whether the draft differs from it. */
export function LiveLine({ s, className }: { s: ReleaseSession; className?: string }) {
  const { t } = useTranslation("studio");
  if (!s.live) return <span className={cn("text-sm text-fg-muted", className)}>{t("editor.lab.live.none")}</span>;
  return (
    <span className={cn("inline-flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-fg-muted", className)}>
      <span><Trans t={t} i18nKey="editor.lab.live.inUse" count={s.live.learners} values={{ version: s.live.version }} components={{ b: <b className="font-semibold text-fg" /> }} /></span>
      {s.changedSinceRelease ? <span className="font-medium text-warn-strong">{t("editor.lab.live.differs", { version: s.live.version })}</span> : <span className="text-fg-subtle">{t("editor.lab.live.same", { version: s.live.version })}</span>}
    </span>
  );
}

interface ReleaseProps {
  s: ReleaseSession;
  ready: boolean;
  block: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "button": the header's button; "link": the quiet action on the lesson page */
  look?: "button" | "link";
  /** The release goes to an admin first (a ROOT machine): the words say "Gửi duyệt", not "Phát hành". */
  toReview?: boolean;
}

/** The release button and its small panel: what current learners keep, and that a release never changes. */
export function ReleaseButton({ s, ready, block, open, onOpenChange, look = "button", toReview }: ReleaseProps) {
  const { t } = useTranslation("studio");
  const next = s.nextVersion ?? (s.live?.version ?? 0) + 1;
  const word = toReview ? "editor.labEnv.release.review" : "editor.lab.release.button";
  const go = () => {
    if (!ready || s.releasing) return;
    s.release();
  };
  const keys = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && (e.code === "Enter" || e.code === "NumpadEnter")) {
      e.preventDefault();
      e.stopPropagation();
      go();
    }
  };
  const trigger = look === "link" ? (
    <button type="button" className="-my-1 inline-flex min-h-7 items-center gap-1.5 rounded-sm px-1 text-sm font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5">{toReview ? <Hourglass aria-hidden /> : <Rocket aria-hidden />}{t(word, { version: next })}</button>
  ) : (
    <button
      key={ready || s.releasing ? "ready" : "asleep"}
      type="button"
      data-s3-release
      aria-disabled={!ready || undefined}
      onClick={(e) => { if (!ready) e.preventDefault(); }}
      className={btn(ready || s.releasing ? "primary" : "ghost", "md", cn(ready || s.releasing ? "s3-wake" : "cursor-not-allowed text-fg-subtle"))}
    >
      {toReview ? <Hourglass aria-hidden /> : <Rocket aria-hidden />}{s.live && !s.changedSinceRelease && !s.releasing ? t("editor.lab.release.plain") : t(word, { version: next })}
    </button>
  );
  return (
    <Popover open={(ready || s.releasing) && open} onOpenChange={(o) => onOpenChange((ready || s.releasing) && o)}>
      <Tip label={ready ? t(toReview ? "editor.labEnv.release.reviewTip" : "editor.lab.release.tip", { version: next }) : (block ?? "")} keys={ready ? "⌘⇧↵" : undefined}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      </Tip>
      <PopoverContent align="end" className="z-float w-96 max-w-[calc(100vw-2rem)] p-0" onKeyDown={keys}>
        <div className="grid gap-3 p-4">
          <h3 className="m-0 text-base font-semibold">{t(word, { version: next })}</h3>
          <ul className="m-0 grid list-none gap-2 p-0 text-sm leading-snug text-fg-muted [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-subtle">
            {s.live ? (
              <li className="flex gap-2.5"><Users aria-hidden /><span><Trans t={t} i18nKey={toReview ? "editor.labEnv.release.reviewKeep" : "editor.lab.release.keep"} count={s.live.learners} values={{ version: s.live.version }} components={{ b: <b className="font-semibold text-fg" /> }} /></span></li>
            ) : null}
            <li className="flex gap-2.5"><ArrowRight aria-hidden /><span>{toReview ? t("editor.labEnv.release.reviewWho", { version: next }) : s.live ? t("editor.lab.release.newRuns", { version: next }) : t("editor.lab.release.firstRun")}</span></li>
            <li className="flex gap-2.5"><Lock aria-hidden /><span>{t("editor.lab.release.frozen", { version: next, next: next + 1 })}</span></li>
          </ul>
        </div>
        <div className="flex items-center justify-end gap-2 rounded-b-lg border-t border-line bg-canvas px-4 py-3">
          <button type="button" onClick={() => onOpenChange(false)} className={btn("ghost", "sm")}>{t("editor.lab.common.cancel")}</button>
          <button type="button" onClick={go} disabled={s.releasing} aria-busy={s.releasing || undefined} className={btn("primary", "sm")}>
            {s.releasing ? <Loader aria-hidden className="animate-spin motion-reduce:animate-none" /> : toReview ? <Hourglass aria-hidden /> : <Rocket aria-hidden />}
            {s.releasing ? t(toReview ? "editor.labEnv.release.reviewing" : "editor.lab.release.releasing") : t(word, { version: next })}
            <Kbd className="border-0 bg-transparent text-white/80 shadow-none ring-1 ring-inset ring-white/40">⌘↵</Kbd>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Every release, newest first, with the draft on top: a menu to see what learners are on. */
export function Versions({ s, now }: { s: ReleaseSession; now: number }) {
  const { t } = useTranslation("studio");
  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton label={t("editor.lab.versions.label")} icon={History} />
      </PopoverTrigger>
      <PopoverContent align="end" className="z-float w-80 max-w-[calc(100vw-2rem)] p-1.5">
        <VersionList s={s} now={now} />
      </PopoverContent>
    </Popover>
  );
}

export function VersionList({ s, now }: { s: ReleaseSession; now: number }) {
  const { t } = useTranslation("studio");
  return (
    <ol className="m-0 grid list-none gap-0.5 p-0">
      <li className="flex items-start gap-2.5 rounded-sm px-2.5 py-2">
        <span className="mt-0.5 w-10 shrink-0 whitespace-nowrap text-sm font-semibold text-fg-subtle">{t("editor.lab.versions.draft")}</span>
        <span className="min-w-0 flex-1 text-sm text-fg-muted">{s.live ? t(s.changedSinceRelease ? "editor.lab.versions.differs" : "editor.lab.versions.same", { version: s.live.version }) : t("editor.lab.versions.never")}</span>
      </li>
      {s.releases.map((r) => {
        const at = ago(r.publishedAt ?? r.createdAt, now, t);
        return (
          <li key={r.id} className="flex items-start gap-2.5 rounded-sm px-2.5 py-2">
            <span className="mt-0.5 w-10 shrink-0 text-sm font-semibold text-fg">v{r.version}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-fg"><Tip label={at.exact}><span>{at.rel}</span></Tip></span>
              <span className="block text-xs text-fg-subtle">{t("editor.lab.count.learners", { count: r.learners })}{r.reviewStatus === "APPROVED" ? <span className="text-ok-strong"> · {t("editor.labEnv.review.badge.APPROVED")}</span> : null}</span>
              {r.reviewStatus === "REJECTED" && r.reviewReason ? <span className="mt-0.5 block text-xs leading-snug text-bad-strong">{r.reviewReason}</span> : null}
            </span>
            {r.reviewStatus === "PENDING_REVIEW" ? <span className="shrink-0 text-xs font-semibold text-warn-strong">{t("editor.labEnv.review.badge.PENDING_REVIEW")}</span> : null}
            {r.reviewStatus === "REJECTED" ? <span className="shrink-0 text-xs font-semibold text-bad-strong">{t("editor.labEnv.review.badge.REJECTED")}</span> : null}
            {r.status === "PUBLISHED" ? <span className="shrink-0 text-xs font-semibold text-ok-strong">{t("editor.lab.versions.inUse")}</span> : null}
          </li>
        );
      })}
      <li className="mt-1 border-t border-line px-2.5 pb-1 pt-2 text-xs leading-snug text-fg-subtle">{t("editor.lab.versions.note")}</li>
    </ol>
  );
}
