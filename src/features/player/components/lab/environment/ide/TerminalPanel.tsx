import { useState, type DragEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Columns2, Plus, SquareTerminal, Trash2 } from "lucide-react";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuShortcut, ContextMenuTrigger } from "@/shared/ui/ContextMenu";
import { Tooltip } from "@/shared/ui/Tooltip";
import { Kbd } from "@/shared/ui/Kbd";
import { cn } from "@/shared/lib/utils";
import { MachineTerminal } from "../Machine";
import type { Machine } from "../use-lab-environment";

const MAX_TERMS = 3;
const DRAG = "application/x-cinx-term";

export const darkIcon = "grid size-7 shrink-0 place-items-center rounded-sm text-white/60 outline-none transition-colors duration-fast hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4";

interface Props {
  machine: Machine;
  tutor: boolean;
  /** The groups open at first (a preview's state): each group's shells sit side by side. */
  initial?: number[][];
  /** Before the actions, in the panel's header row (TERMINAL · CỔNG). */
  lead?: ReactNode;
  /** After the shell actions (maximise, fold). */
  trail?: ReactNode;
  /** Only the header row shows: the panel is folded. */
  folded?: boolean;
  /** Another view of the panel (ports, results) shown instead of the shells, which stay alive underneath. */
  other?: ReactNode;
  className?: string;
}

/**
 * The machine's shells managed as in VS Code: ＋ opens a shell in a new group, split adds one beside the active shell,
 * the trash ends it. With more than one shell a list on the right names every shell (a group's members joined by a
 * line); a click shows its group, right-click gives split and kill, and dragging a shell onto the panes splits with it.
 * Each shell is its own process on the machine; at most three.
 */
export function TerminalPanel({ machine, tutor, initial, lead, trail, folded, other, className }: Props) {
  const { t } = useTranslation("player");
  const [groups, setGroups] = useState<number[][]>(initial ?? [[1]]);
  const [active, setActive] = useState<number>(initial?.[0]?.[initial[0].length - 1] ?? 1);
  const [dropping, setDropping] = useState(false);
  const all = groups.flat();
  const groupOf = (n: number) => groups.findIndex((g) => g.includes(n));
  const current = groups[Math.max(0, groupOf(active))] ?? [];
  const free = () => [1, 2, 3].find((n) => !all.includes(n));
  const full = all.length >= MAX_TERMS;

  const create = () => {
    const n = free();
    if (!n) return;
    setGroups([...groups, [n]]);
    setActive(n);
  };
  const split = (from = active) => {
    const n = free();
    if (!n) return;
    setGroups(groups.map((g) => (g.includes(from) ? [...g, n] : g)));
    setActive(n);
  };
  const kill = (n = active) => {
    if (all.length < 2) return;
    const next = groups.map((g) => g.filter((x) => x !== n)).filter((g) => g.length);
    // the shell and its processes end on the machine; the number is free for a fresh one
    machine.link?.closeTerm?.(n);
    setGroups(next);
    if (n === active) setActive(next[Math.min(groupOf(n), next.length - 1)]?.[0] ?? next[0][0]);
  };
  // a shell dropped on the panes joins the shown group
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    const n = Number(e.dataTransfer.getData(DRAG));
    if (!n || current.includes(n)) return;
    const target = groupOf(active);
    setGroups(groups.map((g, i) => (i === target ? [...g, n] : g.filter((x) => x !== n))).filter((g) => g.length));
    setActive(n);
  };
  const label = (n: number) => t("lab.env.terms.pane", { n });

  return (
    <div className={cn("flex min-h-0 flex-col bg-ink text-white", className)}>
      <div className="flex h-9 shrink-0 items-center gap-0.5 border-b border-white/10 pl-2 pr-1.5">
        {lead}
        <span className="flex-1" />
        {folded || other ? null : (
          <>
            <Tooltip content={full ? t("lab.env.terms.max", { n: MAX_TERMS }) : <span className="flex items-center gap-1.5">{t("lab.env.terms.add")}<Kbd>⌃⇧`</Kbd></span>}>
              <span className="inline-flex"><button type="button" aria-label={t("lab.env.terms.add")} onClick={create} disabled={full} className={darkIcon}><Plus aria-hidden /></button></span>
            </Tooltip>
            <Tooltip content={full ? t("lab.env.terms.max", { n: MAX_TERMS }) : <span className="flex items-center gap-1.5">{t("lab.env.terms.split")}<Kbd>⌘\</Kbd></span>}>
              <span className="inline-flex"><button type="button" aria-label={t("lab.env.terms.split")} onClick={() => split()} disabled={full} className={darkIcon}><Columns2 aria-hidden /></button></span>
            </Tooltip>
            <Tooltip content={all.length < 2 ? t("lab.env.terms.lastOne") : t("lab.env.terms.kill")}>
              <span className="inline-flex"><button type="button" aria-label={t("lab.env.terms.kill")} onClick={() => kill()} disabled={all.length < 2} className={darkIcon}><Trash2 aria-hidden /></button></span>
            </Tooltip>
            <span aria-hidden className="mx-1 h-4 w-px bg-white/15" />
          </>
        )}
        {trail}
      </div>
      {folded ? null : other}
      {folded ? null : (
        <div className={cn("flex min-h-0 flex-1", other && "hidden")}>
          <div
            className="relative grid min-h-0 min-w-0 flex-1 gap-px bg-white/10"
            style={{ gridTemplateColumns: `repeat(${current.length}, minmax(0, 1fr))` }}
            onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setDropping(true); } }}
            onDragLeave={() => setDropping(false)}
            onDrop={onDrop}
          >
            {current.map((n) => (
              <div key={n} onFocusCapture={() => setActive(n)} className={cn("relative h-full min-h-0 min-w-0 border-t-2 border-transparent bg-ink", current.length > 1 && n === active && "border-pop")}>
                <MachineTerminal machine={machine} term={n} tutor={tutor} className="size-full p-1" />
              </div>
            ))}
            {dropping ? (
              <div aria-hidden className="pointer-events-none absolute inset-y-2 right-2 grid w-[calc(50%-12px)] place-items-center rounded-md border-2 border-dashed border-pop/70 bg-pop/10 text-sm font-semibold text-white">{t("lab.env.terms.drop")}</div>
            ) : null}
          </div>
          {all.length > 1 ? (
            <ul role="tablist" aria-label={t("lab.env.terms.list")} aria-orientation="vertical" className="m-0 w-40 shrink-0 list-none overflow-y-auto border-l border-white/10 p-1 scrollbar-thin">
              {groups.map((g) => g.map((n, i) => {
                const on = n === active;
                const shown = current.includes(n);
                const tree = g.length > 1 ? (i === 0 ? "┌" : i === g.length - 1 ? "└" : "├") : "";
                return (
                  <ContextMenu key={n}>
                    <ContextMenuTrigger asChild>
                      <li className="group relative">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={on}
                          draggable
                          onDragStart={(e) => { e.dataTransfer.setData(DRAG, String(n)); e.dataTransfer.effectAllowed = "move"; }}
                          onClick={() => setActive(n)}
                          className={cn("flex h-7 w-full items-center gap-1.5 rounded-sm pl-1.5 pr-8 text-left font-code text-xs outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60", on ? "bg-white/12 text-white" : shown ? "text-white/85 hover:bg-white/8" : "text-white/55 hover:bg-white/8 hover:text-white")}
                        >
                          <span aria-hidden className="w-2.5 shrink-0 text-white/35">{tree}</span>
                          <SquareTerminal aria-hidden className={cn("size-3.5 shrink-0", shown ? "text-pop" : "text-white/45")} />
                          <span className="truncate">{label(n)}</span>
                        </button>
                        <Tooltip content={t("lab.env.terms.kill")}>
                          <button type="button" aria-label={t("lab.env.terms.killNamed", { name: label(n) })} onClick={() => kill(n)} className="absolute right-0.5 top-0.5 grid size-6 place-items-center rounded-xs text-white/50 opacity-0 outline-none transition-opacity duration-fast hover:text-white focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-white/60 group-hover:opacity-100 [@media(hover:none)]:opacity-100"><Trash2 aria-hidden className="size-3.5" /></button>
                        </Tooltip>
                      </li>
                    </ContextMenuTrigger>
                    <ContextMenuContent className="z-float w-56">
                      <ContextMenuItem disabled={full} onSelect={() => split(n)}>{t("lab.env.terms.split")}<ContextMenuShortcut>⌘\</ContextMenuShortcut></ContextMenuItem>
                      <ContextMenuItem disabled={full} onSelect={create}>{t("lab.env.terms.add")}</ContextMenuItem>
                      <ContextMenuSeparator />
                      <ContextMenuItem onSelect={() => kill(n)}>{t("lab.env.terms.kill")}</ContextMenuItem>
                    </ContextMenuContent>
                  </ContextMenu>
                );
              }))}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
