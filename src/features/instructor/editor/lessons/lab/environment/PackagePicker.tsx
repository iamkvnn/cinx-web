import { focusOnMount } from "../../../lib/focus-on-mount";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Activity, Check, Code, Database, Globe, Package, Plus, Search, SquareTerminal, X, type LucideIcon } from "lucide-react";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { cn } from "@/shared/lib/utils";
import { previewProposal } from "@/shared/config/preview";
import { btn } from "../../../../ui/classes";
import { inputClass } from "../../../ui/field-classes";
import { IconButton } from "../../../ui/Tip";
import type { LabPackageCategory as PackageCategory, LabRecipePackage as PackageInfo } from "@/shared/types/lab-environment";
import { recipeOf } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

const CATEGORIES: PackageCategory[] = ["network", "database", "build", "cli", "web", "monitor"];

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d").toLowerCase();
const CATEGORY_ICON: Record<PackageCategory, LucideIcon> = { network: Globe, database: Database, build: Code, cli: SquareTerminal, web: Package, monitor: Activity };
const has = (p: PackageInfo, image: string) => (p.preinstalled as string[]).includes(image);

/**
 * Step "Gói cài sẵn": the chosen packages as rows (icon, name, what it is for), and "Thêm gói" opening a picker in the
 * manner of a cloud console's: search, filter by category, a checkbox per row, what each package does, and which ones
 * the base image already has.
 */
export function PackagesStep({ s }: { s: LabEnvSession }) {
  const imageId = s.content!.imageId;
  const locked = s.locked;
  const PACKAGES = s.recipeCatalog?.packageInfo ?? [];
  const chosen = recipeOf(s.content!).packages;
  const setChosen = (names: string[]) => s.edit((d) => ({ ...d, recipe: { ...recipeOf(d), packages: names } }));
  const { t } = useTranslation("studio");
  const [open, setOpen] = useState(() => import.meta.env.DEV && previewProposal("se-pkg-open"));
  const rows = chosen.map((n) => PACKAGES.find((p) => p.name === n)).filter((p): p is PackageInfo => Boolean(p));
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex-1" />
        <span className="text-xs tabular-nums text-fg-subtle">{t("editor.labEnv.steps.packages.count", { n: chosen.length, max: s.recipeCatalog?.limits.maxPackages ?? 30 })}</span>
        <button type="button" disabled={locked} onClick={() => setOpen(true)} className={btn("primary", "sm")}><Plus aria-hidden />{t("editor.labEnv.steps.packages.add")}</button>
      </div>
      {rows.length ? (
        <ul className="m-0 grid list-none divide-y divide-line overflow-hidden rounded-md border border-line bg-surface p-0">
          {rows.map((p) => {
            const Icon = CATEGORY_ICON[p.category];
            return (
              <li key={p.name} className="flex items-center gap-3 px-3 py-2.5">
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-ctl bg-canvas text-fg-muted ring-1 ring-inset ring-line [&_svg]:size-4"><Icon /></span>
                <span className="min-w-0 flex-1">
                  <b className="block font-code text-sm font-semibold">{p.name}</b>
                  <span className="block truncate text-xs text-fg-muted">{p.description}</span>
                </span>
                <span className="shrink-0 rounded-sm bg-canvas px-1.5 py-0.5 text-xs text-fg-subtle ring-1 ring-inset ring-line max-sm:hidden">{t(`editor.labEnv.steps.packages.cat.${p.category}`)}</span>
                {locked ? null : <IconButton label={t("editor.labEnv.recipe.packages.remove", { name: p.name })} icon={X} tone="bad" onClick={() => setChosen(chosen.filter((x) => x !== p.name))} />}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="m-0 rounded-md border border-dashed border-line-strong p-6 text-center text-sm text-fg-muted">{t("editor.labEnv.steps.packages.none")}</p>
      )}
      <PackageDialog open={open} onOpenChange={setOpen} imageId={imageId} packages={PACKAGES} max={s.recipeCatalog?.limits.maxPackages ?? 30} chosen={chosen} onDone={setChosen} />
    </div>
  );
}

function PackageDialog({ open, onOpenChange, imageId, packages: PACKAGES, max, chosen, onDone }: { open: boolean; onOpenChange: (v: boolean) => void; imageId: string; packages: PackageInfo[]; max: number; chosen: string[]; onDone: (names: string[]) => void }) {
  const { t } = useTranslation("studio");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<PackageCategory | "all">("all");
  const [picked, setPicked] = useState<string[]>(chosen);
  const [seen, setSeen] = useState(open);
  // a fresh opening starts from what the step holds
  if (open !== seen) { setSeen(open); if (open) { setPicked(chosen); setQ(""); setCat("all"); } }
  const needle = fold(q.trim());
  const list = PACKAGES.filter((p) => (cat === "all" || p.category === cat) && (!needle || fold(`${p.name} ${p.description}`).includes(needle)));
  const added = picked.filter((n) => !chosen.includes(n)).length;
  const toggle = (n: string) => setPicked(picked.includes(n) ? picked.filter((x) => x !== n) : picked.length >= max ? picked : [...picked, n]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={t("editor.labEnv.steps.packages.dialogTitle")}
        description={t("editor.labEnv.steps.packages.dialogText")}
        size="lg"
        className="z-float"
        footer={(
          <>
            <span className="mr-auto self-center text-xs tabular-nums text-fg-subtle">{t("editor.labEnv.steps.packages.count", { n: picked.length, max })}</span>
            <button type="button" onClick={() => onOpenChange(false)} className={btn("ghost", "md")}>{t("editor.labEnv.package.cancel")}</button>
            <button type="button" onClick={() => { onDone(picked); onOpenChange(false); }} className={btn("primary", "md")}>{added ? t("editor.labEnv.steps.packages.addN", { count: added }) : t("editor.labEnv.steps.packages.save")}</button>
          </>
        )}
      >
        <div className="grid gap-3">
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
            <input type="search" ref={focusOnMount} aria-label={t("editor.labEnv.steps.packages.search")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("editor.labEnv.steps.packages.search")} spellCheck={false} className={inputClass(false, "h-10 w-full pl-9")} />
          </div>
          <div role="radiogroup" aria-label={t("editor.labEnv.steps.packages.filter")} className="flex flex-wrap gap-1.5">
            {(["all", ...CATEGORIES] as const).map((c) => {
              const Icon = c === "all" ? Package : CATEGORY_ICON[c];
              return (
                <button key={c} type="button" role="radio" aria-checked={cat === c} onClick={() => setCat(c)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 ring-inset outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-brand/40 [&_svg]:size-3.5", cat === c ? "bg-brand-subtle text-brand ring-brand/40" : "bg-surface text-fg-muted ring-line hover:bg-soft hover:text-fg")}>
                  <Icon aria-hidden />{t(`editor.labEnv.steps.packages.cat.${c}`)}
                </button>
              );
            })}
          </div>
          <ul aria-label={t("editor.labEnv.steps.packages.list")} className="m-0 grid max-h-[46vh] list-none overflow-y-auto rounded-md border border-line p-0 scrollbar-thin">
            {list.length ? list.map((p) => {
              const Icon = CATEGORY_ICON[p.category];
              const on = picked.includes(p.name);
              const built = has(p, imageId);
              return (
                <li key={p.name} className="border-b border-line last:border-b-0">
                  <label className={cn("flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors duration-fast hover:bg-canvas", on && "bg-brand-subtle/40", built && "cursor-default opacity-70")}>
                    <input type="checkbox" checked={on || built} disabled={built} onChange={() => toggle(p.name)} className="size-4 shrink-0 accent-[var(--color-brand)]" />
                    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-ctl bg-canvas text-fg-muted ring-1 ring-inset ring-line [&_svg]:size-4"><Icon /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block font-code text-sm font-semibold">{p.name}</b>
                      <span className="block text-xs text-fg-muted">{p.description}</span>
                    </span>
                    {built ? <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ok-strong"><Check aria-hidden className="size-3.5" />{t("editor.labEnv.steps.packages.preinstalled")}</span> : <span className="shrink-0 text-xs text-fg-subtle max-sm:hidden">{t(`editor.labEnv.steps.packages.cat.${p.category}`)}</span>}
                  </label>
                </li>
              );
            }) : <li className="px-3 py-6 text-center text-sm text-fg-muted">{t("editor.labEnv.steps.packages.noMatch", { q: q.trim() })}</li>}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
