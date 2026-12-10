import { useState, type ReactNode } from "react";
import { CloudOff, Flag, Info, Lock, LoaderCircle, RefreshCw, Undo2, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InstructorCourseRow } from "@/shared/types";
import { serverDate } from "@/shared/lib/server-date";
import { cn } from "@/shared/lib/utils";
import { btn } from "../ui/classes";
import { dayMonth } from "../lib/studio-format";
import { useSaveSnapshot, type SaveTracker } from "./lib/save-tracker";

const TONE = {
  info: "bg-brand-subtle/60 text-brand-depth",
  warn: "bg-warn-subtle text-warn-strong",
  bad: "bg-bad-subtle text-bad",
} as const;

function Banner({ tone, icon: Icon, children, action }: { tone: keyof typeof TONE; icon: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cn("flex shrink-0 items-center gap-3 px-6 py-2.5 text-[13px] leading-snug max-sm:px-4", TONE[tone])}>
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
}

interface LifecycleBannersProps {
  row: InstructorCourseRow;
  tracker: SaveTracker;
  onWithdraw: () => Promise<void>;
  onUnarchive: () => Promise<void>;
  onChanges: () => void;
}

/** Strips under the top bar: lifecycle state first, then the role's note, then a failed save. */
export function LifecycleBanners({ row, tracker, onWithdraw, onUnarchive, onChanges }: LifecycleBannersProps) {
  const { t } = useTranslation("studio");
  const saving = useSaveSnapshot(tracker);
  const [busy, setBusy] = useState<"withdraw" | "unarchive" | null>(null);
  const manage = row.myRole === "OWNER" || row.myRole === "MANAGER";

  async function run(kind: "withdraw" | "unarchive", action: () => Promise<void>) {
    setBusy(kind);
    try {
      await action();
    } finally {
      setBusy(null);
    }
  }

  const spin = <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />;
  return (
    <>
      {row.lifecycle === "IN_REVIEW" ? (
        <Banner
          tone="info"
          icon={Lock}
          action={manage ? <button type="button" onClick={() => void run("withdraw", onWithdraw)} disabled={busy !== null} aria-busy={busy === "withdraw"} className={btn("ghost", "sm")}>{busy === "withdraw" ? spin : <Undo2 aria-hidden />}{t("editor.banner.withdraw")}</button> : null}
        >
          <b className="font-semibold">{t("editor.banner.reviewTitle")}</b> · {t("editor.banner.review", { date: row.submittedAt ? dayMonth(serverDate(row.submittedAt)) : "—" })}
        </Banner>
      ) : null}
      {row.lifecycle === "ARCHIVED" ? (
        <Banner
          tone="warn"
          icon={Lock}
          action={row.myRole === "OWNER" ? <button type="button" onClick={() => void run("unarchive", onUnarchive)} disabled={busy !== null} aria-busy={busy === "unarchive"} className={btn("ghost", "sm")}>{busy === "unarchive" ? spin : null}{t("editor.banner.unarchive")}</button> : null}
        >
          <b className="font-semibold">{t("editor.banner.archivedTitle")}</b> {t("editor.banner.archived")}
        </Banner>
      ) : null}
      {row.lifecycle === "NEEDS_FIX" ? (
        <Banner tone="bad" icon={Flag}>
          <b className="font-semibold">{t("editor.banner.back", { count: row.reviewNoteCount })}</b> {t("editor.banner.backText")}
        </Banner>
      ) : null}
      {row.lifecycle === "LIVE" ? (
        <Banner tone="info" icon={Info} action={<button type="button" onClick={onChanges} className={btn("ghost", "sm")}>{t("editor.banner.changes")}</button>}>
          <b className="font-semibold">{t("editor.banner.liveTitle")}</b> <span className="block max-ed:hidden">{t("editor.banner.live")}</span>
        </Banner>
      ) : null}
      {row.myRole === "EDITOR" ? (
        <Banner tone="info" icon={Info}><b className="font-semibold">{t("editor.banner.editorTitle")}</b>{t("editor.banner.editor")}</Banner>
      ) : null}
      {saving.state === "error" || saving.state === "conflict" ? (
        <Banner tone="bad" icon={CloudOff} action={<button type="button" onClick={tracker.retryAll} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>}>
          <b className="font-semibold">{t("editor.banner.saveFailedTitle")}</b> {t("editor.banner.saveFailed")}
        </Banner>
      ) : null}
    </>
  );
}
