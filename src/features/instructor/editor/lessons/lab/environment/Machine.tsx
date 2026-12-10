import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Loader, Power } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Terminal, type TerminalHandle } from "@/shared/ui/Terminal";
import { btn } from "../../../../ui/classes";
import { TaskDot } from "./Chip";
import type { LabEnvSession } from "./use-lab-env-studio";
import { localeOf } from "@/shared/i18n";

export interface MachineTermHandle {
  focus: () => void;
}

/**
 * The test machine's terminal: the socket's output into xterm, the keys and the size out to the machine. It mounts when
 * the machine is ready; a script run prints here too, under the header the runner writes.
 */
export const MachineTerminal = forwardRef<MachineTermHandle, { s: LabEnvSession; className?: string }>(function MachineTerminal({ s, className }, ref) {
  const { t } = useTranslation("studio");
  const term = useRef<TerminalHandle>(null);
  const size = useRef<{ cols: number; rows: number } | null>(null);
  const { link } = s.machine;

  useImperativeHandle(ref, () => ({ focus: () => term.current?.focus() }), []);

  useEffect(() => {
    if (!link) return;
    if (size.current) link.resize(size.current.cols, size.current.rows);
    // a subscription replays the machine's output from the start
    term.current?.reset();
    return link.subscribe((d) => term.current?.write(d));
  }, [link]);

  const onResize = (z: { cols: number; rows: number }) => { size.current = z; link?.resize(z.cols, z.rows); };
  return <Terminal ref={term} label={t("editor.labEnv.machine.terminal")} onData={(d) => link?.input(d)} onResize={onResize} className={className} />;
});

const STAGES = ["PULLING", "BOOTING", "SETUP"] as const;

/** Tải ảnh → Khởi động → Chạy chuẩn bị: the machine coming up, as stages, never a spinner alone. */
export function BootStages({ s, className }: { s: LabEnvSession; className?: string }) {
  const { t } = useTranslation("studio");
  const at = STAGES.indexOf(s.machine.session?.stage ?? "PULLING");
  return (
    <ol aria-live="polite" className={cn("m-0 grid list-none gap-2 p-0 text-sm", className)}>
      {STAGES.map((k, i) => (
        <li key={k} style={{ ["--d" as string]: `${i * 70}ms` }} className={cn("se-rise flex items-center gap-2.5", i > at ? "text-fg-subtle" : "text-fg")}>
          {i === at ? <Loader aria-hidden className="size-4 animate-spin text-brand motion-reduce:animate-none" /> : <TaskDot state={i < at ? "ok" : "none"} label={t(`editor.labEnv.machine.stage.${k}`)} />}
          {t(`editor.labEnv.machine.stage.${k}`)}
        </li>
      ))}
    </ol>
  );
}

/** The strip over the terminal: the machine's name, the minutes left, and the way to end it. */
export function MachineBar({ s, children }: { s: LabEnvSession; children?: ReactNode }) {
  const { t } = useTranslation("studio");
  const m = s.machine;
  return (
    <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5">
      <span className="inline-flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden className={cn("size-2 rounded-full", m.state === "ready" ? "bg-ok" : "bg-warn")} />
        {t("editor.labEnv.machine.name", { image: s.image?.label ?? "" })}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs text-fg-subtle max-2xl:hidden">{m.minutesLeft === null ? t("editor.labEnv.machine.freeUnlimited") : t("editor.labEnv.machine.freeLeft", { n: m.minutesLeft.toLocaleString(localeOf()) })}</span>
      <span className="flex-1 2xl:hidden" />
      {children}
      <button type="button" onClick={m.close} disabled={m.closing} className={btn("ghost", "sm")}>
        {m.closing ? <Loader aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Power aria-hidden />}{t("editor.labEnv.machine.end")}
      </button>
    </div>
  );
}
