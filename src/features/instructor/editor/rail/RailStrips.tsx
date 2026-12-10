import { ListTree, PanelLeftOpen, PanelRightOpen, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Tip } from "../ui/Tip";

const strip = "flex min-h-0 flex-col items-center gap-2 py-3 animate-fade-in motion-reduce:animate-none";
const iconButton = "grid size-10 place-items-center rounded-sm text-fg-muted transition-colors duration-fast hover:bg-surface hover:text-fg hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-5";

/** The curriculum folded to a strip: the way back, and how many lessons still lack content. */
export function TreeStrip({ missing, onOpen }: { missing: number; onOpen: () => void }) {
  const { t } = useTranslation("studio");
  const label = t("editor.rails.showTree");
  return (
    <div className={strip}>
      <Tip label={label} keys="[" side="right">
        <button type="button" onClick={onOpen} aria-label={label} className={iconButton}><PanelLeftOpen aria-hidden /></button>
      </Tip>
      <Tip label={missing ? t("editor.rails.missingTip", { count: missing }) : label} side="right">
        <button type="button" onClick={onOpen} aria-label={label} className={cn(iconButton, "relative")}>
          <ListTree aria-hidden />
          {missing ? <span aria-hidden className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-warn-strong text-xs font-bold text-white ring-2 ring-canvas">{missing}</span> : null}
        </button>
      </Tip>
    </div>
  );
}

/** The readiness rail folded to a strip: its ring stays in sight, and the send button with it. */
export function ReadinessStrip({ done, total, ready, canSend, onOpen, onSend }: { done: number; total: number; ready: boolean; canSend: boolean; onOpen: () => void; onSend: () => void }) {
  const { t } = useTranslation("studio");
  const label = t("editor.rails.showRail");
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <div className={strip}>
      <Tip label={label} keys="]" side="left">
        <button type="button" onClick={onOpen} aria-label={label} className={iconButton}><PanelRightOpen aria-hidden /></button>
      </Tip>
      <Tip label={t("editor.rail.ringLabel", { done, total })} side="left">
        <button type="button" onClick={onOpen} aria-label={t("editor.rail.ringLabel", { done, total })} className="relative grid size-10 place-items-center rounded-sm hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          <svg viewBox="0 0 36 36" className="absolute inset-0.5 -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r={r} fill="none" stroke="var(--color-line)" strokeWidth="3.5" />
            <circle cx="18" cy="18" r={r} fill="none" stroke={ready ? "var(--color-ok)" : "var(--color-brand)"} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (total ? done / total : 0))} />
          </svg>
          <b className="text-xs font-bold tabular-nums">{done}/{total}</b>
        </button>
      </Tip>
      <Tip label={canSend ? t("editor.submit.update") : t("editor.rails.sendLocked", { count: total - done })} side="left">
        <button
          type="button"
          onClick={onSend}
          aria-disabled={!canSend}
          aria-label={t("editor.submit.update")}
          className={cn("grid size-10 place-items-center rounded-sm transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-5", canSend ? "bg-brand text-on-brand hover:bg-brand-hover" : "cursor-not-allowed text-fg-subtle")}
        >
          <Send aria-hidden />
        </button>
      </Tip>
    </div>
  );
}
