import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FolderLock, Network, Play, Server, ShieldCheck, SquareTerminal, TriangleAlert } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { inputClass } from "../../../ui/field-classes";
import { Switch } from "../../../ui/fields";
import { InlineSwitch } from "../../../ui/settings";
import type { LabRecipe, LabRecipeService } from "@/shared/types/lab-environment";
import { recipeOf } from "./model";
import type { LabEnvSession } from "./use-lab-env-studio";

interface ServiceState {
  on: boolean;
  boot: boolean;
  learnerEdits: boolean;
  learnerRestarts: boolean;
}

const APP_ID = "app";
type Recipe = LabRecipe;

/**
 * Step "Dịch vụ", as a master list and a detail: every service the machine may run with its switch on the left; the
 * selected one's deeper settings on the right (start at boot, what the learner may edit or restart, the config test,
 * its ports). "Ứng dụng của bạn" is the last row, the lab's own program run as the learner.
 */
export function ServicesStep({ s }: { s: LabEnvSession }) {
  const { t } = useTranslation("studio");
  const imageId = s.content!.imageId;
  const locked = s.locked;
  const SERVICES = s.recipeCatalog?.services ?? [];
  const recipe = recipeOf(s.content!);
  const update = (fn: (r: Recipe) => Recipe) => s.edit((d) => ({ ...d, recipe: fn(recipeOf(d)) }));
  const [sel, setSel] = useState(SERVICES[0]?.id ?? APP_ID);
  const get = (id: string): ServiceState => {
    if (id === APP_ID) return { on: Boolean(recipe.app), boot: true, learnerEdits: false, learnerRestarts: true };
    const row = recipe.services.find((x) => x.id === id);
    return row
      ? { on: true, boot: row.boot !== false, learnerEdits: row.learnerEditable, learnerRestarts: row.learnerRestarts !== false }
      : { on: false, boot: true, learnerEdits: true, learnerRestarts: true };
  };
  const patch = (id: string, p: Partial<ServiceState>) => {
    if (id === APP_ID) {
      if (p.on !== undefined) update((r) => ({ ...r, app: p.on ? r.app ?? { command: "", dir: "", port: null } : null }));
      return;
    }
    const next = { ...get(id), ...p };
    update((r) => {
      const others = r.services.filter((x) => x.id !== id);
      if (!next.on) return { ...r, services: others };
      const row = { id, learnerEditable: next.learnerEdits, boot: next.boot, learnerRestarts: next.learnerRestarts };
      const at = r.services.findIndex((x) => x.id === id);
      return { ...r, services: at >= 0 ? r.services.map((x) => (x.id === id ? row : x)) : [...r.services, row] };
    });
  };
  const app = recipe.app ?? { command: "", dir: "", port: null };
  const setApp = (p: Partial<NonNullable<Recipe["app"]>>) => update((r) => ({ ...r, app: { ...(r.app ?? { command: "", dir: "", port: null }), ...p } }));
  const offered = (x: LabRecipeService) => !x.images || x.images.includes(imageId);
  const info = SERVICES.find((x) => x.id === sel);
  const cur = get(sel);

  return (
    <div className="@container grid gap-3">
      <div className="grid min-h-[26rem] overflow-hidden rounded-md border border-line bg-surface @3xl:grid-cols-[17rem_minmax(0,1fr)]">
        <ul aria-label={t("editor.labEnv.steps.services.list")} className="m-0 list-none overflow-y-auto border-line p-1.5 scrollbar-thin max-@3xl:max-h-72 max-@3xl:border-b @3xl:border-r">
          {[...SERVICES.map((x) => ({ id: x.id, label: x.label, note: x.description, can: offered(x) })), { id: APP_ID, label: t("editor.labEnv.app.title"), note: t("editor.labEnv.steps.services.appNote"), can: true }].map((x) => {
            const st = get(x.id);
            return (
              <li key={x.id}>
                <div className={cn("flex items-center gap-2.5 rounded-sm px-2 py-2 transition-colors duration-fast", sel === x.id ? "bg-brand-subtle" : "hover:bg-canvas")}>
                  <button type="button" onClick={() => setSel(x.id)} aria-current={sel === x.id || undefined} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                    <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-ctl [&_svg]:size-4", st.on ? "bg-brand text-on-brand" : "bg-canvas text-fg-muted ring-1 ring-inset ring-line")}>{x.id === APP_ID ? <SquareTerminal /> : <Server />}</span>
                    <span className="min-w-0 flex-1">
                      <b className={cn("block truncate text-sm font-semibold", !x.can && "text-fg-subtle")}>{x.label}</b>
                      <span className="block truncate text-xs text-fg-subtle">{x.can ? x.note : t("editor.labEnv.steps.services.otherImage")}</span>
                    </span>
                  </button>
                  <label htmlFor={`svc-${x.id}`} className="sr-only">{t("editor.labEnv.recipe.services.on", { name: x.label })}</label>
                  <Switch id={`svc-${x.id}`} label={t("editor.labEnv.recipe.services.on", { name: x.label })} hideLabel checked={st.on} disabled={locked || !x.can} onChange={(v) => { patch(x.id, { on: v }); setSel(x.id); }} />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="min-w-0 p-4">
          {sel === APP_ID ? (
            <Detail title={t("editor.labEnv.app.title")} sub={t("editor.labEnv.steps.services.appSub")} on={get(APP_ID).on}>
              <label className="grid gap-1 text-xs font-semibold text-fg-subtle">{t("editor.labEnv.app.command")}
                <input value={app.command} readOnly={locked} maxLength={s.recipeCatalog?.limits.maxAppCommandChars ?? 500} onChange={(e) => setApp({ command: e.target.value.replace(/[\r\n]/g, " ") })} spellCheck={false} className={inputClass(!app.command.trim(), "w-full font-code text-sm text-fg")} />
              </label>
              <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
                <label className="grid min-w-0 gap-1 text-xs font-semibold text-fg-subtle">{t("editor.labEnv.app.dir")}
                  <input value={app.dir} readOnly={locked} onChange={(e) => setApp({ dir: e.target.value })} spellCheck={false} className={inputClass(false, "w-full font-code text-sm text-fg")} />
                </label>
                <label className="grid min-w-0 gap-1 text-xs font-semibold text-fg-subtle">{t("editor.labEnv.app.port")}
                  <input inputMode="numeric" value={app.port ?? ""} readOnly={locked} onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setApp({ port: v ? Number(v) : null }); }} className={inputClass(false, "w-full font-code text-sm tabular-nums text-fg")} />
                </label>
              </div>
              <Toggles id={APP_ID} st={get(APP_ID)} patch={patch} locked={locked} canEdit={false} />
              <Facts items={[[ShieldCheck, t("editor.labEnv.steps.services.appUser")], [Play, t("editor.labEnv.steps.services.restartCmd", { id: APP_ID })]]} />
            </Detail>
          ) : info ? (
            <Detail title={info.label} sub={info.description} on={cur.on} warn={!offered(info) ? t("editor.labEnv.steps.services.otherImage") : undefined}>
              <Toggles id={info.id} st={cur} patch={patch} locked={locked} canEdit={info.editable.length > 0} />
              <Facts items={[
                [Network, info.ports.length ? t("editor.labEnv.steps.services.ports", { ports: info.ports.join(", ") }) : t("editor.labEnv.recipe.services.noPort")],
                [ShieldCheck, t("editor.labEnv.steps.services.test", { cmd: info.test })],
                [Play, t("editor.labEnv.steps.services.restartCmd", { id: info.id })],
              ]} />
              {info.editable.length ? (
                <div className="grid gap-1.5">
                  <p className="m-0 flex items-center gap-1.5 text-xs font-semibold text-fg-subtle"><FolderLock aria-hidden className="size-3.5" />{t("editor.labEnv.recipe.services.paths")}</p>
                  <ul className="m-0 grid list-none gap-1 rounded-md bg-canvas p-2.5 ring-1 ring-inset ring-line">
                    {info.editable.map((p) => <li key={p} className="truncate font-code text-xs text-fg-muted">{p}</li>)}
                  </ul>
                </div>
              ) : null}
            </Detail>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Detail({ title, sub, on, warn, children }: { title: string; sub: string; on: boolean; warn?: string; children: React.ReactNode }) {
  const { t } = useTranslation("studio");
  return (
    <div className="grid content-start gap-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h4 className="m-0 text-base font-semibold">{title}</h4>
          <p className="m-0 text-sm text-fg-muted">{sub}</p>
        </div>
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold", on ? "bg-ok-subtle text-ok-strong" : "bg-canvas text-fg-subtle ring-1 ring-inset ring-line")}>{on ? t("editor.labEnv.steps.services.onBadge") : t("editor.labEnv.steps.services.offBadge")}</span>
      </div>
      {warn ? <p role="alert" className="m-0 flex items-center gap-1.5 text-xs font-medium text-warn-strong"><TriangleAlert aria-hidden className="size-3.5" />{warn}</p> : null}
      <div className={cn("grid gap-4", !on && "opacity-55")}>{children}</div>
    </div>
  );
}

function Toggles({ id, st, patch, locked, canEdit }: { id: string; st: ServiceState; patch: (id: string, p: Partial<ServiceState>) => void; locked: boolean; canEdit: boolean }) {
  const { t } = useTranslation("studio");
  const off = locked || !st.on;
  return (
    <div className="grid gap-0.5 rounded-md p-1 ring-1 ring-inset ring-line">
      <InlineSwitch id={`svc-boot-${id}`} label={t("editor.labEnv.steps.services.boot")} info={t("editor.labEnv.steps.services.bootInfo")} checked={st.boot} disabled={off} onChange={(v) => patch(id, { boot: v })} />
      {canEdit ? <InlineSwitch id={`svc-edit-${id}`} label={t("editor.labEnv.recipe.services.editable")} checked={st.learnerEdits} disabled={off} onChange={(v) => patch(id, { learnerEdits: v })} /> : null}
      <InlineSwitch id={`svc-restart-${id}`} label={t("editor.labEnv.steps.services.restart")} info={t("editor.labEnv.steps.services.restartInfo")} checked={st.learnerRestarts} disabled={off} onChange={(v) => patch(id, { learnerRestarts: v })} />
    </div>
  );
}

function Facts({ items }: { items: [typeof Server, string][] }) {
  return (
    <ul className="m-0 grid list-none gap-1.5 p-0 text-xs text-fg-muted">
      {items.map(([Icon, text]) => <li key={text} className="flex items-start gap-2"><Icon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-fg-subtle" /><span className="min-w-0 font-code">{text}</span></li>)}
    </ul>
  );
}
