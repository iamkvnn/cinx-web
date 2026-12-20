import { Download, Ellipsis, Languages, LoaderCircle, PenLine, Pencil, RefreshCw, ShieldCheck, Sparkles, Star, Trash2, Upload, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SubtitleJobResponse, SubtitleTrackResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/DropdownMenu";
import { btn } from "../../ui/classes";
import { IconButton, Tip } from "../ui/Tip";

type State = "ready" | "review" | "wait" | "fail";

const SOURCE_ICON: Record<NonNullable<SubtitleTrackResponse["source"]>, LucideIcon> = {
  MANUAL: Upload,
  AI_GENERATED: Sparkles,
  AI_TRANSLATED: Languages,
  AI_EDITED: PenLine,
};

const DOT: Record<State, string> = { ready: "bg-ok", review: "bg-warn", wait: "bg-brand", fail: "bg-bad" };

interface SubtitleTableProps {
  tracks: SubtitleTrackResponse[];
  failedJobs: SubtitleJobResponse[];
  orphanJobs: SubtitleJobResponse[];
  locked: boolean;
  stateOf: (track: SubtitleTrackResponse) => State;
  jobFor: (track: SubtitleTrackResponse) => SubtitleJobResponse | undefined;
  langName: (code?: string) => string;
  canRetry: (job: SubtitleJobResponse) => boolean;
  onOpen: (track: SubtitleTrackResponse) => void;
  onMakeDefault: (track: SubtitleTrackResponse) => void;
  onRemove: (track: SubtitleTrackResponse) => void;
  onRetry: (job: SubtitleJobResponse) => void;
}

const kb = (bytes?: number) => (bytes ? `${Math.max(1, Math.round(bytes / 1024))} KB` : null);

/** The lesson's subtitle tracks as a table: language, where it came from, its state, the file, and actions that stay put. */
// an automatic job the owner's plan did not allow is kept as failed with its reason (learning SubtitleMinuteService)
const SKIPPED = new Set(["SUBTITLE_NO_MINUTES", "SUBTITLE_VIDEO_TOO_LONG", "SUBTITLE_NOT_IN_PLAN"]);
const skipLabel = (code?: string | null) => (code && SKIPPED.has(code) ? `editor.sub.skipped.${code}` : "editor.sub.failed");

export function SubtitleTable({ tracks, failedJobs, orphanJobs, locked, stateOf, jobFor, langName, canRetry, onOpen, onMakeDefault, onRemove, onRetry }: SubtitleTableProps) {
  const { t } = useTranslation("studio");
  if (tracks.length + failedJobs.length + orphanJobs.length === 0) return null;
  const th = "h-9 px-3 text-left text-xs font-medium text-fg-subtle first:pl-0";
  const td = "h-14 border-t border-line px-3 align-middle first:pl-0";
  const status = (state: State, label: string, extra?: string) => (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm leading-tight">
      {state === "wait" ? <LoaderCircle aria-hidden className="size-3.5 animate-spin text-brand motion-reduce:animate-none" /> : <span aria-hidden className={cn("size-2 rounded-full", DOT[state])} />}
      {label}
      {extra ? <span className="min-w-0 text-warn-strong">· {extra}</span> : null}
    </span>
  );
  return (
    <div className="@container">
      <table className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            <th scope="col" className={th}>{t("editor.sub.col.language")}</th>
            <th scope="col" className={cn(th, "w-28 @max-xl:hidden")}>{t("editor.sub.col.source")}</th>
            <th scope="col" className={cn(th, "w-36 @max-md:hidden")}>{t("editor.sub.col.status")}</th>
            <th scope="col" className={cn(th, "w-28 @max-3xl:hidden")}>{t("editor.sub.col.file")}</th>
            <th scope="col" className={cn(th, "w-28 pr-0 text-right")}><span className="sr-only">{t("editor.sub.col.actions")}</span></th>
          </tr>
        </thead>
        <tbody>
          {tracks.map((track) => {
            const state = stateOf(track);
            const job = jobFor(track);
            const name = track.displayName ?? langName(track.languageCode);
            const source = track.source ?? "MANUAL";
            const SourceIcon = SOURCE_ICON[source];
            const warnings = track.qualityReport?.warnings.length ?? 0;
            return (
              <tr key={track.id} className="transition-colors duration-fast hover:bg-canvas/60">
                <td className={td}>
                  <span className="flex min-w-0 items-center gap-2">
                    <b className="truncate text-sm font-semibold">{name}</b>
                    <span className="text-xs uppercase text-fg-subtle">{track.languageCode}</span>
                    {track.isDefault ? (
                      <Tip label={t("editor.sub.defaultTip")}>
                        <button type="button" className="inline-flex h-6 shrink-0 items-center rounded-sm px-1.5 text-xs font-medium text-fg-muted ring-1 ring-line">{t("editor.sub.default")}</button>
                      </Tip>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-fg-subtle @xl:hidden">{t(`editor.sub.source.${source}`)} · {t(`editor.sub.state.${state}`)}</span>
                </td>
                <td className={cn(td, "@max-xl:hidden")}>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-fg-muted [&_svg]:size-3.5 [&_svg]:text-fg-subtle"><SourceIcon aria-hidden />{t(`editor.sub.source.${source}`)}</span>
                </td>
                <td className={cn(td, "@max-md:hidden")}>
                  {job?.progressPercent !== undefined ? (
                    <span className="flex items-center gap-2">
                      <span role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={job.progressPercent} className="block h-1 w-20 overflow-hidden rounded-full bg-soft"><i className="block h-full bg-brand" style={{ width: `${job.progressPercent}%` }} /></span>
                      <span className="text-xs tabular-nums text-fg-muted">{job.progressPercent}%</span>
                    </span>
                  ) : status(state, t(`editor.sub.state.${state}`), state === "review" && warnings ? t("editor.sub.warnings", { count: warnings }) : undefined)}
                </td>
                <td className={cn(td, "text-sm tabular-nums text-fg-subtle @max-3xl:hidden")}>{[track.format ?? "VTT", kb(track.fileSize)].filter(Boolean).join(" · ")}</td>
                <td className={cn(td, "pr-0")}>
                  <span className="flex items-center justify-end gap-0.5">
                    {state === "review" ? (
                      <Tip label={t("editor.sub.reviewTip")}>
                        <button type="button" onClick={() => onOpen(track)} className={btn("primary", "sm", "mr-1")}><ShieldCheck aria-hidden />{t("editor.sub.reviewShort")}</button>
                      </Tip>
                    ) : state === "ready" ? (
                      <IconButton label={t("editor.sub.edit", { name })} icon={Pencil} onClick={() => onOpen(track)} />
                    ) : null}
                    {track.fileUrl && state !== "wait" ? (
                      <Tip label={t("editor.sub.download")}>
                        <a href={track.fileUrl} download={track.fileName} aria-label={t("editor.sub.download")} className="grid size-8 place-items-center rounded-sm text-fg-muted transition-colors duration-fast hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-4"><Download aria-hidden /></a>
                      </Tip>
                    ) : null}
                    {locked ? null : (
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <IconButton label={t("editor.sub.more", { name })} icon={Ellipsis} />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem disabled={track.isDefault || state !== "ready"} onSelect={() => onMakeDefault(track)}><Star aria-hidden />{t("editor.sub.makeDefaultShort")}</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => onRemove(track)} className="text-bad-strong focus:bg-bad-subtle focus:text-bad-strong"><Trash2 aria-hidden />{t("editor.sub.removeShort")}</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
          {failedJobs.map((job) => (
            <tr key={job.id}>
              <td className={td}><b className="truncate text-sm font-semibold">{job.displayName ?? langName(job.targetLanguageCode)}</b></td>
              <td className={cn(td, "@max-xl:hidden")}><span className="inline-flex items-center gap-1.5 text-sm text-fg-muted [&_svg]:size-3.5 [&_svg]:text-fg-subtle"><Sparkles aria-hidden />AI</span></td>
              <td className={cn(td, "@max-md:hidden")} title={job.errorMessage?.slice(0, 200)}>
                {status("fail", t(skipLabel(job.errorCode), { defaultValue: t("editor.sub.failed") }))}
                {job.errorMessage && !(job.errorCode && SKIPPED.has(job.errorCode)) ? <small className="mt-0.5 block truncate text-xs text-fg-subtle">{job.errorMessage}</small> : null}
              </td>
              <td className={cn(td, "@max-3xl:hidden")} />
              <td className={cn(td, "pr-0 text-right")}>
                {locked || !canRetry(job) ? null : <button type="button" onClick={() => onRetry(job)} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>}
              </td>
            </tr>
          ))}
          {orphanJobs.map((job) => (
            <tr key={job.id}>
              <td className={td}><b className="truncate text-sm font-semibold">{job.displayName ?? langName(job.targetLanguageCode)}</b></td>
              <td className={cn(td, "@max-xl:hidden")}><span className="inline-flex items-center gap-1.5 text-sm text-fg-muted [&_svg]:size-3.5 [&_svg]:text-fg-subtle"><Sparkles aria-hidden />AI</span></td>
              <td className={cn(td, "@max-md:hidden")}>{status("wait", t("editor.sub.state.wait"), undefined)}</td>
              <td className={cn(td, "@max-3xl:hidden")} />
              <td className={cn(td, "pr-0")} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
