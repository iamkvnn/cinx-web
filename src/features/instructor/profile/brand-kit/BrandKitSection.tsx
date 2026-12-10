import { useEffect, useMemo, useState } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { btn } from "@/features/instructor/ui/classes";
import type { BrandKit } from "@/shared/api/endpoints/brand-kit-api";
import { toApiError } from "@/shared/api/errors";
import { useToastStore } from "@/shared/stores/toast-store";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { Section } from "../ProfileSections";
import { ColorField } from "./ColorField";
import { KitPreview } from "./KitPreview";
import { LogoPicker } from "./LogoPicker";
import { logoColors, prepareLogo, type FileProblem } from "./logo";
import { draftOf, HEX, kitStyle, NAME_MAX, sameDraft, type KitDraft } from "./model";
import { useBrandKit, useBrandKitActions } from "./queries";
import { TemplateList } from "./TemplateList";
import { fieldClass, labelClass } from "./ui";

type Slot = "light" | "dark";

/** "Nhận diện thương hiệu" of /instructor/profile (UC-AIS-01 and 02): name, logos, colours and PowerPoint templates, with the pages they make beside the form. */
export function BrandKitSection() {
  const { t } = useTranslation("studio");
  const kit = useBrandKit();
  return (
    <Section id="profile-brand" title={t("brandKit.title")} text={t("brandKit.text")}>
      {kit.isPending ? (
        <div aria-busy className="grid gap-4"><Skeleton className="h-9 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-9 w-2/3" /></div>
      ) : kit.isError || !kit.data ? (
        <StateCard tone="error" icon={<WifiOff aria-hidden />} title={t("brandKit.loadFailed.title")} text={t("brandKit.loadFailed.text")}
          actions={<button type="button" disabled={kit.isFetching} onClick={() => kit.refetch()} className={btn("primary")}><RefreshCw aria-hidden />{t("common.retry")}</button>} />
      ) : (
        <KitForm kit={kit.data} />
      )}
    </Section>
  );
}

function KitForm({ kit }: { kit: BrandKit }) {
  const { t } = useTranslation("studio");
  const addToast = useToastStore((s) => s.addToast);
  const actions = useBrandKitActions();
  const saved = useMemo(() => draftOf(kit), [kit]);
  const [draft, setDraft] = useState<KitDraft>(saved);
  // an object URL per logo key chosen in this visit, so the preview shows it before the signed URL exists
  const [local, setLocal] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Slot | null>(null);
  const [problem, setProblem] = useState<Partial<Record<Slot, FileProblem | "upload">>>({});
  const [adjusted, setAdjusted] = useState<{ brandColor?: string; accentColor?: string }>({});
  // set when the colours were filled in from a logo just picked, until the instructor edits them
  const [fromLogo, setFromLogo] = useState(false);
  useEffect(() => () => Object.values(local).forEach((url) => URL.revokeObjectURL(url)), [local]);

  const assets = useMemo(() => ({ ...kit.assets, ...local }), [kit.assets, local]);
  const urlOf = (key: string | null) => (key ? assets[key] ?? null : null);
  const dirty = !sameDraft(saved, draft);
  const colorsOk = HEX.test(draft.brandColor) && HEX.test(draft.accentColor);
  const style = useMemo(() => kitStyle(draft, t("brandKit.sample.fallbackName")), [draft, t]);
  const savedStyle = useMemo(() => kitStyle(saved, t("brandKit.sample.fallbackName")), [saved, t]);

  const change = (patch: Partial<KitDraft>) => setDraft((current) => ({ ...current, ...patch }));

  async function pick(slot: Slot, file: File) {
    setProblem((current) => ({ ...current, [slot]: undefined }));
    const prepared = await prepareLogo(file);
    if (typeof prepared === "string") return setProblem((current) => ({ ...current, [slot]: prepared }));
    setBusy(slot);
    try {
      const key = await actions.uploadLogo.mutateAsync(prepared);
      setLocal((current) => ({ ...current, [key]: URL.createObjectURL(prepared.blob) }));
      change(slot === "light" ? { logoLight: key } : { logoDark: key });
      // the first light logo is the brand's main mark: its colours are offered while the colours are untouched
      if (slot === "light" && !saved.logoLight && saved.brandColor === draft.brandColor && saved.accentColor === draft.accentColor) {
        const colors = await logoColors(prepared.blob);
        if (colors) {
          change({ brandColor: colors.brand, ...(colors.accent ? { accentColor: colors.accent } : {}) });
          setAdjusted({});
          setFromLogo(true);
        }
      }
    } catch {
      setProblem((current) => ({ ...current, [slot]: "upload" }));
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    try {
      const next = await actions.save.mutateAsync({
        displayName: draft.displayName.trim() || null,
        logoLightKey: draft.logoLight,
        logoDarkKey: draft.logoDark,
        brandColor: draft.brandColor,
        accentColor: draft.accentColor,
      });
      const back = draftOf(next);
      setAdjusted({
        brandColor: back.brandColor.toLowerCase() !== draft.brandColor.toLowerCase() ? draft.brandColor : undefined,
        accentColor: back.accentColor.toLowerCase() !== draft.accentColor.toLowerCase() ? draft.accentColor : undefined,
      });
      setDraft(back);
      addToast(t("brandKit.saved"), "success");
    } catch (error) {
      addToast(toApiError(error)?.status === 403 ? t("brandKit.saveForbidden") : t("brandKit.saveFailed"), "error");
    }
  }

  const saving = actions.save.isPending;
  return (
    <div className="grid gap-8">
      <div className="@container">
        <div className="grid gap-8 @2xl:grid-cols-[minmax(0,1fr)_280px]">
          <form className="grid content-start gap-5" onSubmit={(event) => { event.preventDefault(); if (dirty && colorsOk && !busy) void save(); }}>
            <div className="grid gap-1.5">
              <div className="flex min-h-5 items-center gap-x-1">
                <label htmlFor="brand-name" className={labelClass}>{t("brandKit.name.label")}</label>
                <small className="ml-auto text-xs font-normal tabular-nums text-fg-subtle">{draft.displayName.length}/{NAME_MAX}</small>
              </div>
              <input id="brand-name" value={draft.displayName} maxLength={NAME_MAX} disabled={saving} placeholder={t("brandKit.name.placeholder")} onChange={(event) => change({ displayName: event.target.value })} className={fieldClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <LogoPicker tone="light" src={urlOf(draft.logoLight)} busy={busy === "light"} error={problem.light} disabled={saving} onPick={(file) => void pick("light", file)} onClear={() => change({ logoLight: null })} />
              <LogoPicker tone="dark" src={urlOf(draft.logoDark)} busy={busy === "dark"} error={problem.dark} disabled={saving} onPick={(file) => void pick("dark", file)} onClear={() => change({ logoDark: null })} />
            </div>
            <div className="grid gap-3 @sm:grid-cols-2">
              <ColorField label={t("brandKit.color.brand")} info={t("brandKit.color.brandInfo")} value={draft.brandColor} adjustedFrom={adjusted.brandColor} disabled={saving}
                onChange={(value) => { change({ brandColor: value }); setFromLogo(false); setAdjusted((current) => ({ ...current, brandColor: undefined })); }} />
              <ColorField label={t("brandKit.color.accent")} info={t("brandKit.color.accentInfo")} value={draft.accentColor} adjustedFrom={adjusted.accentColor} disabled={saving}
                onChange={(value) => { change({ accentColor: value }); setFromLogo(false); setAdjusted((current) => ({ ...current, accentColor: undefined })); }} />
            </div>
            {fromLogo ? <p className="m-0 -mt-2 text-xs leading-snug text-fg-muted">{t("brandKit.color.fromLogo")}</p> : null}
            <div className="flex items-center justify-end gap-2">
              {dirty ? <button type="button" disabled={saving} onClick={() => { setDraft(saved); setAdjusted({}); setProblem({}); }} className={btn("plain")}>{t("brandKit.reset")}</button> : null}
              <button type="submit" disabled={!dirty || !colorsOk || !!busy || saving} className={btn("primary")}>{saving ? t("brandKit.saving") : t("brandKit.save")}</button>
            </div>
          </form>
          <KitPreview style={style} assets={assets} className="@2xl:sticky @2xl:top-32 @2xl:self-start" />
        </div>
      </div>
      <div className="border-t border-line pt-6"><TemplateList kit={kit} style={savedStyle} /></div>
    </div>
  );
}
