import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Check, CircleAlert, Package, Plus, Search, Server, Terminal, TriangleAlert, X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { LabRecipe, LabRecipeService } from "@/shared/types/lab-environment";
import { inputClass } from "../../../ui/field-classes";
import { Switch } from "../../../ui/fields";
import { InlineSwitch } from "../../../ui/settings";
import { IconButton } from "../../../ui/Tip";
import { Card } from "../s3/SolutionCard";
import { RecipeFiles } from "./RecipeFiles";
import { ScriptEditor, ScriptFacts } from "./Scripts";
import { byteLength, offeredOn, recipeOf, servicesFor } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";
import { localeOf } from "@/shared/i18n";

/** Packages shown below the search box at once; typing narrows the rest. */
const SHOWN = 12;

/** How a limit reads next to its count: red once it is passed. */
const Limit = ({ n, max, over }: { n: number; max: number; over?: boolean }) => <span className={cn("tabular-nums", over && "font-semibold text-bad-strong")}>{n}/{max}</span>;

function Packages({ s, r, set }: { s: LabEnvSession; r: LabRecipe; set: (p: Partial<LabRecipe>) => void }) {
  const { t } = useTranslation("studio");
  const cat = s.recipeCatalog!;
  const [q, setQ] = useState("");
  const left = cat.packages.filter((x) => !r.packages.includes(x));
  const hits = left.filter((x) => x.includes(q.trim().toLowerCase()));
  const full = r.packages.length >= cat.limits.maxPackages;
  return (
    <Card id="se-recipe-packages" icon={Package} title={t("editor.labEnv.recipe.packages.title")} info={t("editor.labEnv.recipe.packages.info")} note={<Limit n={r.packages.length} max={cat.limits.maxPackages} over={r.packages.length > cat.limits.maxPackages} />}>
      <div className="grid gap-3 px-4 pb-4">
        {r.packages.length ? (
          <ul aria-label={t("editor.labEnv.recipe.packages.chosen")} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {r.packages.map((x) => (
              <li key={x} className="inline-flex h-7 items-center gap-0.5 rounded-sm bg-brand-subtle pl-2.5 pr-0.5 font-code text-xs font-semibold text-brand">
                {x}
                {s.locked ? <span className="w-2" /> : <IconButton label={t("editor.labEnv.recipe.packages.remove", { name: x })} icon={X} onClick={() => set({ packages: r.packages.filter((p) => p !== x) })} className="size-6 text-brand hover:bg-brand/10 [&_svg]:size-3.5" />}
              </li>
            ))}
          </ul>
        ) : <p className="m-0 text-sm text-fg-subtle">{t("editor.labEnv.recipe.packages.none")}</p>}
        {s.locked ? null : (
          <div className="grid gap-2">
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
              <input type="search" aria-label={t("editor.labEnv.recipe.packages.search")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("editor.labEnv.recipe.packages.search")} spellCheck={false} autoComplete="off" className={inputClass(false, "w-full pl-9 font-code text-xs")} />
            </div>
            {hits.length ? (
              <ul aria-label={t("editor.labEnv.recipe.packages.offered")} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {hits.slice(0, SHOWN).map((x) => (
                  <li key={x}>
                    <button type="button" disabled={full} onClick={() => set({ packages: [...r.packages, x] })} className="inline-flex h-7 items-center gap-1 rounded-sm bg-canvas px-2 font-code text-xs text-fg-muted ring-1 ring-inset ring-line transition-colors duration-fast hover:bg-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-45 [&_svg]:size-3"><Plus aria-hidden />{x}</button>
                  </li>
                ))}
              </ul>
            ) : <p className="m-0 text-sm text-fg-subtle">{q.trim() ? t("editor.labEnv.recipe.packages.noMatch", { q: q.trim() }) : t("editor.labEnv.recipe.packages.all")}</p>}
            <p className="m-0 text-xs text-fg-subtle">{full ? t("editor.labEnv.recipe.packages.full", { max: cat.limits.maxPackages }) : hits.length > SHOWN ? t("editor.labEnv.recipe.packages.more", { shown: SHOWN, total: hits.length }) : t("editor.labEnv.recipe.packages.note", { count: cat.packages.length })}</p>
          </div>
        )}
      </div>
    </Card>
  );
}

function ServiceCard({ s, def, on, editable, offered, set, r }: { s: LabEnvSession; def: LabRecipeService | { id: string; label: string; editable: string[]; ports: number[] }; on: boolean; editable: boolean; offered: boolean; set: (p: Partial<LabRecipe>) => void; r: LabRecipe }) {
  const { t } = useTranslation("studio");
  const patch = (fn: (x: LabRecipe["services"][number]) => LabRecipe["services"][number]) => set({ services: r.services.map((x) => (x.id === def.id ? fn(x) : x)) });
  return (
    <li data-service={def.id} className={cn("grid content-start gap-2.5 rounded-md border bg-surface p-3 transition-colors duration-fast", on ? "border-brand/50" : "border-line", !offered && "border-bad/50")}>
      <div className="flex items-center gap-2.5">
        <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-ctl [&_svg]:size-4", on ? "bg-brand-subtle text-brand" : "bg-canvas text-fg-muted ring-1 ring-inset ring-line")}><Server /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-tight">{def.label}</span>
          <span className="block truncate font-code text-xs text-fg-subtle">{def.id}</span>
        </span>
        <label htmlFor={`se-svc-${def.id}`} className="sr-only">{t("editor.labEnv.recipe.services.on", { name: def.label })}</label>
        <Switch id={`se-svc-${def.id}`} label={t("editor.labEnv.recipe.services.on", { name: def.label })} hideLabel checked={on} disabled={s.locked || (!on && !offered)} onChange={(v) => set({ services: v ? [...r.services, { id: def.id, learnerEditable: false }] : r.services.filter((x) => x.id !== def.id) })} />
      </div>
      {!offered ? (
        <p role="alert" className="m-0 flex items-start gap-1.5 text-xs font-medium leading-snug text-bad-strong [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0"><TriangleAlert aria-hidden />{t("editor.labEnv.recipe.services.notOffered", { image: s.image?.label ?? "" })}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-fg-subtle">
        {def.ports.map((p) => <span key={p} className="rounded-sm bg-canvas px-1.5 py-0.5 font-medium tabular-nums text-fg-muted ring-1 ring-inset ring-line">{t("editor.labEnv.recipe.services.port", { port: p })}</span>)}
        {def.ports.length ? null : <span>{t("editor.labEnv.recipe.services.noPort")}</span>}
      </div>
      <div className={cn("grid gap-1", !on && "opacity-60")}>
        <p className="m-0 text-xs font-semibold text-fg-subtle">{t("editor.labEnv.recipe.services.paths")}</p>
        <ul className="m-0 grid list-none gap-0.5 p-0">
          {def.editable.map((p) => <li key={p} className="truncate font-code text-xs text-fg-muted">{p}</li>)}
        </ul>
      </div>
      <InlineSwitch id={`se-svc-edit-${def.id}`} label={t("editor.labEnv.recipe.services.editable")} info={t("editor.labEnv.recipe.services.editableInfo", { paths: def.editable.join(", ") })} checked={on && editable} disabled={s.locked || !on} onChange={(v) => patch((x) => ({ ...x, learnerEditable: v }))} />
    </li>
  );
}

function Services({ s, r, set }: { s: LabEnvSession; r: LabRecipe; set: (p: Partial<LabRecipe>) => void }) {
  const { t } = useTranslation("studio");
  const cat = s.recipeCatalog!;
  const imageId = s.content!.imageId;
  const offered = servicesFor(cat, imageId);
  const stray = r.services.filter((x) => !offered.some((d) => d.id === x.id));
  const hidden = cat.services.length - offered.length;
  return (
    <Card id="se-recipe-services" icon={Server} title={t("editor.labEnv.recipe.services.title")} info={t("editor.labEnv.recipe.services.info")} note={r.services.length ? t("editor.labEnv.recipe.services.noteOn", { count: r.services.length }) : t("editor.labEnv.recipe.services.noteOff")}>
      <div className="grid gap-3 px-4 pb-4">
        <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2 2xl:grid-cols-3">
          {offered.map((def) => {
            const x = r.services.find((v) => v.id === def.id);
            return <ServiceCard key={def.id} s={s} def={def} on={Boolean(x)} editable={Boolean(x?.learnerEditable)} offered set={set} r={r} />;
          })}
          {stray.map((x) => {
            const def = cat.services.find((d) => d.id === x.id);
            return <ServiceCard key={x.id} s={s} def={def ?? { id: x.id, label: x.id, editable: [], ports: [] }} on editable={x.learnerEditable} offered={Boolean(def) && offeredOn(def!, imageId)} set={set} r={r} />;
          })}
        </ul>
        <p className="m-0 flex items-start gap-2 text-xs leading-snug text-fg-subtle [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
          <Terminal aria-hidden />
          <span><Trans t={t} i18nKey="editor.labEnv.recipe.services.labctl" components={{ c: <code className="rounded-xs bg-canvas px-1 font-code text-fg-muted" /> }} />{hidden > 0 ? ` ${t("editor.labEnv.recipe.services.hidden", { count: hidden, image: s.image?.label ?? "" })}` : ""}</span>
        </p>
      </div>
    </Card>
  );
}

export function LearnerScript({ s, r, set }: { s: LabEnvSession; r: LabRecipe; set: (p: Partial<LabRecipe>) => void }) {
  const { t } = useTranslation("studio");
  const max = s.recipeCatalog!.limits.maxLearnerScriptBytes;
  const size = byteLength(r.learnerScript);
  return (
    <Card id="se-recipe-script" icon={Terminal} title={t("editor.labEnv.recipe.script.title")} info={t("editor.labEnv.recipe.script.info")} note={t("editor.labEnv.recipe.script.note")}>
      <div className="grid gap-2 px-4 pb-4">
        <ScriptEditor id="recipe-learner" value={r.learnerScript} readOnly={s.locked} onChange={(text) => set({ learnerScript: text })} label={t("editor.labEnv.recipe.script.label")} className="h-56" />
        <ScriptFacts text={r.learnerScript} who="learner">
          <span className={cn("inline-flex items-center gap-1 tabular-nums", size > max && "font-semibold text-bad-strong")}>{size > max ? <CircleAlert aria-hidden className="size-3.5" /> : <Check aria-hidden className="size-3.5" />}{t("editor.labEnv.recipe.script.size", { size: (size / 1024).toLocaleString(localeOf(), { maximumFractionDigits: 1 }), max: Math.round(max / 1024) })}</span>
        </ScriptFacts>
      </div>
    </Card>
  );
}

/** The recipe of a machine: packages, services, files and the learner script, each in a card with its limits beside it. */
export function RecipeForm({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  if (!s.recipeCatalog) return <span aria-busy aria-label={t("editor.lab.page.loading")} className="skeleton block h-64 rounded-md" />;
  const r = recipeOf(s.content!);
  const update = (fn: (r: LabRecipe) => LabRecipe) => s.edit((d) => ({ ...d, recipe: fn(recipeOf(d)) }));
  const set = (p: Partial<LabRecipe>) => update((cur) => ({ ...cur, ...p }));
  return (
    <div className="grid gap-4">
      <Packages s={s} r={r} set={set} />
      <Services s={s} r={r} set={set} />
      <RecipeFiles s={s} r={r} update={update} />
      <LearnerScript s={s} r={r} set={set} />
    </div>
  );
}
