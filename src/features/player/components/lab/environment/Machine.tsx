import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Globe } from "lucide-react";
import { Terminal, type TerminalHandle, type TerminalSelection } from "@/shared/ui/Terminal";
import { previewProposal } from "@/shared/config/preview";
import { AskSelection } from "./AskSelection";
import { askAbout } from "./ask-excerpt";
import { cn } from "@/shared/lib/utils";
import { PreviewShell } from "../project/PreviewShell";
import type { Machine } from "./use-lab-environment";

interface TerminalProps {
  machine: Machine;
  /** Which of the machine's shells (1–3). */
  term?: number;
  /** CozX answers in this lab: a selection offers "Hỏi CozX về đoạn này". */
  tutor?: boolean;
  className?: string;
}

/** The browser terminal: the machine's output into xterm, the keys and the terminal's size out to the machine. */
export function MachineTerminal({ machine, term: id = 1, tutor, className }: TerminalProps) {
  const { t } = useTranslation("player");
  const term = useRef<TerminalHandle>(null);
  const size = useRef<{ cols: number; rows: number } | null>(null);
  const [selection, setSelection] = useState<TerminalSelection | null>(null);
  const { link } = machine;
  useEffect(() => {
    if (!link) return;
    if (size.current) link.resize(size.current.cols, size.current.rows, id);
    // a subscription replays the machine's output from the start
    term.current?.reset();
    const off = link.subscribe((d) => term.current?.write(d), id);
    // a preview's ready-made selection: the three lines nginx refused
    const timer = import.meta.env.DEV && tutor && id === 1 && previewProposal("le-ask") ? window.setTimeout(() => term.current?.selectAbove(3), 700) : 0;
    return () => { off(); window.clearTimeout(timer); };
  }, [link, id, tutor]);
  const onResize = (s: { cols: number; rows: number }) => { size.current = s; link?.resize(s.cols, s.rows, id); };
  const ask = () => { if (selection) askAbout(selection.text, "terminal", t("lab.tutor.fromTerminal", { n: id })); };
  return (
    <div className={cn("relative", className)} onKeyDown={(e) => { if (tutor && selection && (e.metaKey || e.ctrlKey) && e.key === "i") { e.preventDefault(); ask(); } }}>
      <Terminal ref={term} label={t("lab.env.terminal.label")} onData={(d) => link?.input(d, id)} onResize={onResize} onSelection={tutor ? setSelection : undefined} className="size-full p-3" />
      {tutor ? <AskSelection selection={selection} onAsk={ask} /> : null}
    </div>
  );
}

interface PreviewProps {
  machine: Machine;
  port: number | null;
  expanded: boolean;
  onExpand?: () => void;
  className?: string;
}

/**
 * The page the machine serves on its port: the runner's own origin in an iframe sandboxed without `allow-same-origin`, so
 * the page never shares an origin with cinx (a dev preview shows its fixture page as `srcdoc`).
 */
export function MachinePreview({ machine, port, expanded, onExpand, className, switcher }: PreviewProps & { switcher?: ReactNode }) {
  const { t } = useTranslation("player");
  const [nonce, setNonce] = useState(0);
  const url = machine.previewUrlOf(port);
  const fixture = import.meta.env.DEV ? machine.link?.fixture : undefined;
  const srcDoc = fixture ? fixture.pages?.[port ?? 80] ?? fixture.page : undefined;
  return (
    <PreviewShell
      address={`localhost:${port ?? 80}`}
      onReload={() => setNonce((n) => n + 1)}
      onNewTab={url ? () => window.open(url, "_blank", "noopener") : undefined}
      expanded={expanded}
      onExpand={onExpand}
      lead={switcher}
      className={className}
    >
      {srcDoc || url ? (
        <iframe key={nonce} title={t("lab.env.preview.frame", { port: port ?? 80 })} sandbox="allow-scripts allow-forms allow-popups" srcDoc={srcDoc} src={srcDoc ? undefined : url ?? undefined} className="size-full border-0 bg-surface" />
      ) : (
        <div className="grid size-full place-items-center p-6 text-center">
          <p className="m-0 flex max-w-xs flex-col items-center gap-2 text-sm text-fg-muted"><Globe aria-hidden className="size-6 text-fg-subtle" />{t("lab.env.preview.empty", { port: port ?? 80 })}</p>
        </div>
      )}
    </PreviewShell>
  );
}
