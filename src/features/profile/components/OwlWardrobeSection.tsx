import { lazy, Suspense, useMemo, useState, type Ref } from "react";
import { useSearchParams } from "react-router";
import { Ban, Bird, CalendarDays, Check, CircleAlert, CircleCheck, Gift, Glasses, GraduationCap, Hand, Info, Lock, Palette, RefreshCw, RotateCcw, Sparkles, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useEquipOwl, useOwlWardrobe } from "@/features/owl";
import { useDecorativeMotionOff } from "@/shared/lib/use-decorative-motion-off";
import { cn } from "@/shared/lib/utils";
import type { OwlOutfit, OwlWardrobeItemResponse } from "@/shared/types";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Progress } from "@/shared/ui/Progress";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { DEFAULT_OUTFIT, OWL_SLOTS, SLOT_OF, skinThumb, type OwlSlotKey } from "@/shared/ui/learn/owl-skins";
import { SectionHead } from "./SettingsParts";

const OwlStage = lazy(() => import("@/shared/ui/learn/OwlStage").then((m) => ({ default: m.OwlStage })));

const SLOT_ICON = { palette: Palette, head: GraduationCap, face: Glasses, effect: Sparkles, hold: Hand } satisfies Record<OwlSlotKey, unknown>;

const normal = (o: OwlOutfit): OwlOutfit => ({ ...o, palette: o.palette ?? "brown" });
const same = (a: OwlOutfit, b: OwlOutfit) => OWL_SLOTS.every((s) => (normal(a)[s] ?? null) === (normal(b)[s] ?? null));
const dayMonth = (iso?: string | null) => {
  if (!iso) return "";
  const [, m, d] = iso.split("-").map(Number);
  return `${d}/${m}`;
};

/**
 * /user-profile?tab=owl (ui-spec "Cú của tôi", layout C): the owl on a stage beside every slot. A tile tries its item on,
 * locked ones too; "Mặc cho cú" saves when nothing locked is on. `?wear=<code>` (from the unlock card) tries that item on.
 */
export function OwlWardrobeSection({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  const { t } = useTranslation(["profile", "common"]);
  const wardrobe = useOwlWardrobe();
  const equip = useEquipOwl();
  const reduced = useDecorativeMotionOff();
  const [params] = useSearchParams();
  const [draft, setDraft] = useState<OwlOutfit | null>(null);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [cheer, setCheer] = useState(0);
  const [wearDone, setWearDone] = useState(false);
  const data = wardrobe.data;
  const saved = data?.equipped ?? DEFAULT_OUTFIT;
  // from the unlock card: `?wear=` tries that item on until the learner picks, resets or saves
  const wearing = !wearDone ? data?.items.find((i) => i.code === params.get("wear")) : undefined;
  const outfit = draft ?? (wearing ? { ...saved, [SLOT_OF[wearing.slot]]: wearing.code } : saved);

  const items = useMemo(() => data?.items ?? [], [data]);
  const byCode = useMemo(() => new Map(items.map((i) => [i.code, i])), [items]);
  const dirty = !same(outfit, saved);
  const tryingLocked = OWL_SLOTS.some((s) => { const code = outfit[s]; return !!code && byCode.get(code)?.unlocked === false; });

  function pick(slot: OwlSlotKey, code: string | null) {
    setStatus("idle");
    setWearDone(true);
    setDraft({ ...outfit, [slot]: code });
  }
  function save() {
    if (!dirty || tryingLocked || equip.isPending) return;
    equip.mutate(normal(outfit), {
      onSuccess: () => { setDraft(null); setWearDone(true); setStatus("saved"); setCheer((n) => n + 1); },
      onError: () => setStatus("error"),
    });
  }

  const meta = !data ? t("owl.subLoading") : items.length === 0 ? t("owl.subEmpty")
    : t("owl.sub", { n: items.filter((i) => i.unlocked).length, total: items.length, h: data.highestStreak });
  const head = <SectionHead title={t("owl.title")} meta={meta} headingRef={headingRef} />;

  if (wardrobe.isPending) {
    return (
      <>
        {head}
        <Card aria-busy="true" className="grid gap-6 xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          <Skeleton className="h-96 rounded-lg" />
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] content-start gap-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-44 rounded-lg" />)}</div>
        </Card>
      </>
    );
  }
  if (wardrobe.isError || !data) {
    return (
      <>
        {head}
        <StateCard framed tone="error" icon={<WifiOff aria-hidden />} title={t("owl.error.title")} text={t("owl.error.text")}
          actions={<Button onClick={() => void wardrobe.refetch()}><RefreshCw aria-hidden />{t("common:state.retry")}</Button>} />
      </>
    );
  }
  if (items.length === 0) return <>{head}<StateCard framed icon={<Bird aria-hidden />} title={t("owl.empty.title")} text={t("owl.empty.text")} /></>;

  const reason = tryingLocked ? t("owl.stage.lockedReason") : !dirty && !equip.isPending ? t("owl.stage.hint") : "";
  return (
    <>
      {head}
      {status === "saved" ? <p role="status" className="m-0 flex items-center gap-2 rounded-md bg-ok-subtle px-4 py-3 text-sm font-semibold text-ok-strong [&_svg]:size-4 [&_svg]:shrink-0"><CircleCheck aria-hidden />{t("owl.saved")}</p> : null}
      {status === "error" ? <p role="alert" className="m-0 flex items-center gap-2 rounded-md bg-bad-subtle px-4 py-3 text-sm font-semibold text-bad-strong [&_svg]:size-4 [&_svg]:shrink-0"><CircleAlert aria-hidden />{t("owl.saveFailed")}</p> : null}
      <Card className="grid items-start gap-6 xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <div className="relative flex flex-col items-center overflow-hidden rounded-lg bg-linear-to-b from-brand-subtle via-surface to-pop-subtle px-4 pb-4 pt-5 ring-1 ring-line xl:sticky xl:top-24">
          <span aria-hidden className="absolute -top-10 left-1/2 size-72 -translate-x-1/2 rounded-full bg-radial from-pop/25 to-transparent to-65%" />
          <Suspense fallback={<span className="relative block size-60" />}>
            <OwlStage outfit={outfit} celebrateKey={cheer} still={reduced} size={240} />
          </Suspense>
          <span aria-hidden className="-mt-7 h-5 w-48 rounded-full bg-radial from-brand/20 to-transparent to-70%" />
          <ul aria-label={t("owl.title")} className="relative m-0 mt-3 flex list-none flex-wrap justify-center gap-1.5 p-0">
            {OWL_SLOTS.map((slot) => {
              const Icon = SLOT_ICON[slot], code = outfit[slot] ?? (slot === "palette" ? "brown" : null);
              return <li key={slot}><Badge className="bg-surface ring-1 ring-line [&_svg]:text-brand"><Icon aria-hidden />{code ? t(`common:owl.items.${code}`, { defaultValue: code }) : t(`owl.none.${slot}`)}</Badge></li>;
            })}
          </ul>
          <div className="relative mt-4 flex w-full flex-wrap justify-center gap-2">
            {dirty && !equip.isPending ? <Button variant="secondary" size="lg" onClick={() => { setDraft(null); setWearDone(true); setStatus("idle"); }}><RotateCcw aria-hidden />{t("owl.stage.reset")}</Button> : null}
            <Button variant="tactile" size="lg" onClick={save} loading={equip.isPending} disabled={!dirty || tryingLocked} aria-describedby="profile-owl-reason">
              {equip.isPending ? null : <Check aria-hidden />}{equip.isPending ? t("owl.stage.saving") : t("owl.stage.save")}
            </Button>
          </div>
          <p id="profile-owl-reason" className="relative m-0 mt-2 max-w-64 text-center text-sm text-fg-muted">{reason}</p>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {OWL_SLOTS.map((slot) => {
            const list = items.filter((i) => SLOT_OF[i.slot] === slot);
            const savedCode = saved[slot] ?? (slot === "palette" ? "brown" : null), draftCode = outfit[slot] ?? (slot === "palette" ? "brown" : null);
            return (
              <section key={slot} aria-label={t(`owl.slots.${slot}`)}>
                <div className="mb-2 flex items-baseline gap-2">
                  <h3 className="m-0 text-base font-bold text-fg">{t(`owl.slots.${slot}`)}</h3>
                  <span className="text-xs font-semibold text-fg-subtle">{t("owl.slotCount", { a: list.filter((i) => i.unlocked).length, b: list.length })}</span>
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
                  {slot !== "palette" ? <WardrobeTile item={null} slot={slot} worn={!savedCode} selected={!draftCode} highestStreak={data.highestStreak} onSelect={() => pick(slot, null)} /> : null}
                  {list.map((item) => <WardrobeTile key={item.code} item={item} slot={slot} worn={savedCode === item.code} selected={draftCode === item.code} highestStreak={data.highestStreak} onSelect={() => pick(slot, item.code)} />)}
                </div>
              </section>
            );
          })}
          <p className="m-0 flex items-start gap-2 rounded-md bg-soft px-3 py-2.5 text-sm text-fg-muted"><Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />{t("owl.note")}</p>
        </div>
      </Card>
    </>
  );
}

interface TileProps {
  item: OwlWardrobeItemResponse | null;
  slot: OwlSlotKey;
  worn: boolean;
  selected: boolean;
  highestStreak: number;
  onSelect: () => void;
}

/** One wardrobe item as a pressable card: the owl wearing it, whether it is worn, and how a locked one opens. */
function WardrobeTile({ item, slot, worn, selected, highestStreak, onSelect }: TileProps) {
  const { t } = useTranslation(["profile", "common"]);
  const locked = !!item && !item.unlocked;
  const name = item ? t(`common:owl.items.${item.code}`, { defaultValue: item.code }) : t(`owl.none.${slot}`);

  let status: string;
  let bar: { value: number; max: number } | null = null;
  if (!item) status = t("owl.tile.always");
  else if (!locked) status = worn ? t("owl.tile.wearing") : t("owl.tile.open");
  else if (item.unlockRule === "STREAK") {
    const days = item.streakDays ?? 0;
    status = t("owl.tile.streak", { d: days, r: Math.max(0, days - highestStreak) });
    bar = { value: Math.min(highestStreak, days), max: days };
  } else if (item.seasonOpen) status = t("owl.tile.seasonOpen");
  else status = t("owl.tile.season", { season: t(`owl.seasons.${item.code}`, { defaultValue: t("owl.tile.seasonDefault") }), from: dayMonth(item.seasonStartsOn), to: dayMonth(item.seasonEndsOn) });

  const tag = worn ? <Badge size="sm" tone="pop"><Check aria-hidden />{t("owl.tile.wearing")}</Badge>
    : !locked ? null
    : item!.unlockRule === "SEASON" && item!.seasonOpen ? <Badge size="sm" tone="bad"><Gift aria-hidden />{t("owl.tag.seasonOpen")}</Badge>
    : <Badge size="sm" tone="solid">{item!.unlockRule === "SEASON" ? <CalendarDays aria-hidden /> : <Lock aria-hidden />}{item!.unlockRule === "SEASON" ? t("owl.tag.season") : t("owl.tag.locked")}</Badge>;

  return (
    <Card asChild interactive padding="sm" className={cn("flex flex-col gap-1 text-left", selected && "ring-2 ring-brand")}>
      <button type="button" aria-pressed={selected} onClick={onSelect}>
        <span className="relative grid h-28 place-items-center overflow-hidden rounded-md bg-linear-to-b from-brand-subtle to-soft">
          {item
            ? <img src={skinThumb(item.code)} alt="" className={cn("mt-2 size-32 object-contain", locked && "opacity-60 grayscale")} />
            : <span className="grid size-12 place-items-center rounded-full text-fg-subtle ring-2 ring-line"><Ban aria-hidden className="size-5" /></span>}
          {tag ? <span className="absolute left-1.5 top-1.5">{tag}</span> : null}
          {selected ? <span aria-hidden className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-brand text-on-brand"><Check className="size-3" strokeWidth={3} /></span> : null}
        </span>
        <b className="mt-1 text-sm font-bold leading-tight text-fg">{name}</b>
        <span className="text-xs text-fg-muted">{status}</span>
        {bar ? <Progress size="sm" tone="pop" value={bar.value} max={bar.max} label={status} className="mt-1" /> : null}
      </button>
    </Card>
  );
}
