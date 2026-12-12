import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronsLeft, ChevronsRight, Globe, KeyRound, Package, Server, Settings2, ShieldCheck, Terminal, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { LabRecipe } from "@/shared/types/lab-environment";
import { Card } from "../s3/SolutionCard";
import { ImageCards, ImageDetail } from "./Images";
import { PackagesStep } from "./PackagePicker";
import { ProfileCard } from "./Profile";
import { LearnerScript } from "./Recipe";
import { ScriptEditor, ScriptFacts } from "./Scripts";
import { ServicesStep } from "./ServicesStep";
import { PortsCard } from "./PhaseE";
import { IconButton } from "../../../ui/Tip";
import { recipeOf } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

type Section = "profile" | "image" | "packages" | "services" | "ports" | "scripts";

/**
 * Tab "Máy" (phase E): everything the machine is, on one page in sections (machine type, image, packages, services,
 * the setup scripts), with an outline on the left that jumps to a section, lights the one in view and says what each
 * holds. No steps: the order reads top to bottom and any section is one click away.
 */
export function MachineTab({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const c = s.content!;
  const r = recipeOf(c);
  const root = c.profile === "ROOT";
  const update = (fn: (r: LabRecipe) => LabRecipe) => s.edit((d) => ({ ...d, recipe: fn(recipeOf(d)) }));
  const set = (p: Partial<LabRecipe>) => update((cur) => ({ ...cur, ...p }));
  const scroller = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState<Section>("profile");
  const [outline, setOutline] = useState(true);
  const held = useRef(0);

  const sections: { id: Section; icon: LucideIcon; note: string }[] = [
    { id: "profile", icon: root ? KeyRound : ShieldCheck, note: t(`editor.labEnv.profile.${c.profile}.name`) },
    { id: "image", icon: Server, note: s.image?.label ?? c.imageId },
    { id: "packages", icon: Package, note: t("editor.labEnv.steps.sum.packages", { count: 3 }) },
    { id: "services", icon: Settings2, note: t("editor.labEnv.steps.sum.services", { count: 2 }) },
    { id: "ports", icon: Globe, note: t("editor.labEnv.machineTab.portsNote", { count: 2 }) },
    { id: "scripts", icon: Terminal, note: root ? t("editor.labEnv.machineTab.scriptsRoot") : r.learnerScript.trim() ? t("editor.labEnv.steps.sum.script", { count: r.learnerScript.trim().split("\n").length }) : t("editor.labEnv.steps.sum.noScript") },
  ];

  // the outline follows the section nearest the top of the page
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const io = new IntersectionObserver((entries) => {
      // a section just clicked keeps the light while the pane scrolls to it
      if (performance.now() < held.current) return;
      if (box.scrollTop + box.clientHeight >= box.scrollHeight - 4) { setInView("scripts"); return; }
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setInView(top.target.getAttribute("data-section") as Section);
    }, { root: box, rootMargin: "0px 0px -65% 0px" });
    box.querySelectorAll("[data-section]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  // scrolls this pane only: scrollIntoView would also move the dialog and the page around it
  // `at` is the click's own time stamp, on the same clock as performance.now()
  const go = (id: Section, at: number) => {
    const box = scroller.current;
    const el = box?.querySelector<HTMLElement>(`[data-section="${id}"]`);
    if (!box || !el) return;
    held.current = at + 900;
    box.scrollTo({ top: el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 16, behavior: "smooth" });
    setInView(id);
  };

  // each section is a card with its own title; the outline is what names and orders them
  const block = (id: Section, children: ReactNode) => (
    <div data-section={id} className="scroll-mt-4">{children}</div>
  );

  return (
    <div className="flex min-h-0 flex-1 gap-1.5">
      <nav aria-label={t("editor.labEnv.machineTab.outline")} className={cn("flex shrink-0 flex-col gap-0.5 overflow-y-auto rounded-md bg-surface p-1.5 shadow-xs ring-1 ring-line scrollbar-thin max-lg:hidden", outline ? "w-60" : "w-12 items-center")}>
        {outline ? (
          <div className="flex items-center gap-1 pb-1 pl-2.5">
            <p className="m-0 min-w-0 flex-1 text-xs font-extrabold uppercase tracking-wide text-fg-muted">{t("editor.labEnv.machineTab.outline")}</p>
            <IconButton label={t("editor.labEnv.machineTab.fold")} icon={ChevronsLeft} onClick={() => setOutline(false)} className="size-7" />
          </div>
        ) : (
          <IconButton label={t("editor.labEnv.machineTab.unfold")} icon={ChevronsRight} onClick={() => setOutline(true)} className="mb-1 size-8" />
        )}
        {sections.map((x) => {
          const on = inView === x.id;
          return (
            <button key={x.id} type="button" aria-current={on ? "location" : undefined} aria-label={outline ? undefined : t(`editor.labEnv.machineTab.sections.${x.id}`)} title={outline ? undefined : t(`editor.labEnv.machineTab.sections.${x.id}`)} onClick={(e) => go(x.id, e.timeStamp)} className={cn("relative flex items-center gap-2.5 rounded-sm text-left outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-brand/40", outline ? "px-2.5 py-2" : "size-9 justify-center", on ? "bg-brand-subtle" : "hover:bg-canvas")}>
              {on ? <span aria-hidden className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-brand" /> : null}
              <x.icon aria-hidden className={cn("size-4 shrink-0", on ? "text-brand" : "text-fg-subtle")} />
              {outline ? (
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm", on ? "font-semibold text-fg" : "text-fg-muted")}>{t(`editor.labEnv.machineTab.sections.${x.id}`)}</span>
                  <span className="block truncate text-xs text-fg-subtle">{x.note}</span>
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
      <div ref={scroller} data-s3-scroller className="min-h-0 min-w-0 flex-1 overflow-y-auto rounded-md bg-surface shadow-xs ring-1 ring-line scrollbar-thin">
        <div className="mx-auto grid max-w-5xl gap-5 p-5">
          {block("profile", <ProfileCard s={s} />)}
          {block("image", (
            <Card id="se-image" icon={Server} title={t("editor.labEnv.image.title")} note={s.image?.label} info={t("editor.labEnv.image.info")}>
              <div className="grid gap-3 px-4 pb-4">
                <ImageCards images={s.images} loading={!s.images.length} mode="choose" value={c.imageId} disabled={s.locked} onPick={(id) => s.edit((d) => ({ ...d, imageId: id }))} />
                <ImageDetail image={s.image} />
              </div>
            </Card>
          ))}
          {block("packages", (
            <Card id="se-packages" icon={Package} title={t("editor.labEnv.machineTab.sections.packages")}>
              <div className="px-4 pb-4"><PackagesStep s={s} /></div>
            </Card>
          ))}
          {block("services", (
            <Card id="se-services" icon={Settings2} title={t("editor.labEnv.machineTab.sections.services")}>
              <div className="px-4 pb-4"><ServicesStep s={s} /></div>
            </Card>
          ))}
          {block("ports", <PortsCard s={s} />)}
          {block("scripts", (
            <div className="grid gap-4">
              {s.recipeCatalog ? <LearnerScript s={s} r={r} set={set} /> : <span aria-busy aria-label={t("editor.lab.page.loading")} className="skeleton block h-64 rounded-md" />}
              {root ? (
                <Card id="se-setup-script" icon={KeyRound} title={t("editor.labEnv.setup.script")} info={t("editor.labEnv.setup.info")} note={t("editor.labEnv.setup.rootNote")}>
                  <div className="grid gap-2 px-4 pb-4">
                    <ScriptEditor id="setup" value={c.setupScript} readOnly={s.locked} onChange={(text) => s.edit((d) => ({ ...d, setupScript: text }))} label={t("editor.labEnv.setup.label")} className="h-80" />
                    <ScriptFacts text={c.setupScript}><span>{t("editor.labEnv.setup.note", { dir: c.workDir })}</span></ScriptFacts>
                  </div>
                </Card>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
