import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Flower2, Gift, GraduationCap, Lock, Moon, Sparkles, type LucideIcon } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { Chip } from "@/shared/ui/Chip";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { cn } from "@/shared/lib/utils";
import { useCampusSeason } from "../api/queries";
import { seasonLastDay } from "../lib/season";
import { ACCESSORIES, BOTTOM_COLORS, HAIR_COLORS, HAIR_STYLES, OUTFITS, SEASONAL_ACCESSORIES, seasonKindOf, SKIN_TONES, TOP_COLORS, type Accessory, type AvatarLook, type SeasonKind } from "../scene/look";
import { AvatarStage } from "./AvatarStage";

type ColorKey = "skin" | "hairColor" | "top" | "bottom";

/** Change the character: skin, hair, clothes and an accessory, previewed live. */
export function LookSheet({ open, look, name, onClose, onSave }: { open: boolean; look: AvatarLook; name: string; onClose: () => void; onSave: (look: AvatarLook) => void }) {
  const { t } = useTranslation("campus");
  const [draft, setDraft] = useState(look);
  const swatches = (key: ColorKey, colors: readonly string[]) => (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 text-sm font-bold">{t(`look.${key}`)}</legend>
      <div className="flex flex-wrap gap-2">
        {colors.map((c, i) => (
          <button
            key={c}
            type="button"
            aria-label={t("look.colorName", { n: i + 1 })}
            aria-pressed={draft[key] === c}
            onClick={() => setDraft({ ...draft, [key]: c })}
            className={cn("size-8 rounded-full border border-line ring-2 ring-transparent ring-offset-2 transition-shadow duration-fast focus-visible:outline-none focus-visible:ring-brand/60", draft[key] === c && "ring-brand")}
            style={{ background: c }}
          />
        ))}
      </div>
    </fieldset>
  );
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setDraft(look) : onClose())}>
      <DialogContent
        size="lg"
        title={t("look.title")}
        description={t("look.hint")}
        footer={<Button variant="tactile" onClick={() => onSave(draft)}>{t("look.save")}</Button>}
      >
        <div className="grid gap-6 sm:grid-cols-[200px_1fr]">
          <div className="campus-spotlight flex flex-col items-center gap-2 self-start rounded-lg py-4">
            <AvatarStage look={draft} size={168} />
            <b className="text-base">{name}</b>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            {swatches("skin", SKIN_TONES)}
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-1.5 text-sm font-bold">{t("look.hair")}</legend>
              <div className="flex flex-wrap gap-2">
                {HAIR_STYLES.map((h) => <Chip key={h} pressed={draft.hair === h} onClick={() => setDraft({ ...draft, hair: h })}>{t(`look.hairs.${h}`)}</Chip>)}
              </div>
            </fieldset>
            {swatches("hairColor", HAIR_COLORS)}
            {swatches("top", TOP_COLORS)}
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                <legend className="mb-1.5 text-sm font-bold">{t("look.outfit")}</legend>
                <div className="flex flex-wrap gap-2">
                  {OUTFITS.map((o) => <Chip key={o} pressed={draft.outfit === o} onClick={() => setDraft({ ...draft, outfit: o })}>{t(`look.outfits.${o}`)}</Chip>)}
                </div>
              </fieldset>
            {swatches("bottom", BOTTOM_COLORS)}
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-1.5 text-sm font-bold">{t("look.accessory")}</legend>
              <div className="flex flex-wrap gap-2">
                {ACCESSORIES.map((a) => <Chip key={a} pressed={draft.accessory === a} onClick={() => setDraft({ ...draft, accessory: a })}>{t(`look.accessories.${a}`)}</Chip>)}
              </div>
            </fieldset>
            <SeasonalAccessories open={open} value={draft.accessory} onPick={(a) => setDraft({ ...draft, accessory: a })} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const SEASON_ICON: Record<SeasonKind, LucideIcon> = { noel: Gift, tet: Flower2, exam: GraduationCap, "trung-thu": Moon };

/**
 * Accessories a season unlocks: those the viewer unlocked (in any season) can be worn; the current season's locked
 * ones are shown with how to unlock them; any other locked one stays hidden.
 */
function SeasonalAccessories({ open, value, onPick }: { open: boolean; value: Accessory; onPick: (a: Accessory) => void }) {
  const { t } = useTranslation("campus");
  const hint = useId();
  const query = useCampusSeason();
  const { refetch } = query;
  // an activity finished a moment ago may have unlocked something
  useEffect(() => {
    if (open) void refetch();
  }, [open, refetch]);
  const season = query.data?.season ?? null;
  const kind = seasonKindOf(season?.code);
  const unlocked = new Set(query.data?.unlocked ?? []);
  const offered = new Set(season?.accessories ?? []);
  const shown = SEASONAL_ACCESSORIES.filter((a) => unlocked.has(a) || offered.has(a));
  if (!shown.length) return null;
  const locked = shown.some((a) => !unlocked.has(a));
  const Icon = kind ? SEASON_ICON[kind] : Sparkles;
  return (
    <fieldset className="m-0 flex flex-col gap-2.5 rounded-lg border-0 bg-warn-subtle p-3" aria-describedby={locked ? hint : undefined}>
      <legend className="float-left mb-0.5 flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-bold">
        <span className="inline-flex items-center gap-1.5">
          <Icon aria-hidden className="size-4 text-warn" />
          {t("season.group")}
        </span>
        {season && kind ? (
          <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-warn-strong shadow-xs">
            {t("season.now", { season: t(`season.names.${kind}`), date: seasonLastDay(season) })}
          </span>
        ) : null}
      </legend>
      <div className="clear-both flex flex-wrap gap-2">
        {shown.map((a) => unlocked.has(a)
          ? <Chip key={a} pressed={value === a} onClick={() => onPick(a)}>{t(`season.accessories.${a}`)}</Chip>
          : (
            <span key={a} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-line-strong bg-surface/70 px-3 text-sm font-semibold text-fg-muted">
              <Lock aria-hidden className="size-3.5" />
              <span className="sr-only">{t("season.locked", { name: t(`season.accessories.${a}`) })}</span>
              <span aria-hidden>{t(`season.accessories.${a}`)}</span>
            </span>
          ))}
      </div>
      {locked && kind ? (
        <p id={hint} className="m-0 text-xs leading-relaxed text-fg-muted">
          <b className="font-semibold text-fg">{t(`season.unlock.${kind}`)}</b>. {t("season.unlockHow")}
        </p>
      ) : null}
    </fieldset>
  );
}
