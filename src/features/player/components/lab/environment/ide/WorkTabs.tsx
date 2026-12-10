import { useTranslation } from "react-i18next";
import { Globe, X } from "lucide-react";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/shared/ui/ContextMenu";
import { useToastStore } from "@/shared/stores/toast-store";
import type { LabPreviewPort } from "@/shared/types/lab-environment";
import { cn } from "@/shared/lib/utils";
import { FileIcon } from "../../project/FileIcon";
import { baseName } from "../../project/model";
import type { MachineFiles } from "../use-machine-files";

/** What the editor group shows: an open file, or a port's page. */
export type WorkTab = { kind: "file"; path: string } | { kind: "preview"; port: number };

const keyOf = (tab: WorkTab) => (tab.kind === "file" ? `f:${tab.path}` : `p:${tab.port}`);

interface Props {
  files: MachineFiles;
  previews: LabPreviewPort[];
  active: WorkTab | null;
  onActivate: (tab: WorkTab) => void;
  /** Closes the given tabs (files through the files hook, previews here). */
  onClose: (tabs: WorkTab[]) => void;
  /** "Hiện trong cây tệp": opens the Tệp panel on the file. */
  onReveal: (path: string) => void;
  /** A port's own address, for "Mở ở tab trình duyệt mới"; null until the runner handed it out. */
  previewUrlOf: (port: number) => string | null;
}

/**
 * The editor group's tabs, as an IDE draws them: open files and port previews in one row, the active one lit along its
 * top edge, a dot for unsaved edits that turns into ✕ on hover. Right-click gives the IDE's tab menu.
 */
export function WorkTabs({ files, previews, active, onActivate, onClose, onReveal, previewUrlOf }: Props) {
  const { t } = useTranslation("player");
  const add = useToastStore((s) => s.addToast);
  const tabs: WorkTab[] = [...files.tabs.map((path) => ({ kind: "file" as const, path })), ...previews.map((p) => ({ kind: "preview" as const, port: p.port }))];
  const activeKey = active ? keyOf(active) : "";
  const labelOf = (tab: WorkTab) => (tab.kind === "file" ? baseName(tab.path) : `${previews.find((p) => p.port === tab.port)?.label ?? ""} :${tab.port}`);

  return (
    <div role="tablist" aria-label={t("lab.env.ide.editor")} className="flex h-10 shrink-0 items-end gap-0.5 overflow-x-auto border-b border-line bg-canvas px-1.5 [scrollbar-width:thin]">
      {tabs.map((tab, i) => {
        const key = keyOf(tab);
        const on = key === activeKey;
        const dirty = tab.kind === "file" && files.changed.has(tab.path);
        const entry = tab.kind === "file" ? files.entryOf(tab.path) : undefined;
        return (
          <ContextMenu key={key}>
            <ContextMenuTrigger asChild>
              <div className={cn("group relative -mb-px flex h-8 shrink-0 items-center rounded-t-md border border-b-0 transition-colors duration-fast", on ? "border-line bg-surface text-fg" : "border-transparent text-fg-muted hover:bg-surface/60 hover:text-fg")}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={on}
                  title={tab.kind === "file" ? tab.path : undefined}
                  onClick={() => onActivate(tab)}
                  onAuxClick={(e) => { if (e.button === 1) onClose([tab]); }}
                  className="flex h-full items-center gap-2 pl-3 pr-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40"
                >
                  {tab.kind === "file" && entry ? <FileIcon file={entry} className="size-4" /> : <Globe aria-hidden className="size-4 text-brand" />}
                  <span className={cn("max-w-48 truncate", on && "font-semibold")}>{labelOf(tab)}</span>
                </button>
                <button type="button" aria-label={t("lab.env.ide.closeTab", { name: labelOf(tab) })} onClick={() => onClose([tab])} className={cn("mr-1.5 grid size-6 shrink-0 place-items-center rounded-xs text-fg-subtle outline-none hover:bg-soft hover:text-fg focus-visible:ring-2 focus-visible:ring-brand/40", !on && !dirty && "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100")}>
                  {dirty ? <span aria-hidden className="size-2 rounded-full bg-fg-muted group-hover:hidden" /> : null}
                  <X aria-hidden className={cn("size-3.5", dirty && "hidden group-hover:block")} />
                </button>
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent className="z-float w-60">
              <ContextMenuItem onSelect={() => onClose([tab])}>{t("lab.env.ide.menu.close")}</ContextMenuItem>
              <ContextMenuItem disabled={tabs.length < 2} onSelect={() => onClose(tabs.filter((x) => keyOf(x) !== key))}>{t("lab.env.ide.menu.closeOthers")}</ContextMenuItem>
              <ContextMenuItem disabled={i === tabs.length - 1} onSelect={() => onClose(tabs.slice(i + 1))}>{t("lab.env.ide.menu.closeRight")}</ContextMenuItem>
              <ContextMenuItem onSelect={() => onClose(tabs)}>{t("lab.env.ide.menu.closeAll")}</ContextMenuItem>
              <ContextMenuSeparator />
              {tab.kind === "file" ? (
                <>
                  <ContextMenuItem onSelect={() => void navigator.clipboard?.writeText(tab.path).then(() => add(t("lab.env.ide.menu.copied"), "success"))}>{t("lab.env.ide.menu.copyPath")}</ContextMenuItem>
                  <ContextMenuItem onSelect={() => onReveal(tab.path)}>{t("lab.env.ide.menu.reveal")}</ContextMenuItem>
                </>
              ) : (
                <ContextMenuItem disabled={!previewUrlOf(tab.port)} onSelect={() => { const url = previewUrlOf(tab.port); if (url) window.open(url, "_blank", "noopener"); }}>{t("lab.env.ide.menu.openBrowser")}</ContextMenuItem>
              )}
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
      <span className="min-w-4 flex-1" />
    </div>
  );
}
