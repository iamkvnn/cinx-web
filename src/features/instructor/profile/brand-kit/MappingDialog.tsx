import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Select } from "@/features/instructor/editor/ui/settings";
import { SceneView } from "@/features/instructor/lesson-ai/SceneView";
import type { LessonStyle } from "@/features/instructor/lesson-ai/style/spec";
import { StudioDialog } from "@/features/instructor/ui/StudioDialog";
import { btn } from "@/features/instructor/ui/classes";
import type { BrandTemplate, TemplateMapping } from "@/shared/api/endpoints/brand-kit-api";
import { Button } from "@/shared/ui/Button";
import { fontsText, KINDS, layoutsOf, sampleScenes, styleTemplate, warningText } from "./model";

interface MappingDialogProps {
  template: BrandTemplate;
  /** the kit's look, for what a template layout leaves to the style (colours of the code, the fallback ink) */
  style: LessonStyle;
  assets: Record<string, string>;
  saving: boolean;
  onSave: (mapping: TemplateMapping) => void;
  onClose: () => void;
}

/** UC-AIS-02 step 4: for each kind of scene, which layout of the template it uses, with the scene drawn on that layout (BR-AIS-12). */
export function MappingDialog({ template, style, assets, saving, onSave, onClose }: MappingDialogProps) {
  const { t } = useTranslation("studio");
  const layouts = layoutsOf(template);
  const [mapping, setMapping] = useState<TemplateMapping>(() => template.mapping ?? ({ title: 0, bullets: 0, code: 0, compare: 0, takeaway: 0 } satisfies TemplateMapping));
  const scenes = sampleScenes(t);
  const changed = KINDS.some((kind) => mapping[kind] !== template.mapping?.[kind]);
  const options = layouts.map((layout) => ({ value: String(layout.index), label: `${layout.index + 1}. ${layout.name}` }));
  const notes = [warningText(t, template.warnings), fontsText(t, template.replacedFonts)].filter(Boolean);

  return (
    <StudioDialog
      title={t("brandKit.mapping.title", { name: template.name })}
      subtitle={t("brandKit.mapping.subtitle")}
      closeLabel={t("common.close")}
      onClose={() => (saving ? undefined : onClose())}
      className="flex w-230 flex-col overflow-hidden"
      initialFocus="button[role=combobox]"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className={btn("ghost")}>{t("common.cancel")}</button>
          <Button onClick={() => onSave(mapping)} loading={saving} disabled={template.status === "READY" && !changed}>{t("brandKit.mapping.save")}</Button>
        </>
      }
    >
      <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto px-5 py-4 scrollbar-thin">
        {notes.length ? <ul className="m-0 grid gap-1 rounded-md bg-soft px-3 py-2.5 text-xs font-medium leading-snug text-fg-muted">{notes.map((note) => <li key={note} className="list-none">{note}</li>)}</ul> : null}
        {KINDS.map((kind) => {
          const drawn = styleTemplate(template, mapping);
          return (
            <section key={kind} aria-labelledby={`map-${kind}`}>
              <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_300px]">
                <div className="grid content-start gap-2">
                  <h3 id={`map-${kind}`} className="m-0 text-sm font-semibold text-fg">{t(`lessonAi.kind.${kind}`)}</h3>
                  <Select value={String(mapping[kind])} onChange={(value) => setMapping((current) => ({ ...current, [kind]: Number(value) }))} options={options} aria-label={t("brandKit.mapping.layoutOf", { kind: t(`lessonAi.kind.${kind}`) })} disabled={saving} />
                </div>
                {drawn ? <SceneView scene={scenes[kind]} style={{ ...style, template: drawn }} assets={assets} still className="rounded-md shadow-xs ring-1 ring-line" /> : null}
              </div>
            </section>
          );
        })}
      </div>
    </StudioDialog>
  );
}
