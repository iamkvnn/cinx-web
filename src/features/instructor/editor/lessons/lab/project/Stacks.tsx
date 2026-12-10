import { ArrowRight, Atom, Braces, Coffee, Database, Globe, Leaf, Monitor, Server, Zap, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { LabStack, LabStackId } from "@/shared/types/lab-project";

const ICON: Record<LabStackId, LucideIcon> = {
  "web-static": Globe, "react-vite": Atom, "node-api": Server, "python-pytest": Braces, "python-fastapi": Zap, "java-maven": Coffee, "java-spring-boot": Leaf, "sql-postgres": Database,
};

function StackIcon({ id, className }: { id: LabStackId; className?: string }) {
  const Icon = ICON[id];
  return <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-ctl bg-canvas text-fg-muted ring-1 ring-inset ring-line [&_svg]:size-4", className)}><Icon /></span>;
}

/** "Xem trước" for the stacks whose page the learner can see in the browser. */
function PreviewBadge({ stack }: { stack: LabStack }) {
  const { t } = useTranslation("studio");
  if (stack.preview === "none") return null;
  return <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-sm bg-brand-subtle px-1.5 text-xs font-semibold text-brand"><Monitor aria-hidden className="size-3" />{t("editor.labProject.stack.preview")}</span>;
}

const shown = (libs: string[], n = 3) => ({ first: libs.slice(0, n), more: Math.max(0, libs.length - n) });

function Libraries({ stack, n }: { stack: LabStack; n?: number }) {
  const { first, more } = shown(stack.libraries, n);
  return (
    <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
      {first.map((l) => <li key={l} className="rounded-sm bg-canvas px-1.5 py-0.5 font-code text-xs text-fg-muted ring-1 ring-inset ring-line">{l}</li>)}
      {more ? <li className="px-1 py-0.5 text-xs text-fg-subtle">+{more}</li> : null}
    </ul>
  );
}

/** Eight stack cards in a grid; a click starts the lab from that stack's template. */
function Cards({ stacks, disabled, onPick }: { stacks: LabStack[]; disabled?: boolean; onPick: (id: LabStackId) => void }) {
  const { t } = useTranslation("studio");
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-4">
      {stacks.map((stack) => (
        <li key={stack.id} className="flex">
          <button
            type="button"
            data-stack={stack.id}
            disabled={disabled}
            onClick={() => onPick(stack.id)}
            className="group flex w-full flex-col gap-3 rounded-md border border-line bg-surface p-4 text-left transition-[border-color,box-shadow] duration-fast hover:border-line-strong hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-55"
          >
            <span className="flex items-start gap-3">
              <StackIcon id={stack.id} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-snug">{stack.label}</span>
                <span className="block text-xs text-fg-subtle">{stack.testFramework}</span>
              </span>
            </span>
            <Libraries stack={stack} />
            <span className="mt-auto flex items-center gap-2">
              <PreviewBadge stack={stack} />
              <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-brand opacity-70 transition-opacity duration-fast group-hover:opacity-100 group-focus-visible:opacity-100">{t("editor.labProject.stack.use")}<ArrowRight aria-hidden className="size-3.5" /></span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A new project lab opens here instead of the CozX start (CozX does not draft projects yet): pick the stack the lab runs on. */
export function StackPicker({ stacks, loading, disabled, onPick }: { stacks: LabStack[]; loading: boolean; disabled?: boolean; onPick: (id: LabStackId) => void }) {
  const { t } = useTranslation("studio");
  return (
    <div className="mx-auto grid max-w-6xl gap-5 p-6 max-sm:p-4">
      <header className="grid gap-1">
        <h3 className="m-0 text-xl font-bold">{t("editor.labProject.stack.title")}</h3>
        <p className="m-0 max-w-3xl text-sm text-fg-muted">{t("editor.labProject.stack.lead")}</p>
      </header>
      {!loading && stacks.length ? <Cards stacks={stacks} disabled={disabled} onPick={onPick} /> : <span aria-busy aria-label={t("editor.lab.page.loading")} className="skeleton block h-48 rounded-md" />}
    </div>
  );
}
